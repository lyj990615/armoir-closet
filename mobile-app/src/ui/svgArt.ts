import type { ClosetModuleType } from '../types/domain';

let svgUidCounter = 0;

export function buildModuleIcon(moduleType: ClosetModuleType): string {
  switch (moduleType) {
    case 'tall_hang':
      return `<svg viewBox="0 0 80 64" width="62" height="50" fill="none" stroke="currentColor" stroke-width="1.4">
        <line x1="6" y1="8" x2="74" y2="8" stroke-width="2"/>
        <path d="M22 8 v5 l-10 8 v34 h20 v-34 l-10 -8"/>
        <path d="M56 8 v5 l-12 9 v36 h24 v-36 l-12 -9"/>
      </svg>`;
    case 'short_hang':
      return `<svg viewBox="0 0 80 48" width="58" height="36" fill="none" stroke="currentColor" stroke-width="1.4">
        <line x1="6" y1="7" x2="74" y2="7" stroke-width="2"/>
        <path d="M24 7 v4 l-10 7 v22 h20 v-22 l-10 -7"/>
        <path d="M56 7 v4 l-10 7 v22 h20 v-22 l-10 -7"/>
      </svg>`;
    case 'shelf':
      return `<svg viewBox="0 0 80 44" width="58" height="32" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="14" y="10" width="22" height="7" rx="1.5"/>
        <rect x="14" y="20" width="22" height="7" rx="1.5"/>
        <rect x="44" y="15" width="22" height="12" rx="1.5"/>
        <line x1="6" y1="33" x2="74" y2="33" stroke-width="1.8"/>
      </svg>`;
    case 'drawer':
      return `<svg viewBox="0 0 80 34" width="56" height="24" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="8" y="5" width="64" height="24" rx="2"/>
        <line x1="30" y1="17" x2="50" y2="17" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    case 'shoe_rack':
      return `<svg viewBox="0 0 80 34" width="56" height="24" fill="none" stroke="currentColor" stroke-width="1.4">
        <path d="M12 24 h22 v-4 c0-3-4-5-8-8 l-6 4 c-4 3-8 4-8 8 Z"/>
        <path d="M46 24 h22 v-4 c0-3-4-5-8-8 l-6 4 c-4 3-8 4-8 8 Z"/>
        <line x1="6" y1="28" x2="74" y2="28" stroke-width="1.8"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 80 36" width="54" height="26" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="16" y="7" width="48" height="22" rx="2"/>
        <line x1="16" y1="14" x2="64" y2="14"/>
        <line x1="34" y1="21" x2="46" y2="21" stroke-width="2"/>
      </svg>`;
  }
}

export function buildGarmentSvg(svgKey: string, isRaw: boolean): string {
  const uid = `g${++svgUidCounter}`;
  const rawBg = isRaw
    ? `<rect width="300" height="400" fill="#CFC4B2"/>
       <path d="M0 70 Q90 55 180 78 T300 65 L300 400 L0 400 Z" fill="#C2B5A0" opacity="0.72"/>
       <path d="M0 240 Q120 225 220 255 T300 242" stroke="#B3A48E" stroke-width="4" fill="none"/>
       <path d="M25 320 L95 345 M210 40 L275 62" stroke="#A69680" stroke-width="3" opacity="0.5"/>
       <circle cx="55" cy="95" r="22" fill="#B5A68E" opacity="0.35"/>`
    : '';

  const hanger = isRaw
    ? `<path d="M150 38 C150 24 166 24 166 36 C166 43 158 46 150 52 L82 96 L218 96 L150 52" fill="none" stroke="#7E5B3A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';

  const transformAttr = isRaw ? 'transform="translate(10,16) rotate(-4 150 200) scale(0.95)"' : '';
  const filterShadow = isRaw ? '' : 'style="filter: drop-shadow(0 12px 16px rgba(18,22,27,0.12))"';

  let defs = '';
  let garmentShape = '';
  switch (svgKey) {
    case 'trench':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#EAE1CE"/><stop offset="55%" stop-color="#DDD1B9"/><stop offset="100%" stop-color="#CFC0A4"/>
        </linearGradient>
        <linearGradient id="${uid}_lap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D4C5AA"/><stop offset="100%" stop-color="#C2B193"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M108 72 L150 86 L192 72 L228 96 L246 212 L218 216 L204 134 L210 326 L90 326 L96 134 L82 216 L54 212 L72 96 Z" fill="url(#${uid}_fab)" stroke="#BFB093" stroke-width="1.6"/>
          <path d="M110 74 L132 138 L150 118 L168 138 L190 74 L150 88 Z" fill="url(#${uid}_lap)" stroke="#B0A082" stroke-width="1.2"/>
          <path d="M98 134 Q108 215 104 324 M202 134 Q192 215 196 324" stroke="rgba(120,102,74,0.22)" stroke-width="1.5" fill="none"/>
          <line x1="150" y1="118" x2="150" y2="326" stroke="#B5A486" stroke-width="1.4"/>
          <rect x="92" y="182" width="116" height="14" rx="2" fill="#CBBBA0" stroke="#AA997B" stroke-width="1.3"/>
          <rect x="142" y="179" width="16" height="20" rx="2" fill="#7A5230" stroke="#593A1F" stroke-width="1"/>
          <circle cx="132" cy="146" r="3.4" fill="#594330"/><circle cx="168" cy="146" r="3.4" fill="#594330"/>
          <circle cx="132" cy="226" r="3.4" fill="#594330"/><circle cx="168" cy="226" r="3.4" fill="#594330"/>
        </g>`;
      break;
    case 'knit':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3A3834"/><stop offset="50%" stop-color="#282724"/><stop offset="100%" stop-color="#1C1B19"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M112 74 Q150 96 188 74 L232 102 L248 228 L216 232 L202 138 L202 310 L98 310 L98 138 L84 232 L52 228 L68 102 Z" fill="url(#${uid}_fab)" stroke="#171614" stroke-width="1.6"/>
          <path d="M114 74 Q150 98 186 74" fill="none" stroke="#4D4A44" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M116 74 Q150 93 184 74" fill="none" stroke="#181715" stroke-width="2" stroke-linecap="round"/>
          <rect x="98" y="294" width="104" height="16" fill="#1E1D1B"/>
          <line x1="114" y1="118" x2="114" y2="290" stroke="rgba(255,255,255,0.08)" stroke-width="1.2" stroke-dasharray="2 4"/>
          <line x1="150" y1="106" x2="150" y2="290" stroke="rgba(255,255,255,0.06)" stroke-width="1" stroke-dasharray="2 4"/>
          <line x1="186" y1="118" x2="186" y2="290" stroke="rgba(255,255,255,0.08)" stroke-width="1.2" stroke-dasharray="2 4"/>
        </g>`;
      break;
    case 'jeans':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4B688C"/><stop offset="50%" stop-color="#3C5676"/><stop offset="100%" stop-color="#2D435E"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M98 72 L202 72 L212 332 L162 332 L150 176 L138 332 L88 332 Z" fill="url(#${uid}_fab)" stroke="#273B54" stroke-width="1.6"/>
          <rect x="98" y="72" width="104" height="17" fill="#324863"/>
          <path d="M115 170 Q112 245 106 320 M185 170 Q188 245 194 320" stroke="rgba(255,255,255,0.14)" stroke-width="5" stroke-linecap="round" fill="none"/>
          <line x1="150" y1="89" x2="150" y2="148" stroke="#D7AE74" stroke-width="1.5"/>
          <circle cx="150" cy="80" r="3.4" fill="#CFA56B"/>
          <path d="M102 104 Q122 110 128 89 M198 104 Q178 110 172 89" fill="none" stroke="#D7AE74" stroke-width="1.3"/>
        </g>`;
      break;
    case 'shirt':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#D9643D"/><stop offset="52%" stop-color="#C6512B"/><stop offset="100%" stop-color="#A63F1E"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M114 74 L150 88 L186 74 L228 98 L244 224 L214 228 L200 138 L200 314 Q150 322 100 314 L100 138 L86 228 L56 224 L72 98 Z" fill="url(#${uid}_fab)" stroke="#953517" stroke-width="1.6"/>
          <path d="M116 74 L142 108 L150 88 L158 108 L184 74" fill="#AE421F" stroke="#913315" stroke-width="1"/>
          <line x1="150" y1="90" x2="150" y2="317" stroke="#8C3114" stroke-width="1.3"/>
          <circle cx="150" cy="126" r="2.7" fill="#FAF6EE"/><circle cx="150" cy="166" r="2.7" fill="#FAF6EE"/>
          <circle cx="150" cy="206" r="2.7" fill="#FAF6EE"/><circle cx="150" cy="246" r="2.7" fill="#FAF6EE"/>
        </g>`;
      break;
    case 'jacket':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#5B7560"/><stop offset="55%" stop-color="#4A624F"/><stop offset="100%" stop-color="#384C3C"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M110 74 L190 74 L228 98 L244 220 L214 224 L200 138 L202 302 L98 302 L100 138 L86 224 L56 220 L72 98 Z" fill="url(#${uid}_fab)" stroke="#2F4033" stroke-width="1.6"/>
          <path d="M114 74 L150 96 L186 74" fill="#3D5242" stroke="#2D3D30" stroke-width="1.2"/>
          <rect x="108" y="154" width="32" height="38" rx="2" fill="#425847" stroke="#2F4033" stroke-width="1.2"/>
          <rect x="160" y="154" width="32" height="38" rx="2" fill="#425847" stroke="#2F4033" stroke-width="1.2"/>
          <line x1="150" y1="96" x2="150" y2="302" stroke="#29382C" stroke-width="2"/>
        </g>`;
      break;
    case 'dress':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#43413D"/><stop offset="50%" stop-color="#2F2E2B"/><stop offset="100%" stop-color="#1E1D1B"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M118 68 L130 68 L138 112 L162 112 L170 68 L182 68 L194 150 L226 334 Q150 342 74 334 L106 150 Z" fill="url(#${uid}_fab)" stroke="#171614" stroke-width="1.6"/>
          <line x1="106" y1="156" x2="194" y2="156" stroke="#4D4B45" stroke-width="1.4"/>
        </g>`;
      break;
    case 'loafers':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F2ECE0"/><stop offset="100%" stop-color="#DDD3C0"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M62 228 Q70 156 106 148 Q134 150 138 228 L138 264 Q100 274 62 264 Z" fill="url(#${uid}_fab)" stroke="#BFB39E" stroke-width="1.6"/>
          <path d="M162 228 Q166 150 194 148 Q230 156 238 228 L238 264 Q200 274 162 264 Z" fill="url(#${uid}_fab)" stroke="#BFB39E" stroke-width="1.6"/>
          <rect x="60" y="256" width="80" height="16" rx="6" fill="#2A2723"/>
          <rect x="160" y="256" width="80" height="16" rx="6" fill="#2A2723"/>
          <rect x="76" y="192" width="48" height="13" rx="4" fill="#D5CBB7" stroke="#BCAE97" stroke-width="1"/>
          <rect x="176" y="192" width="48" height="13" rx="4" fill="#D5CBB7" stroke="#BCAE97" stroke-width="1"/>
        </g>`;
      break;
    case 'tote':
      defs = `<defs>
        <linearGradient id="${uid}_fab" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#A16E48"/><stop offset="55%" stop-color="#8A5A38"/><stop offset="100%" stop-color="#6E4427"/>
        </linearGradient>
      </defs>`;
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <path d="M112 146 C112 82 188 82 188 146" fill="none" stroke="#684125" stroke-width="8" stroke-linecap="round"/>
          <path d="M76 146 L224 146 L212 318 L88 318 Z" fill="url(#${uid}_fab)" stroke="#623C22" stroke-width="1.6"/>
          <line x1="86" y1="176" x2="214" y2="176" stroke="#BA8860" stroke-width="1.3" stroke-dasharray="4 3"/>
        </g>`;
      break;
    default:
      garmentShape = `
        <g ${transformAttr} ${filterShadow}>
          <rect x="94" y="88" width="112" height="224" rx="8" fill="#DED7C8" stroke="#BDB39F" stroke-width="1.6"/>
        </g>`;
  }

  const rawTint = isRaw ? `<rect width="300" height="400" fill="rgba(120,92,48,0.08)"/>` : '';
  return `<svg viewBox="0 0 300 400" class="garment-svg" xmlns="http://www.w3.org/2000/svg">${defs}${rawBg}${hanger}${garmentShape}${rawTint}</svg>`;
}
