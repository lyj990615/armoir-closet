import type {
  CategoryKey,
  ClosetModuleType,
  ClosetSpace,
  ClosetZone,
  Garment,
  VisualStyle
} from '../types/domain';
import { CATEGORIES, COLORS } from '../data/constants';
import { escapeHtml } from '../services/filterEngine';
import { buildGarmentSvg } from './svgArt';
import { isDarkHex } from './themeEngine';

export interface CategoryStatItem {
  key: Exclude<CategoryKey, 'all'>;
  label: string;
  count: number;
  pct: number;
  color: string;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_BORDER_STYLES = new Set<VisualStyle['border_style']>(['solid', 'dashed', 'none']);

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  const trimmed = (value || '').trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeBorderStyle(value: string | undefined): VisualStyle['border_style'] {
  return value && SAFE_BORDER_STYLES.has(value as VisualStyle['border_style'])
    ? (value as VisualStyle['border_style'])
    : 'solid';
}

function sanitizeRadius(value: number | undefined, fallback = 8): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.min(24, Math.round(num))) : fallback;
}

const TELEMETRY_PALETTE = [
  'var(--accent)',
  '#5A7696',
  '#8C7A6B',
  '#4F6D5A',
  '#B86B4B',
  '#7C6D8A',
  '#9AA3AE',
  '#6E8A8F'
];

export function computeCategoryStats(activeGarments: Garment[]): CategoryStatItem[] {
  const total = activeGarments.length;
  const rows = CATEGORIES.filter((c) => c.key !== 'all')
    .map((c) => {
      const count = activeGarments.filter((g) => g.category_l1 === c.key).length;
      return {
        key: c.key as Exclude<CategoryKey, 'all'>,
        label: c.label,
        count
      };
    })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  return rows.map((item, idx) => ({
    ...item,
    pct: total > 0 ? Math.round((item.count / total) * 100) : 0,
    color: TELEMETRY_PALETTE[idx % TELEMETRY_PALETTE.length]
  }));
}

export function buildCategoryDonutHtml(stats: CategoryStatItem[], totalActive: number): string {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  if (stats.length === 0 || totalActive === 0) {
    return `
      <svg class="cat-donut-svg" viewBox="0 0 94 94" aria-hidden="true">
        <circle cx="47" cy="47" r="${radius}" fill="none" stroke="var(--bg-card)" stroke-width="8"></circle>
      </svg>
      <div class="cat-donut-center">
        <span class="cat-donut-total mono">0</span>
        <span class="cat-donut-top">暂无</span>
      </div>`;
  }

  const gap = stats.length > 1 ? 2.4 : 0;
  let offset = 0;

  const segmentsHtml = stats
    .map((item) => {
      const rawLen = (item.count / totalActive) * circumference;
      const segLen = Math.max(2, rawLen - gap);
      const circle = `<circle cx="47" cy="47" r="${radius}" fill="none" stroke="${item.color}" stroke-width="8" stroke-linecap="butt" stroke-dasharray="${segLen.toFixed(2)} ${(circumference - segLen).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"></circle>`;
      offset += rawLen;
      return circle;
    })
    .join('');

  const topCat = stats[0];

  return `
    <svg class="cat-donut-svg" viewBox="0 0 94 94" aria-hidden="true">
      <circle cx="47" cy="47" r="${radius}" fill="none" stroke="var(--bg-card)" stroke-width="8"></circle>
      ${segmentsHtml}
    </svg>
    <div class="cat-donut-center">
      <span class="cat-donut-total mono">${totalActive}</span>
      <span class="cat-donut-top">${escapeHtml(topCat.label)} ${topCat.pct}%</span>
    </div>`;
}

