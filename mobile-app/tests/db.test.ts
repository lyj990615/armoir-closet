import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { WardrobeRepository, normalizeAppState } from '../src/data/db';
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
});
