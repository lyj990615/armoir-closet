export const FULL_IMAGE_LRU_LIMIT = 24;
export const THUMB_IMAGE_LRU_LIMIT = 140;

/**
 * Bounded Least-Recently-Used (LRU) memory cache backed by Map insertion order.
 * Prevents unbounded mobile WebView RAM growth when a wardrobe scales to 150+ garments.
 */
export class BoundedLruCache<K, V> {
  private readonly store = new Map<K, V>();
  private readonly maxEntries: number;

  constructor(maxEntries: number) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
  }

  get(key: K): V | undefined {
    const value = this.store.get(key);
    if (value === undefined) return undefined;
    // Promote to most-recently-used
    this.store.delete(key);
    this.store.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, value);
    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  has(key: K): boolean {
    return this.store.has(key);
  }

  delete(key: K): boolean {
    return this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

/**
 * Estimates decoded binary byte size of a base64 data URL.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  return Math.round(dataUrl.length * 0.75);
}

/**
 * Generates a lightweight thumbnail data URL for gallery grids and category hubs.
 * Preserves alpha transparency for PNG studio cutouts; safely degrades to the original
 * dataUrl in headless / jsdom test environments where 2D canvas rendering is unavailable.
 */
export async function generateThumbnailDataUrl(
  dataUrl: string,
  maxWidth = 360
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return dataUrl;
  if (typeof document === 'undefined' || typeof Image === 'undefined') return dataUrl;
  // jsdom lacks a real 2D canvas implementation and logs a noisy stderr warning on getContext('2d')
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return dataUrl;
  }

  const canvas = document.createElement('canvas');
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return dataUrl;

  const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      resolve(img);
    };
    const timer = globalThis.setTimeout(() => finish(null), 2000);
    const img = new Image();
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = dataUrl;
  });

  if (!loaded) {
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  }

  const srcW = loaded.naturalWidth || loaded.width;
  const srcH = loaded.naturalHeight || loaded.height;
  if (srcW <= 0 || srcH <= 0) {
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  }

  const maxHeight = Math.round(maxWidth * 1.6);
  const scale = Math.min(1, maxWidth / srcW, maxHeight / srcH);
  if (scale >= 1 && dataUrl.length < 48_000) {
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  }

  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));
  canvas.width = dstW;
  canvas.height = dstH;

  try {
    ctx.drawImage(loaded, 0, 0, dstW, dstH);
    const isPng = dataUrl.startsWith('data:image/png');
    const thumb = isPng
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.78);

    if (thumb && thumb.startsWith('data:image/') && (thumb.length <= dataUrl.length || scale < 1)) {
      return thumb;
    }
    return dataUrl;
  } catch {
    return dataUrl;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