export function buildCategoryBarsHtml(stats: CategoryStatItem[]): string {
  if (stats.length === 0) {
    return '<span class="muted-xs">暂无在柜单品</span>';
  }
  const maxCount = Math.max(1, ...stats.map((c) => c.count));
  return stats
    .map(
      (c) => `
      <button type="button" class="cat-bar-btn" data-jump-cat="${escapeHtml(c.key)}">
        <span class="cat-bar-dot" style="background:${c.color}" aria-hidden="true"></span>
        <span class="cat-bar-name">${escapeHtml(c.label)}</span>
        <span class="cat-bar-track" aria-hidden="true">
          <span class="cat-bar-fill" style="width:${Math.round((c.count / maxCount) * 100)}%;background:${c.color};display:block;"></span>
        </span>
        <span class="cat-bar-val mono"><strong>${c.count}件</strong> · ${c.pct}%</span>
      </button>`
    )
    .join('');
}

export function buildWardrobeColorDna(activeGarments: Garment[]): {
  barHtml: string;
  summaryText: string;
} {
  const counts = new Map<string, number>();
  for (const g of activeGarments) {
    const code = (g.color_code || '').trim();
    if (!code) continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }

  const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const totalColored = entries.reduce((sum, [, n]) => sum + n, 0);

  if (totalColored === 0) {
    return {
      barHtml: '<span class="vault-dna-seg" style="width:100%;background:rgba(255,255,255,0.18);"></span>',
      summaryText: '色相基因 · 待录入主色'
    };
  }

  const barHtml = entries
    .map(([code, count]) => {
      const meta = COLORS.find((c) => c.code === code);
      const fill = meta
        ? HEX_COLOR_RE.test(meta.hex) || meta.hex.startsWith('linear-gradient(')
          ? meta.hex
          : '#9AA3AE'
        : '#9AA3AE';
      const pct = ((count / totalColored) * 100).toFixed(2);
      return `<span class="vault-dna-seg" style="width:${pct}%;background:${escapeHtml(fill)};" title="${escapeHtml(code)} ${count}件"></span>`;
    })
    .join('');

  const topNames = entries
    .slice(0, 3)
    .map(([code]) => code)
    .join(' · ');

  return {
    barHtml,
    summaryText: `色相基因 · ${topNames}`
  };
}

export function buildMiniModuleIcon(moduleType: ClosetModuleType): string {
  switch (moduleType) {
    case 'tall_hang':
    case 'short_hang':
      return `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8 3.2a1.2 1.2 0 1 1 1.1 1.6L8 5.6 2.5 9.8h11L8 5.6" />
        <line x1="2.5" y1="12.6" x2="13.5" y2="12.6" />
      </svg>`;
    case 'drawer':
      return `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.6" />
        <line x1="6.2" y1="8" x2="9.8" y2="8" />
      </svg>`;
    case 'shoe_rack':
      return `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2.5 10.8h11v-1.8c0-1.3-1.8-2-3.4-3.3L7.5 7.4c-1.8 1-5 1.3-5 3.4Z" />
        <line x1="2" y1="13" x2="14" y2="13" />
      </svg>`;
    case 'box':
      return `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
        <line x1="2.5" y1="6.6" x2="13.5" y2="6.6" />
        <line x1="6.4" y1="9.6" x2="9.6" y2="9.6" />
      </svg>`;
    default:
      return `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="3.5" width="10" height="3.2" rx="0.9" />
        <rect x="3" y="8" width="10" height="3.2" rx="0.9" />
        <line x1="2" y1="13.2" x2="14" y2="13.2" />
      </svg>`;
  }
}

export function buildSpatialGroupsHtml(
  spaces: ClosetSpace[],
  zones: ClosetZone[],
  activeGarments: Garment[]
): string {
  if (spaces.length === 0 || zones.length === 0) {
    return '<span class="muted-xs">暂无衣柜分区，点右上角「查看柜图」开始搭建。</span>';
  }

  return spaces
    .map((sp) => {
      const spZones = zones
        .filter((z) => z.spaceId === sp.id)
        .sort((a, b) => (a.colIndex || 0) - (b.colIndex || 0) || (a.rowOrder || 0) - (b.rowOrder || 0));

      const spZoneIds = new Set(spZones.map((z) => z.id));
      const spaceCount = activeGarments.filter((g) => spZoneIds.has(g.location_id)).length;

      const chipsHtml =
        spZones.length === 0
          ? '<span class="muted-xs">尚未添加分区</span>'
          : spZones
              .map((z) => {
                const count = activeGarments.filter((g) => g.location_id === z.id).length;
                return `
                  <button type="button" class="loc-chip-btn ${count === 0 ? 'is-empty' : ''}" data-jump-loc="${escapeHtml(z.id)}">
                    <span class="loc-chip-icon">${buildMiniModuleIcon(z.moduleType)}</span>
                    <span>${escapeHtml(z.name)}</span>
                    <span class="loc-chip-count mono">${count}</span>
                  </button>`;
              })
              .join('');

      return `
        <div class="spatial-group">
          <div class="spatial-group-head">
            <span class="spatial-group-name">${escapeHtml(sp.name)}</span>
            <span class="spatial-group-count mono">${spaceCount} 件</span>
          </div>
          <div class="spatial-chip-flow">${chipsHtml}</div>
        </div>`;
    })
    .join('');
}

