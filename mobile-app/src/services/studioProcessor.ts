import type { AutoPrefillGuess, StudioApiSettings, StudioStyleMode } from '../types/domain';
import { COLORS } from '../data/constants';
import { blobToDataUrl } from './nativeBridge';

/**
 * Matches an average RGB triplet to the closest perceptual palette color in ARMOIR's 12-color system.
 */
export function matchPaletteColor(r: number, g: number, b: number, colorVariance = 0): string {
  if (colorVariance > 68) return '花色';

  let bestCode = '灰';
  let bestDist = Infinity;
  for (const c of COLORS) {
    if (!c.rgb) continue;
    const [cr, cg, cb] = c.rgb;
    // Perceptually weighted RGB distance
    const dr = r - cr;
    const dg = g - cg;
    const db = b - cb;
    const dist = Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db);
    if (dist < bestDist) {
      bestDist = dist;
      bestCode = c.code;
    }
  }
  return bestCode;
}

/**
 * Computes gray-world white-balance multipliers clamped safely to prevent color clipping.
 */
export function computeWhiteBalanceGains(avgR: number, avgG: number, avgB: number): [number, number, number] {
  const safeR = Math.max(20, avgR);
  const safeG = Math.max(20, avgG);
  const safeB = Math.max(20, avgB);
  const avgGray = (safeR + safeG + safeB) / 3;

  const clamp = (v: number) => Math.max(0.84, Math.min(1.22, v));
  // Soft blend (55% gray-world correction) keeps fabric dyes faithful while removing warm indoor yellow cast
  const blend = (raw: number) => 1 + (clamp(raw) - 1) * 0.55;
  return [blend(avgGray / safeR), blend(avgGray / safeG), blend(avgGray / safeB)];
}

/**
 * Loads an image data URL into an HTMLImageElement.
 */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法解码图片'));
    img.src = dataUrl;
  });
}

/**
 * Compresses raw high-resolution mobile camera images to mobile-friendly dimensions
 * before storing in IndexedDB (keeps local storage fast for 500+ garments).
 */
export async function compressPhotoDataUrl(dataUrl: string, maxSide = 1200): Promise<string> {
  if (typeof document === 'undefined') return dataUrl;
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * v1.0 Zero-Hallucination Studio Image Pipeline:
 * 1) If user configured a cloud cutout API endpoint (e.g. BiRefNet / Remove.bg proxy), delegates cutout to it
 *    and composites the returned transparent PNG cleanly onto a 3:4 studio canvas with subtle contact shadow.
 * 2) Otherwise executes a 100% offline zero-hallucination Canvas pipeline:
 *    - Border-seeded edge-aware flood-fill background removal (for `true_cutout` / `flat_lay`)
 *    - Gentle white-balance & studio lighting normalization
 *    - Clean 3:4 framing with subtle studio elevation shadow
 * Zero generative redrawing -> 100% fidelity to prints, buttons, seams, and fabric textures.
 */
export async function processStudioImage(
  rawDataUrl: string,
  mode: StudioStyleMode,
  settings: StudioApiSettings
): Promise<{ dataUrl: string; usedRemoteApi: boolean }> {
  // 1) Optional pluggable zero-hallucination remote cutout API
  if (settings.cutoutEndpoint && mode !== 'studio_light') {
    try {
      const remotePng = await callRemoteCutoutApi(rawDataUrl, settings.cutoutEndpoint, settings.cutoutApiKey);
      if (remotePng) {
        const framed = await composeStudioFrame(remotePng, mode === 'flat_lay');
        return { dataUrl: framed, usedRemoteApi: true };
      }
    } catch {
      // Gracefully fall back to local zero-hallucination pipeline when offline or API fails
    }
  }

  // 2) Local offline zero-hallucination studio processor
  const localResult = await runOfflineStudioPipeline(rawDataUrl, mode);
  return { dataUrl: localResult, usedRemoteApi: false };
}

function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

async function callRemoteCutoutApi(
  rawDataUrl: string,
  endpoint: string,
  apiKey: string
): Promise<string | null> {
  if (!isSafeHttpUrl(endpoint)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const resp = await fetch(rawDataUrl);
    const imgBlob = await resp.blob();
    const form = new FormData();
    form.append('image_file', imgBlob, 'garment.jpg');
    form.append('size', 'auto');

    const headers: Record<string, string> = {};
    if (apiKey.trim()) {
      headers['X-Api-Key'] = apiKey.trim();
      headers['Authorization'] = `Bearer ${apiKey.trim()}`;
    }

    const res = await fetch(endpoint.trim(), {
      method: 'POST',
      headers,
      body: form,
      signal: controller.signal
    });
    if (!res.ok) return null;

    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const json = (await res.json()) as { image?: string; dataUrl?: string; url?: string };
      if (json.dataUrl) return json.dataUrl;
      if (json.image) return json.image.startsWith('data:') ? json.image : `data:image/png;base64,${json.image}`;
      return null;
    }
    const outBlob = await res.blob();
    return await blobToDataUrl(outBlob);
  } finally {
    clearTimeout(timer);
  }
}

