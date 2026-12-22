import type { AppState, BackupPayload } from '../types/domain';
import { BUILTIN_VISUAL_STYLES, DEFAULT_API_SETTINGS, SCHEMA_VERSION } from './constants';
import { createSeedState } from './seed';

const DB_NAME = 'armoir_wardrobe_db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_IMAGES = 'images';
const STATE_KEY = 'app_state';
const LS_FALLBACK_KEY = 'armoir_mobile_state_fallback_v1';

/**
 * Local-First persistence engine backed by IndexedDB (unlimited mobile quota for real photos)
 * with an in-memory image cache for synchronous gallery rendering and graceful fallback.
 */
export class WardrobeRepository {
  private db: IDBDatabase | null = null;
  private imageCache = new Map<string, string>();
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
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await this.hydrateImageCache();
    } catch {
      this.db = null;
    }
  }

  private async hydrateImageCache(): Promise<void> {
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction(STORE_IMAGES, 'readonly');
      const store = tx.objectStore(STORE_IMAGES);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            this.imageCache.set(cursor.key, cursor.value);
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  }

  getCachedImage(imageId: string | null | undefined): string | null {
    if (!imageId) return null;
    if (imageId.startsWith('data:')) return imageId;
    return this.imageCache.get(imageId) ?? null;
  }

  async saveImage(imageId: string, dataUrl: string): Promise<void> {
    await this.init();
    this.imageCache.set(imageId, dataUrl);
    if (!this.db) return;
    await new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).put(dataUrl, imageId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deleteImage(imageId: string | null | undefined): Promise<void> {
    if (!imageId) return;
    await this.init();
    this.imageCache.delete(imageId);
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).delete(imageId);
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

  async exportBackup(state: AppState): Promise<BackupPayload> {
    await this.init();
    const referencedIds = new Set<string>();
    for (const g of state.garments) {
      if (g.originalImageId) referencedIds.add(g.originalImageId);
      if (g.studioImageId) referencedIds.add(g.studioImageId);
    }

    const images: Record<string, string> = {};
    for (const id of referencedIds) {
      const dataUrl = this.imageCache.get(id);
      if (dataUrl) images[id] = dataUrl;
    }

    return {
      app: 'ARMOIR',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      state: normalizeAppState(state),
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

    // Validate & normalize BEFORE mutating or clearing existing IndexedDB images (atomic safety)
    const nextState = normalizeAppState(parsed.state);
    const images = parsed.images && typeof parsed.images === 'object' ? parsed.images : {};

    await this.init();
    await this.clearAllImages();

    for (const [id, dataUrl] of Object.entries(images)) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        await this.saveImage(id, dataUrl);
      }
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
    this.imageCache.clear();
    if (!this.db) return;
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  getStorageSummary(): { imageCount: number; approxMB: number } {
    let totalBytes = 0;
    for (const val of this.imageCache.values()) {
      totalBytes += val.length * 0.75;
    }
    return {
      imageCount: this.imageCache.size,
      approxMB: Math.round((totalBytes / (1024 * 1024)) * 100) / 100
    };
  }
}

const SAFE_HEX_RE = /^#[0-9A-Fa-f]{6}$/;
function sanitizeHex(hex: string | undefined, fallback: string): string {
  return hex && SAFE_HEX_RE.test(hex.trim()) ? hex.trim() : fallback;
}

export function normalizeAppState(raw: AppState): AppState {
  const existingStyles = Array.isArray(raw.visualStyles) ? raw.visualStyles : [];
  const customStyles = existingStyles
    .filter((s) => s && !s.is_builtin && typeof s.id === 'string' && s.id.length > 0)
    .map((s) => ({
      ...s,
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

  const mergedStyles = [...structuredClone(BUILTIN_VISUAL_STYLES), ...customStyles];
  const validStyleId = mergedStyles.some((s) => s.id === raw.activeStyleId)
    ? raw.activeStyleId
    : BUILTIN_VISUAL_STYLES[0].id;

  return {
    schemaVersion: SCHEMA_VERSION,
    activeStyleId: validStyleId,
    visualStyles: mergedStyles,
    nextSeq: Math.max(1, Number(raw.nextSeq) || raw.garments.length + 1),
    spaces: Array.isArray(raw.spaces) && raw.spaces.length > 0 ? raw.spaces : createSeedState().spaces,
    zones: Array.isArray(raw.zones) ? raw.zones : [],
    garments: Array.isArray(raw.garments) ? raw.garments : [],
    settings: {
      ...DEFAULT_API_SETTINGS,
      ...(raw.settings || {})
    }
  };
}
