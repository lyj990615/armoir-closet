import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { WardrobeRepository, isSafeImageDataUrl, normalizeAppState } from '../src/data/db';
import { BoundedLruCache, FULL_IMAGE_LRU_LIMIT } from '../src/data/imageCache';
import { createSeedState } from '../src/data/seed';

describe('WardrobeRepository — Local-First IndexedDB & Backup', () => {
  let repo: WardrobeRepository;

  beforeEach(async () => {
    repo = new WardrobeRepository();
    await repo.resetAll();
  });

  it('loads default seed state with Cool White theme and persists mutations', async () => {
    const state = await repo.loadState();
    expect(state.activeStyleId).toBe('vs_cool_white');
    expect(state.garments.length).toBe(8);

    state.spaces[0].name = '定制衣帽间';
    await repo.saveState(state);

    const repo2 = new WardrobeRepository();
    const reloaded = await repo2.loadState();
    expect(reloaded.spaces[0].name).toBe('定制衣帽间');
  });

  it('stores, caches, exports, imports, and deletes binary image data URLs', async () => {
    const state = await repo.loadState();
    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const imgId = 'img_studio_g_1';

    await repo.saveImage(imgId, samplePng);
    state.garments[0].studioImageId = imgId;
    await repo.saveState(state);

    expect(repo.getCachedImage(imgId)).toBe(samplePng);
    expect(repo.getStorageSummary().imageCount).toBe(1);

    const backup = await repo.exportBackup(state);
    expect(backup.app).toBe('ARMOIR');
    expect(backup.images[imgId]).toBe(samplePng);

    // Wipe and restore from backup JSON
    await repo.resetAll();
    expect(repo.getCachedImage(imgId)).toBeNull();

    const restored = await repo.importBackup(JSON.stringify(backup));
    expect(restored.garments[0].studioImageId).toBe(imgId);
    expect(repo.getCachedImage(imgId)).toBe(samplePng);

    // Delete image cleanly
    await repo.deleteImage(imgId);
    expect(repo.getCachedImage(imgId)).toBeNull();
  });

  it('rejects malformed backup JSON safely without corrupting state', async () => {
    await expect(repo.importBackup('{"app":"OTHER"}')).rejects.toThrow('备份文件格式无效');
  });

  it('preserves user custom visual styles while keeping built-in themes updated', () => {
    const seed = createSeedState();
    seed.visualStyles.push({
      id: 'vs_custom_1',
      name: '我的松石蓝',
      bg_paper: '#FFFFFF',
      bg_card: '#F0F4F8',
      accent_color: '#1D5B79',
      border_style: 'solid',
      card_radius: 10,
      show_seq: true,
      show_price: true,
      show_location: true,
      is_builtin: false
    });
    seed.activeStyleId = 'vs_custom_1';

    const normalized = normalizeAppState(seed);
    expect(normalized.activeStyleId).toBe('vs_custom_1');
    expect(normalized.visualStyles.some((s) => s.id === 'vs_cool_white')).toBe(true);
    expect(normalized.visualStyles.some((s) => s.id === 'vs_custom_1')).toBe(true);
  });

  it('sanitizes malicious CSS hex strings in imported custom visual styles', () => {
    const seed = createSeedState();
    seed.visualStyles.push({
      id: 'vs_bad',
      name: '注入测试',
      bg_paper: 'red; background-image: url(evil)',
      bg_card: 'not-a-hex',
      accent_color: '#23436B',
      border_style: 'solid',
      card_radius: 999,
      show_seq: true,
      show_price: true,
      show_location: true,
      is_builtin: false
    });

    const normalized = normalizeAppState(seed);
    const bad = normalized.visualStyles.find((s) => s.id === 'vs_bad')!;
    expect(bad.bg_paper).toBe('#FFFFFF');
    expect(bad.bg_card).toBe('#F4F6F8');
    expect(bad.card_radius).toBe(24);
  });

  it('evicts least-recently-used entries in BoundedLruCache and keeps hot entries on get()', () => {
    const cache = new BoundedLruCache<string, string>(3);
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    // Touch 'a' so 'b' becomes least-recently-used
    expect(cache.get('a')).toBe('1');
    cache.set('d', '4');

    expect(cache.size).toBe(3);
    expect(cache.has('b')).toBe(false);
    expect(cache.has('a')).toBe(true);
    expect(cache.has('c')).toBe(true);
    expect(cache.has('d')).toBe(true);
  });

  it('stores and resolves images across dual IndexedDB stores (images + thumbs) within bounded RAM limits', async () => {
    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const total = FULL_IMAGE_LRU_LIMIT + 4;

    for (let i = 0; i < total; i++) {
      await repo.saveImage(`img_lru_${i}`, samplePng);
    }

    // Storage index tracks all persisted images on disk, while full RAM LRU evicted oldest entry
    expect(repo.getStorageSummary().imageCount).toBe(total);
    expect(repo.getCachedImage('img_lru_0')).toBeNull();
    expect(repo.getThumbCached('img_lru_0')).toBe(samplePng);

    // Fresh repository instance reads both thumbnail store & full image store on demand from IndexedDB
    const coldRepo = new WardrobeRepository();
    await coldRepo.init();
    expect(coldRepo.getStorageSummary().imageCount).toBe(total);
    expect(coldRepo.getThumbCached('img_lru_0')).toBeNull();

    const thumb = await coldRepo.resolveImage('img_lru_0', true);
    expect(thumb).toBe(samplePng);
    expect(coldRepo.getThumbCached('img_lru_0')).toBe(samplePng);

    const full = await coldRepo.resolveImage('img_lru_0', false);
    expect(full).toBe(samplePng);
    expect(coldRepo.getCachedImage('img_lru_0')).toBe(samplePng);

    // Deleting image removes from both stores
    await coldRepo.deleteImage('img_lru_0');
    const verifyRepo = new WardrobeRepository();
    expect(await verifyRepo.resolveImage('img_lru_0', true)).toBeNull();
    expect(await verifyRepo.resolveImage('img_lru_0', false)).toBeNull();
  });

  it('sanitizes malicious backup entity IDs and rejects unsafe SVG/quote image data URLs', async () => {
    const seed = createSeedState();
    const evilSpaceId = 'sp_1" onclick="alert(1)';
    const evilZoneId = "zn_1' onmouseover='evil()";
    const evilGarmentId = 'g_1"><script>alert(1)</script>';
    const evilStyleId = 'vs_x"><img src=x onerror=alert(1)>';
    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const evilSvgDataUrl = 'data:image/svg+xml,<svg onload="alert(1)"/>';
    const evilQuotedPng = 'data:image/png;base64,AAAA" onerror="alert(1)';

    expect(isSafeImageDataUrl(validPng)).toBe(true);
    expect(isSafeImageDataUrl(evilSvgDataUrl)).toBe(false);
    expect(isSafeImageDataUrl(evilQuotedPng)).toBe(false);

    seed.spaces = [{ id: evilSpaceId, name: '主卧', columns: 2 }];
    seed.zones = [{ id: evilZoneId, spaceId: evilSpaceId, name: '左区', moduleType: 'tall_hang', colIndex: 0, rowOrder: 0 }];
    seed.garments = [
      {
        ...seed.garments[0],
        id: evilGarmentId,
        location_id: evilZoneId,
        originalImageId: 'img_ok"bad',
        studioImageId: evilSvgDataUrl
      }
    ];
    seed.visualStyles.push({
      id: evilStyleId,
      name: 'XSS Theme',
      bg_paper: '#FFFFFF',
      bg_card: '#F4F6F8',
      accent_color: '#23436B',
      border_style: 'solid',
      card_radius: 8,
      show_seq: true,
      show_price: true,
      show_location: true,
      is_builtin: false
    });
    seed.activeStyleId = evilStyleId;

    const payload = {
      app: 'ARMOIR',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      state: seed,
      images: {
        'img_ok"bad': validPng,
        img_evil_svg: evilSvgDataUrl,
        img_evil_quote: evilQuotedPng
      }
    };

    const restored = await repo.importBackup(JSON.stringify(payload));
    const safeIdPattern = /^[a-zA-Z0-9_-]+$/;

    expect(restored.spaces[0].id).toMatch(safeIdPattern);
    expect(restored.zones[0].id).toMatch(safeIdPattern);
    expect(restored.zones[0].spaceId).toBe(restored.spaces[0].id);
    expect(restored.garments[0].id).toMatch(safeIdPattern);
    expect(restored.garments[0].location_id).toBe(restored.zones[0].id);
    expect(restored.activeStyleId).toMatch(safeIdPattern);
    expect(restored.garments[0].originalImageId).toBe('img_okbad');
    expect(restored.garments[0].studioImageId).toBeNull();
    // Only the safe raster PNG image was imported; SVG & quote-injected payloads were dropped
    expect(repo.getStorageSummary().imageCount).toBe(1);
    expect(await repo.resolveImage('img_okbad', false)).toBe(validPng);
    expect(await repo.resolveImage('img_evil_svg', false)).toBeNull();
    expect(await repo.resolveImage('img_evil_quote', false)).toBeNull();
  });
});