async function composeStudioFrame(cutoutDataUrl: string, addSoftShadow: boolean): Promise<string> {
  const img = await loadImage(cutoutDataUrl);
  const outW = 750;
  const outH = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return cutoutDataUrl;

    const padX = outW * 0.1;
    const padY = outH * 0.1;
    const maxW = outW - padX * 2;
    const maxH = outH - padY * 2;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = (outW - dw) / 2;
    const dy = (outH - dh) / 2;

    if (addSoftShadow) {
      ctx.shadowColor = 'rgba(18, 22, 27, 0.15)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    return canvas.toDataURL('image/png');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function runOfflineStudioPipeline(rawDataUrl: string, mode: StudioStyleMode): Promise<string> {
  if (typeof document === 'undefined') return rawDataUrl;
  const img = await loadImage(rawDataUrl);

  // Work at clean 600px max working resolution for fast <250ms mobile CPU execution
  const workMax = 600;
  const scale = Math.min(1, workMax / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return rawDataUrl;
  wctx.drawImage(img, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Step 1: Sample perimeter border pixels to estimate background color & uniformity
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let borderCount = 0;
  const sampleStep = Math.max(1, Math.floor(Math.min(w, h) / 48));
  const addBorder = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
    borderCount++;
  };
  for (let x = 0; x < w; x += sampleStep) {
    addBorder(x, 0);
    addBorder(x, h - 1);
  }
  for (let y = 0; y < h; y += sampleStep) {
    addBorder(0, y);
    addBorder(w - 1, y);
  }
  bgR /= Math.max(1, borderCount);
  bgG /= Math.max(1, borderCount);
  bgB /= Math.max(1, borderCount);

  // Compute global foreground/image luminance for gentle white balance
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let fgCount = 0;
  for (let i = 0; i < data.length; i += 16) {
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
    fgCount++;
  }
  const [gR, gG, gB] = computeWhiteBalanceGains(
    sumR / Math.max(1, fgCount),
    sumG / Math.max(1, fgCount),
    sumB / Math.max(1, fgCount)
  );

  // Step 2: Border-seeded BFS background removal (only for cutout / flat_lay modes)
  const removed = new Uint8Array(w * h);
  let removedTotal = 0;
  if (mode === 'true_cutout' || mode === 'flat_lay') {
    const threshold = 44;
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const colorDistToBg = (pxIdx: number) => {
      const i = pxIdx * 4;
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    const trySeed = (x: number, y: number) => {
      const p = y * w + x;
      if (!removed[p] && colorDistToBg(p) <= threshold) {
        removed[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    while (head < tail) {
      const cur = queue[head++];
      removedTotal++;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const ci = cur * 4;
      const cr = data[ci];
      const cg = data[ci + 1];
      const cb = data[ci + 2];

      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1
      ];

      for (const np of neighbors) {
        if (np < 0 || removed[np]) continue;
        const ni = np * 4;
        const localDiff =
          Math.abs(data[ni] - cr) + Math.abs(data[ni + 1] - cg) + Math.abs(data[ni + 2] - cb);
        if (colorDistToBg(np) <= threshold * 1.15 && localDiff <= 46) {
          removed[np] = 1;
          queue[tail++] = np;
        }
      }
    }

    // Safety guard: never allow runaway flood-fill to eat >82% of the photo
    const ratio = removedTotal / (w * h);
    if (ratio > 0.04 && ratio < 0.82) {
      for (let p = 0; p < w * h; p++) {
        if (removed[p]) {
          data[p * 4 + 3] = 0;
        }
      }
      // Subtle 1px alpha feather on boundary pixels
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (!removed[p]) {
            const adjRemoved =
              removed[p - 1] + removed[p + 1] + removed[p - w] + removed[p + w];
            if (adjRemoved >= 2) {
              data[p * 4 + 3] = Math.round(data[p * 4 + 3] * 0.55);
            }
          }
        }
      }
    } else {
      removedTotal = 0;
    }
  }

  // Step 3: Apply gentle studio white balance & crisp micro-contrast to preserved garment pixels
  const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const nr = (data[i] * gR - 128) * 1.04 + 131;
    const ng = (data[i + 1] * gG - 128) * 1.04 + 131;
    const nb = (data[i + 2] * gB - 128) * 1.04 + 131;
    data[i] = clamp255(nr);
    data[i + 1] = clamp255(ng);
    data[i + 2] = clamp255(nb);
  }
  wctx.putImageData(imgData, 0, 0);

  // Step 4: Find tight bounding box of non-transparent garment and compose onto clean 3:4 studio canvas
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  if (removedTotal > 0) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }
  if (minX >= maxX || minY >= maxY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outW = 750;
  const outH = 1000;
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  try {
    const octx = out.getContext('2d');
    if (!octx) return work.toDataURL('image/png');

    if (removedTotal > 0) {
      // Transparent PNG studio cutout with subtle architectural shadow -> blends with any user theme card color!
      const padX = outW * 0.09;
      const padY = outH * 0.09;
      const fit = Math.min((outW - padX * 2) / cropW, (outH - padY * 2) / cropH);
      const dw = cropW * fit;
      const dh = cropH * fit;
      const dx = (outW - dw) / 2;
      const dy = (outH - dh) / 2;

      octx.shadowColor = 'rgba(18, 22, 27, 0.14)';
      octx.shadowBlur = 22;
      octx.shadowOffsetY = 12;
      octx.drawImage(work, minX, minY, cropW, cropH, dx, dy, dw, dh);
      return out.toDataURL('image/png');
    } else {
      // Clean studio_light or complex background fallback: 3:4 center cover with soft edge polish
      const fit = Math.max(outW / w, outH / h);
      const dw = w * fit;
      const dh = h * fit;
      octx.drawImage(work, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
      return out.toDataURL('image/jpeg', 0.88);
    }
  } finally {
    work.width = 0;
    work.height = 0;
    out.width = 0;
    out.height = 0;
  }
}

/**
 * Lightweight Auto-Prefill Analyzer:
 * - If user configured a remote vision endpoint, calls it for category/color/seasons/name.
 * - Otherwise extracts real dominant garment color from central foreground pixels offline!
 */
export async function analyzeGarmentAutoPrefill(
  dataUrl: string,
  settings: StudioApiSettings
): Promise<AutoPrefillGuess> {
  if (settings.visionEndpoint && isSafeHttpUrl(settings.visionEndpoint)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.visionApiKey.trim()) {
        headers['Authorization'] = `Bearer ${settings.visionApiKey.trim()}`;
      }
      const res = await fetch(settings.visionEndpoint.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify({ image: dataUrl }),
        signal: controller.signal
      });
      if (res.ok) {
        const json = (await res.json()) as AutoPrefillGuess;
        if (json && (json.category_l1 || json.color_code || json.name)) {
          return json;
        }
      }
    } catch {
      // Fallback to offline analyzer
    } finally {
      clearTimeout(timer);
    }
  }

  return analyzeDominantColorOffline(dataUrl);
}