function buildMiniCoatSilhouette(fill: string): string {
  const safeFill = sanitizeHexColor(fill, '#1A2028');
  return `<svg viewBox="0 0 60 76" fill="none" aria-hidden="true">
    <path d="M22 12 L30 16 L38 12 L48 18 L52 44 L45 45 L42 26 L43 66 L17 66 L18 26 L15 45 L8 44 L12 18 Z" fill="${safeFill}" opacity="0.24" stroke="${safeFill}" stroke-width="1.6" stroke-linejoin="round"/>
    <line x1="30" y1="18" x2="30" y2="66" stroke="${safeFill}" stroke-width="1.2" opacity="0.5"/>
  </svg>`;
}

function buildMiniShirtSilhouette(fill: string): string {
  const safeFill = sanitizeHexColor(fill, '#23436B');
  return `<svg viewBox="0 0 60 76" fill="none" aria-hidden="true">
    <path d="M22 14 Q30 20 38 14 L49 21 L52 46 L44 47 L41 28 L41 62 L19 62 L19 28 L16 47 L8 46 L11 21 Z" fill="${safeFill}" opacity="0.20" stroke="${safeFill}" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

export function shortThemeLabel(name: string): string {
  return name.replace(/（默认）$/, '').trim();
}

export function buildThemeWallHtml(visualStyles: VisualStyle[], activeStyleId: string): string {
  return visualStyles
    .map((st) => {
      const safeId = escapeHtml(st.id);
      const safePaper = sanitizeHexColor(st.bg_paper, '#FFFFFF');
      const safeCard = sanitizeHexColor(st.bg_card, '#F4F6F8');
      const safeAccent = sanitizeHexColor(st.accent_color, '#23436B');
      const safeBorder = sanitizeBorderStyle(st.border_style);
      const safeRadius = sanitizeRadius(st.card_radius, 8);
      const isActive = st.id === activeStyleId;
      const dark = isDarkHex(safePaper);
      const ink = dark ? '#E8EDF3' : '#1A2028';
      const line = dark ? 'rgba(255,255,255,0.14)' : 'rgba(18,22,27,0.12)';
      const borderCss =
        safeBorder === 'none'
          ? '1px solid transparent'
          : `1px ${safeBorder} ${line}`;
      const miniRadius = Math.max(0, Math.round(safeRadius * 0.55));
      const borderText = safeBorder === 'none' ? '无框' : safeBorder === 'dashed' ? '虚线' : '细线';

      const customOps = st.is_builtin
        ? ''
        : `<div class="style-theme-ops">
             <button type="button" class="style-op-btn" data-edit-style="${safeId}">编辑</button>
             <button type="button" class="style-op-btn is-danger" data-del-style="${safeId}">删除</button>
           </div>`;

      return `
        <div class="style-theme-card ${isActive ? 'active' : ''}">
          <button type="button" class="style-theme-apply" data-apply-style="${safeId}">
            <div class="style-mini-stage" style="background:${safePaper};">
              ${isActive ? '<span class="style-active-seal">✓ 使用中</span>' : ''}
              <div class="style-mini-chrome">
                <span class="style-mini-bar-line" style="background:${ink};"></span>
                <span class="style-mini-accent-dot" style="background:${safeAccent};"></span>
              </div>
              <div class="style-mini-cards">
                <div class="style-mini-slot" style="background:${safeCard};border:${borderCss};border-radius:${miniRadius}px;">
                  ${st.show_seq ? `<span class="style-mini-seq" style="background:${ink};"></span>` : ''}
                  <span class="style-mini-tag" style="background:${safeAccent};"></span>
                  ${buildMiniCoatSilhouette(ink)}
                </div>
                <div class="style-mini-slot" style="background:${safeCard};border:${borderCss};border-radius:${miniRadius}px;">
                  ${st.show_seq ? `<span class="style-mini-seq" style="background:${ink};"></span>` : ''}
                  <span class="style-mini-tag" style="background:${safeAccent};"></span>
                  ${buildMiniShirtSilhouette(safeAccent)}
                </div>
              </div>
            </div>
            <div class="style-theme-foot">
              <div class="style-theme-name-row">
                <span class="style-theme-name">${escapeHtml(shortThemeLabel(st.name))}</span>
              </div>
              <div class="style-theme-meta-row">
                <span class="style-theme-spec mono">R${safeRadius} · ${borderText}</span>
                <span class="style-theme-spec">${st.is_builtin ? (dark ? '暗房' : '典藏') : '自建'}</span>
              </div>
            </div>
          </button>
          ${customOps}
        </div>`;
    })
    .join('');
}

export function buildStyleLivePreviewHtml(d: VisualStyle): string {
  const safePaper = sanitizeHexColor(d.bg_paper, '#FFFFFF');
  const safeCard = sanitizeHexColor(d.bg_card, '#F4F6F8');
  const safeAccent = sanitizeHexColor(d.accent_color, '#23436B');
  const safeBorder = sanitizeBorderStyle(d.border_style);
  const safeRadius = sanitizeRadius(d.card_radius, 8);
  const dark = isDarkHex(safePaper);
  const ink = dark ? '#F2F5F8' : '#12161B';
  const muted = dark ? '#98A2B0' : '#6E7781';
  const line = dark ? '#2B333E' : '#E5E9EE';
  const borderCss = safeBorder === 'none' ? 'none' : `1px ${safeBorder} ${line}`;

  const items = [
    { seq: 'NO. 0001', name: '米杏色双排扣风衣', loc: '主卧 · 左挂区', price: '¥1680', svg: 'trench' },
    { seq: 'NO. 0004', name: '赤陶色真丝衬衫', loc: '主卧 · 左挂区', price: '¥890', svg: 'shirt' }
  ];

  const cardsHtml = items
    .map(
      (it) => `
      <div class="mini-pv-card">
        <div class="mini-pv-box" style="background:${safeCard};border:${borderCss};border-radius:${safeRadius}px;">
          ${buildGarmentSvg(it.svg, false)}
          ${d.show_seq ? `<span class="mono" style="position:absolute;top:5px;left:5px;font-size:10px;color:${muted};background:${safePaper};padding:1px 4px;border-radius:3px;">${it.seq}</span>` : ''}
          <span class="mono" style="position:absolute;top:5px;right:5px;font-size:10px;color:${safeAccent};border:1px solid ${line};background:${safePaper};padding:1px 4px;border-radius:3px;">STUDIO</span>
        </div>
        <div style="padding-top:5px;color:${ink};font-size:11px;font-weight:500;">${it.name}</div>
        ${
          d.show_location || d.show_price
            ? `<div style="display:flex;justify-content:space-between;font-size:10px;color:${muted};margin-top:1px;">
                <span>${d.show_location ? it.loc : ''}</span>
                <span class="mono" style="color:${safeAccent};">${d.show_price ? it.price : ''}</span>
              </div>`
            : ''
        }
      </div>`
    )
    .join('');

  return `
    <div class="pv-mock-bar" style="border-bottom-color:${line};color:${muted};">
      <span class="mono" style="color:${ink};font-weight:700;letter-spacing:0.08em;">ARMOIR · 预览</span>
      <span class="mono" style="color:${safeAccent};">${dark ? '暗房模式' : '浅色画布'}</span>
    </div>
    <div class="pv-cards-row">${cardsHtml}</div>`;
}
