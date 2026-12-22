import type {
  AutoPrefillGuess,
  CategoryKey,
  ClosetSpace,
  ClosetZone,
  CurrencyCode,
  FilterCriteria,
  Garment,
  PrefillFieldKey
} from '../types/domain';
import { CATEGORIES, CURRENCY_SYMBOLS, CURRENCY_TO_CNY } from '../data/constants';

export function escapeHtml(str: string | number | null | undefined): string {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatSeq(seq: number): string {
  return `NO. ${String(seq).padStart(4, '0')}`;
}

export function formatPrice(price: number | null | undefined, currency?: CurrencyCode): string {
  if (price == null || Number.isNaN(Number(price))) return '—';
  const sym = CURRENCY_SYMBOLS[currency || 'CNY'] || '¥';
  const num = Number(price);
  return `${sym}${Number.isInteger(num) ? num : num.toFixed(2)}`;
}

export function getCategoryLabel(key: CategoryKey | string): string {
  const found = CATEGORIES.find((c) => c.key === key);
  return found ? found.label : '未分类';
}

export function getLocationLabel(spaces: ClosetSpace[], zones: ClosetZone[], zoneId: string): string {
  if (!zoneId) return '未分配位置';
  const zone = zones.find((z) => z.id === zoneId);
  if (!zone) return '未分配位置';
  const space = spaces.find((s) => s.id === zone.spaceId);
  return space ? `${space.name} · ${zone.name}` : zone.name;
}

export function getDisplayName(g: Pick<Garment, 'name' | 'color_code' | 'category_l1' | 'category_l2' | 'seq_no'>): string {
  if (g.name && g.name.trim()) return g.name.trim();
  const colorPart = g.color_code || '';
  const catPart = g.category_l2 || getCategoryLabel(g.category_l1);
  return `${colorPart}${catPart}` || formatSeq(g.seq_no);
}

export function getZoneIdsForSpace(zones: ClosetZone[], spaceId: string): Set<string> {
  return new Set(zones.filter((z) => z.spaceId === spaceId).map((z) => z.id));
}

export function getActiveGarmentsInSpace(
  garments: Garment[],
  zones: ClosetZone[],
  spaceId: string
): Garment[] {
  const zoneIds = getZoneIdsForSpace(zones, spaceId);
  return garments.filter((g) => g.status !== 'archived' && zoneIds.has(g.location_id));
}

export function filterAndSortGarments(
  garments: Garment[],
  spaces: ClosetSpace[],
  zones: ClosetZone[],
  category: CategoryKey,
  search: string,
  filter: FilterCriteria
): Garment[] {
  const q = search.trim().toLowerCase();
  const spaceZoneIds = filter.spaceId && !filter.locationId ? getZoneIdsForSpace(zones, filter.spaceId) : null;

  const list = garments.filter((g) => {
    if (filter.status === 'active_only' && g.status === 'archived') return false;
    if (filter.status !== 'active_only' && filter.status !== 'all' && g.status !== filter.status) return false;
    if (category !== 'all' && g.category_l1 !== category) return false;
    if (filter.locationId && g.location_id !== filter.locationId) return false;
    if (spaceZoneIds && !spaceZoneIds.has(g.location_id)) return false;
    if (filter.season && (!Array.isArray(g.seasons) || !g.seasons.includes(filter.season))) return false;
    if (filter.color && g.color_code !== filter.color) return false;
    if (filter.imgType === 'ai_only' && g.ai_status !== 'succeeded') return false;
    if (filter.imgType === 'raw_only' && g.cover_mode !== 'original') return false;

    if (q) {
      const hay = [
        getDisplayName(g),
        g.brand || '',
        g.purchase_location || '',
        getLocationLabel(spaces, zones, g.location_id),
        g.notes || '',
        (g.tags || []).join(' '),
        formatSeq(g.seq_no)
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    if (filter.sort === 'price_desc') return toCnyValue(b.price, b.currency) - toCnyValue(a.price, a.currency);
    if (filter.sort === 'price_asc') return toCnyValue(a.price, a.currency) - toCnyValue(b.price, b.currency);
    if (filter.sort === 'purchase_desc') return String(b.purchased_at || '').localeCompare(String(a.purchased_at || ''));
    return b.created_at - a.created_at;
  });

  return list;
}

export function toCnyValue(price: number | null | undefined, currency?: CurrencyCode): number {
  if (price == null || Number.isNaN(Number(price))) return 0;
  const rate = CURRENCY_TO_CNY[currency || 'CNY'] ?? 1;
  return Number(price) * rate;
}

export interface WardrobeLedger {
  activeCount: number;
  archivedCount: number;
  estimatedCnyTotal: number;
  hasMixedCurrencies: boolean;
  byCurrency: Partial<Record<CurrencyCode, number>>;
}

export function computeWardrobeLedger(garments: Garment[]): WardrobeLedger {
  const active = garments.filter((g) => g.status !== 'archived');
  const archived = garments.filter((g) => g.status === 'archived');
  const byCurrency: Partial<Record<CurrencyCode, number>> = {};
  let estimatedCnyTotal = 0;

  for (const g of active) {
    if (g.price != null && !Number.isNaN(Number(g.price)) && Number(g.price) > 0) {
      const cur: CurrencyCode = g.currency || 'CNY';
      byCurrency[cur] = (byCurrency[cur] ?? 0) + Number(g.price);
      estimatedCnyTotal += toCnyValue(g.price, cur);
    }
  }

  const currencyKeys = Object.keys(byCurrency);
  return {
    activeCount: active.length,
    archivedCount: archived.length,
    estimatedCnyTotal: Math.round(estimatedCnyTotal),
    hasMixedCurrencies: currencyKeys.length > 1 || (currencyKeys.length === 1 && currencyKeys[0] !== 'CNY'),
    byCurrency
  };
}

/**
 * Strictly non-overwriting AI auto-prefill merge rule (PRD §5.3):
 * Never overwrites any field manually edited by the user or already populated.
 */
export function applyNonOverwritePrefill(target: Garment, guess: AutoPrefillGuess): PrefillFieldKey[] {
  const touched = new Set<PrefillFieldKey>(target.manual_touched_fields ?? []);
  const prefilled = new Set<PrefillFieldKey>(target.ai_prefilled_fields ?? []);

  if (
    guess.category_l1 &&
    !touched.has('category_l1') &&
    (!target.category_l1 || target.category_l1 === 'other')
  ) {
    target.category_l1 = guess.category_l1;
    prefilled.add('category_l1');
  }
  if (guess.category_l2 && !touched.has('category_l2') && !target.category_l2) {
    target.category_l2 = guess.category_l2;
    prefilled.add('category_l2');
  }
  if (guess.color_code && !touched.has('color_code') && !target.color_code) {
    target.color_code = guess.color_code;
    prefilled.add('color_code');
  }
  if (
    guess.seasons &&
    guess.seasons.length > 0 &&
    !touched.has('seasons') &&
    (!target.seasons || target.seasons.length === 0)
  ) {
    target.seasons = [...guess.seasons];
    prefilled.add('seasons');
  }
  if (guess.name && !touched.has('name') && !target.name) {
    target.name = guess.name;
    prefilled.add('name');
  }

  target.ai_prefilled_fields = Array.from(prefilled);
  return target.ai_prefilled_fields;
}