async function analyzeDominantColorOffline(dataUrl: string): Promise<AutoPrefillGuess> {
  if (typeof document === 'undefined') {
    return { category_l1: 'top', color_code: '灰', seasons: ['春', '秋'] };
  }
  try {
    const img = await loadImage(dataUrl);
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    let data: Uint8ClampedArray;
    try {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return { color_code: '灰', seasons: ['春', '秋'] };

      ctx.drawImage(img, 0, 0, size, size);
      data = ctx.getImageData(0, 0, size, size).data;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }

    // Sample central 50% region (ignoring transparent studio background)
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    const samples: Array<[number, number, number]> = [];
    for (let y = 24; y < 72; y += 2) {
      for (let x = 24; x < 72; x += 2) {
        const idx = (y * size + x) * 4;
        if (data[idx + 3] < 120) continue;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        rSum += r;
        gSum += g;
        bSum += b;
        samples.push([r, g, b]);
        count++;
      }
    }

    if (count === 0) return { color_code: '灰', seasons: ['春', '秋'] };
    const avgR = rSum / count;
    const avgG = gSum / count;
    const avgB = bSum / count;

    let varSum = 0;
    for (const [r, g, b] of samples) {
      varSum += Math.sqrt((r - avgR) ** 2 + (g - avgG) ** 2 + (b - avgB) ** 2);
    }
    const avgSpread = varSum / count;
    const colorCode = matchPaletteColor(avgR, avgG, avgB, avgSpread);

    // Simple luminance heuristic for season suggestion (user can always adjust freely)
    const lum = 0.299 * avgR + 0.587 * avgG + 0.114 * avgB;
    const seasons = lum < 85 ? ['秋', '冬'] : lum > 185 ? ['春', '夏'] : ['春', '秋'];

    return {
      category_l1: 'top',
      category_l2: '单品',
      color_code: colorCode,
      seasons,
      name: `${colorCode}色单品`
    };
  } catch {
    return { color_code: '灰', seasons: ['春', '秋'] };
  }
}
