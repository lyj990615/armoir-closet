import type { AppState, BackupPayload, ClosetSpace, ClosetZone, Garment } from '../types/domain';
import { BUILTIN_VISUAL_STYLES, DEFAULT_API_SETTINGS, SCHEMA_VERSION } from './constants';
import {
  BoundedLruCache,
  FULL_IMAGE_LRU_LIMIT,
  THUMB_IMAGE_LRU_LIMIT,
  estimateDataUrlBytes,
  generateThumbnailDataUrl
} from './imageCache';
import { createSeedState } from './seed';

const DB_NAME = 'armoir_wardrobe_db';
const DB_VERSION = 2;
const STORE_META = 'meta';
const STORE_IMAGES = 'images';
const STORE_THUMBS = 'thumbs';
const STATE_KEY = 'app_state';
const LS_FALLBACK_KEY = 'armoir_mobile_state_fallback_v1';

/**
 * Local-First persistence engine backed by IndexedDB (unlimited mobile quota for real photos)
 * with a two-tier bounded LRU memory cache (24 HD + 140 thumbnails) and lightweight key/size
 * index (< 50KB) to eliminate OOM crashes on 150+ garment wardrobes.
 */
export class WardrobeRepository {
  private db: IDBDatabase | null = null;
  private fullImageCache = new BoundedLruCache<string, string>(FULL_IMAGE_LRU_LIMIT);
  private thumbCache = new BoundedLruCache<string, string>(THUMB_IMAGE_LRU_LIMIT);
  private imageSizeIndex = new Map<string, number>();
  private inFlightReads = new Map<string, Promise<string | null>>();
  private initPromise: Promise<void> | null = null;

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.openDatabase();
    return this.initPromise;
  }

  private async openDatabase(): Promise<void> {
    if (typeof indexedDB === 'undefined') {
      this.db = null;
      return;
    }
    try {
      this.db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const database = req.result;
          if (!database.objectStoreNames.contains(STORE_META)) {
            database.createObjectStore(STORE_META);
          }
          if (!database.objectStoreNames.contains(STORE_IMAGES)) {
            database.createObjectStore(STORE_IMAGES);
          }
          if (!database.objectStoreNames.contains(STORE_THUMBS)) {
            database.createObjectStore(STORE_THUMBS);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await this.indexImageSizes();
    } catch {
      this.db = null;
    }
  }

  /**
   * Startup lightweight scan: records only image keys and byte estimates into RAM (< 50KB)
   * without retaining full photo strings in memory.
   */
  private async indexImageSizes(): Promise<void> {
    if (!this.db) return;
    this.imageSizeIndex.clear();
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction(STORE_IMAGES, 'readonly');
      const store = tx.objectStore(STORE_IMAGES);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            this.imageSizeIndex.set(cursor.key, estimateDataUrlBytes(cursor.value));
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  }

  private async readStoreValue(storeName: string, key: string): Promise<string | null> {
    if (!this.db) return null;
    return await new Promise<string | null>((resolve) => {
      try {
        const tx = this.db!.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async writeThumbValue(imageId: string, thumbUrl: string): Promise<void> {
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = this.db!.transaction(STORE_THUMBS, 'readwrite');
        tx.objectStore(STORE_THUMBS).put(thumbUrl, imageId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  /**
   * Synchronous HD image lookup: returns immediately on LRU hit; on miss returns null
   * and triggers a background IndexedDB prefetch if the key exists on disk.
   */
  getCachedImage(imageId: string | null | undefined): string | null {
    if (!imageId) return null;
    if (imageId.startsWith('data:')) return imageId;
    const hit = this.fullImageCache.get(imageId);
    if (hit) return hit;
    if (this.imageSizeIndex.has(imageId)) {
      void this.resolveImage(imageId, false);
    }
    return null;
  }

  /**
   * Synchronous thumbnail lookup for gallery cards and category hubs.
   * Falls back to fullImageCache if already hot in RAM.
   */
  getThumbCached(imageId: string | null | undefined): string | null {
    if (!imageId) return null;
    if (imageId.startsWith('data:')) return imageId;
    return this.thumbCache.get(imageId) ?? this.fullImageCache.get(imageId) ?? null;
  }

  /**
   * Asynchronous on-demand image loader with deduplicated IndexedDB reads.
   * When `preferThumb` is true, loads from `thumbs` store and lazily backfills legacy v1 images.
   */
  async resolveImage(imageId: string | null | undefined, preferThumb = false): Promise<string | null> {
    if (!imageId) return null;
    if (imageId.startsWith('data:')) return imageId;

    if (preferThumb) {
      const thumbHit = this.thumbCache.get(imageId);
      if (thumbHit) return thumbHit;
    } else {
      const fullHit = this.fullImageCache.get(imageId);
      if (fullHit) return fullHit;
    }

    const flightKey = `${preferThumb ? 'thumb' : 'full'}:${imageId}`;
    const existing = this.inFlightReads.get(flightKey);
    if (existing) return existing;

    const loader = (async (): Promise<string | null> => {
      await this.init();
      if (preferThumb) {
        const cachedThumb = this.thumbCache.get(imageId);
        if (cachedThumb) return cachedThumb;

        const storedThumb = await this.readStoreValue(STORE_THUMBS, imageId);
        if (storedThumb) {
          this.thumbCache.set(imageId, storedThumb);
          return storedThumb;
        }

        // Legacy v1 database backfill: read full image, derive & store thumbnail
        const full = this.fullImageCache.get(imageId) ?? (await this.readStoreValue(STORE_IMAGES, imageId));
        if (!full) return null;
        this.imageSizeIndex.set(imageId, estimateDataUrlBytes(full));
        const derivedThumb = await generateThumbnailDataUrl(full, 360);
        this.thumbCache.set(imageId, derivedThumb);
        void this.writeThumbValue(imageId, derivedThumb);
        return derivedThumb;
      }

      const cachedFull = this.fullImageCache.get(imageId);
      if (cachedFull) return cachedFull;

      const storedFull = await this.readStoreValue(STORE_IMAGES, imageId);
      if (!storedFull) return null;
      this.fullImageCache.set(imageId, storedFull);
      this.imageSizeIndex.set(imageId, estimateDataUrlBytes(storedFull));
      return storedFull;
    })();

    this.inFlightReads.set(flightKey, loader);
    try {
      return await loader;
    } finally {
      this.inFlightReads.delete(flightKey);
    }
  }

  async saveImage(imageId: string, dataUrl: string): Promise<void> {
    await this.init();
    const thumbUrl = await generateThumbnailDataUrl(dataUrl, 360);

    this.fullImageCache.set(imageId, dataUrl);
    this.thumbCache.set(imageId, thumbUrl);
    this.imageSizeIndex.set(imageId, estimateDataUrlBytes(dataUrl));

    if (!this.db) return;
    await new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction([STORE_IMAGES, STORE_THUMBS], 'readwrite');
      tx.objectStore(STORE_IMAGES).put(dataUrl, imageId);
      tx.objectStore(STORE_THUMBS).put(thumbUrl, imageId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteImage(imageId: string | null | undefined): Promise<void> {
    if (!imageId) return;
    await this.init();
    this.fullImageCache.delete(imageId);
    this.thumbCache.delete(imageId);
    this.imageSizeIndex.delete(imageId);
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction([STORE_IMAGES, STORE_THUMBS], 'readwrite');
      tx.objectStore(STORE_IMAGES).delete(imageId);
      tx.objectStore(STORE_THUMBS).delete(imageId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async loadState(): Promise<AppState> {
    await this.init();
    let loaded: AppState | null = null;

    if (this.db) {
      loaded = await new Promise<AppState | null>((resolve) => {
        const tx = this.db!.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as AppState | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
    }

    if (!loaded) {
      try {
        const raw = localStorage.getItem(LS_FALLBACK_KEY);
        if (raw) loaded = JSON.parse(raw) as AppState;
      } catch {
        // ignore parse errors
      }
    }

    if (!loaded || !Array.isArray(loaded.garments) || !Array.isArray(loaded.spaces)) {
      const seed = createSeedState();
      await this.saveState(seed);
      return seed;
    }

    return normalizeAppState(loaded);
  }

  async saveState(state: AppState): Promise<void> {
    await this.init();
    const normalized = normalizeAppState(state);

    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_META, 'readwrite');
        tx.objectStore(STORE_META).put(normalized, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } else {
      try {
        localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(normalized));
      } catch {
        // ignore quota errors in fallback mode
      }
    }
  }

  /**
   * Streams all referenced full-resolution images on demand directly from IndexedDB
   * without inflating or thrashing the bounded in-memory LRU cache.
   */
  async exportBackup(state: AppState): Promise<BackupPayload> {
    await this.init();
    const normalized = normalizeAppState(state);
    const referencedIds = new Set<string>();
    for (const g of normalized.garments) {
      if (g.originalImageId && !g.originalImageId.startsWith('data:')) {
        referencedIds.add(g.originalImageId);
      }
      if (g.studioImageId && !g.studioImageId.startsWith('data:')) {
        referencedIds.add(g.studioImageId);
      }
    }

    const images: Record<string, string> = {};
    for (const id of referencedIds) {
      const dataUrl = this.fullImageCache.get(id) ?? (await this.readStoreValue(STORE_IMAGES, id));
      if (dataUrl) images[id] = dataUrl;
    }

    return {
      app: 'ARMOIR',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      state: normalized,
      images
    };
  }

  async importBackup(rawJson: string): Promise<AppState> {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    if (
      !parsed ||
      parsed.app !== 'ARMOIR' ||
      !parsed.state ||
      !Array.isArray(parsed.state.garments) ||
      !Array.isArray(parsed.state.spaces) ||
      !Array.isArray(parsed.state.zones)
    ) {
      throw new Error('备份文件格式无效：不是有效的 ARMOIR 简橱备份文件');
    }

    // Validate & sanitize BEFORE mutating or clearing existing IndexedDB images (atomic safety)
    const nextState = normalizeAppState(parsed.state);
    const rawImages = parsed.images && typeof parsed.images === 'object' ? parsed.images : {};
    const validImages: Array<[string, string]> = [];
    for (const [rawId, dataUrl] of Object.entries(rawImages)) {
      if (isSafeImageDataUrl(dataUrl)) {
        const cleanId = sanitizeEntityId(rawId, 'img');
        if (cleanId) validImages.push([cleanId, dataUrl]);
      }
    }

    await this.init();
    await this.clearAllImages();

    for (const [id, dataUrl] of validImages) {
      await this.saveImage(id, dataUrl);
    }

    await this.saveState(nextState);
    return nextState;
  }

  async resetAll(): Promise<AppState> {
    await this.init();
    await this.clearAllImages();
    const seed = createSeedState();
    await this.saveState(seed);
    return seed;
  }

  private async clearAllImages(): Promise<void> {
    this.fullImageCache.clear();
    this.thumbCache.clear();
    this.imageSizeIndex.clear();
    this.inFlightReads.clear();
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction([STORE_IMAGES, STORE_THUMBS], 'readwrite');
      tx.objectStore(STORE_IMAGES).clear();
      tx.objectStore(STORE_THUMBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  getStorageSummary(): { imageCount: number; approxMB: number } {
    let totalBytes = 0;
    for (const bytes of this.imageSizeIndex.values()) {
      totalBytes += bytes;
    }
    return {
      imageCount: this.imageSizeIndex.size,
      approxMB: Math.round((totalBytes / (1024 * 1024)) * 100) / 100
    };
  }
}

const SAFE_HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const UNSAFE_ID_CHARS_RE = /[^a-zA-Z0-9_-]/g;
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i;

export function isSafeImageDataUrl(value: unknown): value is string {
  return typeof value === 'string' && SAFE_IMAGE_DATA_URL_RE.test(value);
}

function sanitizeHex(hex: string | undefined, fallback: string): string {
  return hex && SAFE_HEX_RE.test(hex.trim()) ? hex.trim() : fallback;
}

/**
 * Strips any characters outside [a-zA-Z0-9_-] from entity IDs to prevent
 * attribute-injection XSS via crafted backup JSON files.
 */
export function sanitizeEntityId(rawId: unknown, fallbackPrefix: string, fallbackIndex = 0): string {
  const cleaned = typeof rawId === 'string' ? rawId.replace(UNSAFE_ID_CHARS_RE, '').slice(0, 96) : '';
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${fallbackIndex}`;
}

function allocateUniqueId(
  rawId: unknown,
  prefix: string,
  index: number,
  used: Set<string>,
  remap: Map<string, string>
): string {
  const base = sanitizeEntityId(rawId, prefix, index);
  let candidate = base;
  let suffix = 1;
  while (used.has(candidate)) {
    candidate = `${base}_${suffix++}`;
  }
  used.add(candidate);
  if (typeof rawId === 'string' && rawId.length > 0 && !remap.has(rawId)) {
    remap.set(rawId, candidate);
  }
  return candidate;
}

function sanitizeImageRef(ref: unknown): string | null {
  if (typeof ref !== 'string' || ref.length === 0) return null;
  if (ref.startsWith('data:')) {
    return isSafeImageDataUrl(ref) ? ref : null;
  }
  const cleaned = ref.replace(UNSAFE_ID_CHARS_RE, '').slice(0, 96);
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeAppState(raw: AppState): AppState {
  // 1) Sanitize custom visual styles & preserve activeStyleId mapping
  const builtinStyles = structuredClone(BUILTIN_VISUAL_STYLES);
  const usedStyleIds = new Set<string>(builtinStyles.map((s) => s.id));
  const styleIdMap = new Map<string, string>();
  for (const b of builtinStyles) styleIdMap.set(b.id, b.id);

  const existingStyles = Array.isArray(raw.visualStyles) ? raw.visualStyles : [];
  const customStyles = existingStyles
    .filter((s) => s && !s.is_builtin && typeof s.id === 'string' && s.id.length > 0)
    .map((s, idx) => ({
      ...s,
      id: allocateUniqueId(s.id, 'vs', idx, usedStyleIds, styleIdMap),
      name: String(s.name || '自定义样式').slice(0, 24),
      bg_paper: sanitizeHex(s.bg_paper, '#FFFFFF'),
      bg_card: sanitizeHex(s.bg_card, '#F4F6F8'),
      accent_color: sanitizeHex(s.accent_color, '#23436B'),
      border_style: s.border_style === 'none' || s.border_style === 'dashed' ? s.border_style : ('solid' as const),
      card_radius: Math.max(0, Math.min(24, Number(s.card_radius) || 0)),
      show_seq: Boolean(s.show_seq),
      show_price: Boolean(s.show_price),
      show_location: Boolean(s.show_location),
      is_builtin: false
    }));

  const mergedStyles = [...builtinStyles, ...customStyles];
  const mappedActiveStyle = styleIdMap.get(raw.activeStyleId) ?? raw.activeStyleId;
  const validStyleId = mergedStyles.some((s) => s.id === mappedActiveStyle)
    ? mappedActiveStyle
    : BUILTIN_VISUAL_STYLES[0].id;

  // 2) Sanitize spaces
  const rawSpaces = Array.isArray(raw.spaces) && raw.spaces.length > 0 ? raw.spaces : createSeedState().spaces;
  const usedSpaceIds = new Set<string>();
  const spaceIdMap = new Map<string, string>();
  const spaces: ClosetSpace[] = rawSpaces
    .filter((sp): sp is ClosetSpace => Boolean(sp && typeof sp === 'object'))
    .map((sp, idx) => ({
      ...sp,
      id: allocateUniqueId(sp.id, 'sp', idx, usedSpaceIds, spaceIdMap),
      name: String(sp.name || '衣柜空间').slice(0, 40),
      columns: Math.max(1, Math.min(4, Math.floor(Number(sp.columns) || 2)))
    }));
  const finalSpaces = spaces.length > 0 ? spaces : createSeedState().spaces;

  // 3) Sanitize zones & remap spaceId references
  const rawZones = Array.isArray(raw.zones) ? raw.zones : [];
  const usedZoneIds = new Set<string>();
  const zoneIdMap = new Map<string, string>();
  const zones: ClosetZone[] = rawZones
    .filter((z): z is ClosetZone => Boolean(z && typeof z === 'object'))
    .map((z, idx) => {
      const remappedSpaceId =
        (typeof z.spaceId === 'string' && spaceIdMap.get(z.spaceId)) ||
        sanitizeEntityId(z.spaceId, 'sp', 0);
      return {
        ...z,
        id: allocateUniqueId(z.id, 'zn', idx, usedZoneIds, zoneIdMap),
        spaceId: remappedSpaceId,
        name: String(z.name || '分区').slice(0, 40)
      };
    });

  // 4) Sanitize garments, remap location_id & validate numeric prices
  const rawGarments = Array.isArray(raw.garments) ? raw.garments : [];
  const usedGarmentIds = new Set<string>();
  const garmentIdMap = new Map<string, string>();
  const garments: Garment[] = rawGarments
    .filter((g): g is Garment => Boolean(g && typeof g === 'object'))
    .map((g, idx) => {
      const rawLoc = typeof g.location_id === 'string' ? g.location_id : '';
      const remappedLoc = rawLoc
        ? zoneIdMap.get(rawLoc) ?? sanitizeEntityId(rawLoc, 'zn', 0)
        : '';
      const numPrice = g.price === null || g.price === undefined ? null : Number(g.price);
      const safePrice = numPrice !== null && Number.isFinite(numPrice) ? Math.max(0, numPrice) : null;

      return {
        ...g,
        id: allocateUniqueId(g.id, 'g', idx, usedGarmentIds, garmentIdMap),
        location_id: remappedLoc,
        price: safePrice,
        originalImageId: sanitizeImageRef(g.originalImageId),
        studioImageId: sanitizeImageRef(g.studioImageId)
      };
    });

  return {
    schemaVersion: SCHEMA_VERSION,
    activeStyleId: validStyleId,
    visualStyles: mergedStyles,
    nextSeq: Math.max(1, Number(raw.nextSeq) || garments.length + 1),
    spaces: finalSpaces,
    zones,
    garments,
    settings: {
      ...DEFAULT_API_SETTINGS,
      ...(raw.settings || {})
    }
  };
}
