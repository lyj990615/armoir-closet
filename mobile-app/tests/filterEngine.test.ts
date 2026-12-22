import { describe, expect, it } from 'vitest';
import { createSeedState } from '../src/data/seed';
import {
  applyNonOverwritePrefill,
  computeWardrobeLedger,
  filterAndSortGarments,
  formatPrice,
  formatSeq,
  getActiveGarmentsInSpace,
  getDisplayName,
  getLocationLabel
} from '../src/services/filterEngine';
import type { FilterCriteria, Garment } from '../src/types/domain';

const DEFAULT_FILTER: FilterCriteria = {
  sort: 'newest',
  spaceId: '',
  locationId: '',
  season: '',
  color: '',
  status: 'active_only',
  imgType: 'all'
};

describe('filterEngine — core domain logic', () => {
  it('formats sequence numbers, prices, display names, and nested locations accurately', () => {
    const seed = createSeedState();
    expect(formatSeq(7)).toBe('NO. 0007');
    expect(formatPrice(1680, 'CNY')).toBe('¥1680');
    expect(formatPrice(12.5, 'USD')).toBe('$12.50');
    expect(formatPrice(null, 'CNY')).toBe('—');
    expect(getLocationLabel(seed.spaces, seed.zones, 'zn_1')).toBe('主卧大衣柜 · 左挂衣区');
    expect(getLocationLabel(seed.spaces, seed.zones, 'unknown')).toBe('未分配位置');

    const unnamed: Pick<Garment, 'name' | 'color_code' | 'category_l1' | 'category_l2' | 'seq_no'> = {
      name: '',
      color_code: '米杏',
      category_l1: 'outerwear',
      category_l2: '风衣',
      seq_no: 9
    };
    expect(getDisplayName(unnamed)).toBe('米杏风衣');
  });

  it('enforces space-linked active garment scoping across closets', () => {
    const seed = createSeedState();
    const masterItems = getActiveGarmentsInSpace(seed.garments, seed.zones, 'sp_1');
    const entryItems = getActiveGarmentsInSpace(seed.garments, seed.zones, 'sp_2');
    const guestItems = getActiveGarmentsInSpace(seed.garments, seed.zones, 'sp_3');

    expect(masterItems.length).toBe(5);
    expect(entryItems.length).toBe(2);
    expect(guestItems.length).toBe(0); // g_8 is archived
  });

  it('filters by space, category, search text, and sorts across mixed currencies', () => {
    const seed = createSeedState();
    // Add a USD garment to verify cross-currency price sorting
    seed.garments.push({
      ...seed.garments[0],
      id: 'g_usd',
      seq_no: 9,
      name: '海外精品羊绒大衣',
      price: 500, // 500 USD ~= 3600 CNY -> should sort above 2150 CNY tote!
      currency: 'USD',
      location_id: 'zn_1',
      created_at: 1765000900000
    });

    const masterOuterwear = filterAndSortGarments(seed.garments, seed.spaces, seed.zones, 'outerwear', '', {
      ...DEFAULT_FILTER,
      spaceId: 'sp_1'
    });
    expect(masterOuterwear.map((g) => g.id)).toEqual(['g_usd', 'g_5', 'g_1']);

    const byPriceDesc = filterAndSortGarments(seed.garments, seed.spaces, seed.zones, 'all', '', {
      ...DEFAULT_FILTER,
      sort: 'price_desc'
    });
    expect(byPriceDesc[0].id).toBe('g_usd');
    expect(byPriceDesc[1].id).toBe('g_7');

    const byTagSearch = filterAndSortGarments(seed.garments, seed.spaces, seed.zones, 'all', '#Cityboy', DEFAULT_FILTER);
    expect(byTagSearch.map((g) => g.id)).toEqual(['g_5']);
  });

  it('computes wardrobe ledger totals accurately including mixed currencies', () => {
    const seed = createSeedState();
    const singleLedger = computeWardrobeLedger(seed.garments);
    expect(singleLedger.activeCount).toBe(7);
    expect(singleLedger.archivedCount).toBe(1);
    expect(singleLedger.hasMixedCurrencies).toBe(false);
    expect(singleLedger.estimatedCnyTotal).toBe(1680 + 590 + 780 + 890 + 1120 + 1290 + 2150);

    seed.garments[0].currency = 'USD';
    seed.garments[0].price = 100;
    const mixedLedger = computeWardrobeLedger(seed.garments);
    expect(mixedLedger.hasMixedCurrencies).toBe(true);
    expect(mixedLedger.byCurrency.USD).toBe(100);
  });

  it('strictly obeys non-overwrite rule when applying async AI prefill', () => {
    const garment: Garment = {
      ...createSeedState().garments[0],
      name: '我手写的羊绒外套',
      category_l1: 'other',
      category_l2: '',
      color_code: '',
      seasons: [],
      ai_prefilled_fields: [],
      manual_touched_fields: ['name', 'color_code']
    };

    const prefilled = applyNonOverwritePrefill(garment, {
      name: 'AI猜测名称',
      category_l1: 'outerwear',
      category_l2: '大衣',
      color_code: '黑',
      seasons: ['秋', '冬']
    });

    // Manually touched fields must NEVER be overwritten
    expect(garment.name).toBe('我手写的羊绒外套');
    expect(garment.color_code).toBe('');
    // Untouched empty fields are prefilled & tagged
    expect(garment.category_l1).toBe('outerwear');
    expect(garment.category_l2).toBe('大衣');
    expect(garment.seasons).toEqual(['秋', '冬']);
    expect(prefilled).toEqual(['category_l1', 'category_l2', 'seasons']);
  });
});
