/* ARMOIR 简橱 v1.0 Interactive Prototype
 * Features: 3D Wardrobe Doors -> Space-Linked Blurred Interior + Category Cards -> Garment Gallery + Dual DIY
 * Pure Vanilla JS (no build step, works on file:// protocol)
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'armoir_proto_v1';

  const CATEGORIES = [
    { key: 'all', label: '全部', en: 'ALL ARCHIVE' },
    { key: 'outerwear', label: '外套', en: 'OUTERWEAR' },
    { key: 'top', label: '上装', en: 'TOPS' },
    { key: 'bottom', label: '下装', en: 'BOTTOMS' },
    { key: 'dress', label: '裙装', en: 'DRESSES' },
    { key: 'shoes', label: '鞋履', en: 'SHOES' },
    { key: 'bag', label: '包袋', en: 'BAGS' },
    { key: 'accessory', label: '配饰', en: 'ACCESSORIES' },
    { key: 'other', label: '未分类', en: 'UNSORTED' }
  ];

  const COLORS = [
    { code: '黑', hex: '#1E1D1B' },
    { code: '白', hex: '#FAF9F6' },
    { code: '米杏', hex: '#E5DCCB' },
    { code: '灰', hex: '#9B9890' },
    { code: '卡其', hex: '#B99C74' },
    { code: '棕', hex: '#7A5438' },
    { code: '赤陶', hex: '#C8522B' },
    { code: '苔绿', hex: '#4B6350' },
    { code: '靛蓝', hex: '#355070' },
    { code: '深蓝', hex: '#1F2E46' },
    { code: '酒红', hex: '#7C2E35' },
    { code: '花色', hex: 'linear-gradient(135deg,#C8522B 0%,#E5DCCB 50%,#355070 100%)' }
  ];

  const SEASONS = ['春', '夏', '秋', '冬'];

  const STATUS_LIST = [
    { key: 'in_closet', label: '在柜中' },
    { key: 'cleaning', label: '清洗中' },
    { key: 'lent', label: '外借中' },
    { key: 'archived', label: '已归档' }
  ];

  const CURRENCY_SYMBOLS = { CNY: '¥', USD: '$', EUR: '€', JPY: 'JP¥' };

  const AI_STYLES = {
    flat_lay: '经典平铺',
    ghost_mannequin: '立体塑形',
    true_cutout: '纯净去背'
  };

  // Architectural Closet Module Types
  const MODULE_TYPES = [
    { key: 'tall_hang', label: '长挂衣区', sizeClass: 'mod-tall' },
    { key: 'short_hang', label: '短挂衣区', sizeClass: 'mod-medium' },
    { key: 'shelf', label: '叠放隔板', sizeClass: 'mod-medium' },
    { key: 'drawer', label: '抽屉格', sizeClass: 'mod-compact' },
    { key: 'shoe_rack', label: '鞋架层', sizeClass: 'mod-compact' },
    { key: 'box', label: '收纳箱/顶柜', sizeClass: 'mod-compact' }
  ];

  // Quick Closet Templates
  const CLOSET_TEMPLATES = [
    {
      key: 'double_door',
      title: '双门标准衣柜',
      desc: '2列：长挂区 + 叠放 + 抽屉',
      columns: 2,
      modules: [
        { colIndex: 0, moduleType: 'tall_hang', name: '长挂衣区' },
        { colIndex: 0, moduleType: 'drawer', name: '底部抽屉' },
        { colIndex: 1, moduleType: 'short_hang', name: '短挂衣区' },
        { colIndex: 1, moduleType: 'shelf', name: '叠放隔板' },
        { colIndex: 1, moduleType: 'drawer', name: '配饰抽屉' }
      ]
    },
    {
      key: 'walk_in_3',
      title: '三列步入式衣帽间',
      desc: '3列：顶柜 + 长短挂 + 多层叠放',
      columns: 3,
      modules: [
        { colIndex: 0, moduleType: 'box', name: '换季顶柜 A' },
        { colIndex: 0, moduleType: 'tall_hang', name: '大衣长裙区' },
        { colIndex: 1, moduleType: 'short_hang', name: '衬衫西装区' },
        { colIndex: 1, moduleType: 'drawer', name: '裤架/抽屉 1' },
        { colIndex: 1, moduleType: 'drawer', name: '抽屉 2' },
        { colIndex: 2, moduleType: 'shelf', name: '针织叠放区' },
        { colIndex: 2, moduleType: 'shoe_rack', name: '包袋鞋履层' }
      ]
    },
    {
      key: 'rack_shoe',
      title: '开放挂架 + 玄关鞋柜',
      desc: '2列：常穿挂架 + 多层鞋架',
      columns: 2,
      modules: [
        { colIndex: 0, moduleType: 'short_hang', name: '次日穿搭挂架' },
        { colIndex: 0, moduleType: 'box', name: '底部包袋筐' },
        { colIndex: 1, moduleType: 'shoe_rack', name: '鞋架第 1 层' },
        { colIndex: 1, moduleType: 'shoe_rack', name: '鞋架第 2 层' },
        { colIndex: 1, moduleType: 'drawer', name: '出门配饰盒' }
      ]
    },
    {
      key: 'blank',
      title: '空白自定义衣柜',
      desc: '1列空白起步，全部模块自己搭',
      columns: 1,
      modules: [{ colIndex: 0, moduleType: 'shelf', name: '默认分区 1' }]
    }
  ];

  // Visual Style Studio Presets
  const STYLE_PAPER_PRESETS = ['#FFFFFF', '#F8F7F4', '#EFECE6', '#EAE7E0', '#12161B', '#181715'];
  const STYLE_CARD_PRESETS = ['#F4F6F8', '#F2F1EE', '#FFFFFF', '#E8E4DA', '#1C222A', '#252320'];
  const STYLE_ACCENT_PRESETS = ['#23436B', '#C8522B', '#2E5341', '#8C6239', '#12161B', '#7FA5D6'];

  const BUILTIN_VISUAL_STYLES = [
    {
      id: 'vs_cool_white',
      name: '建筑冷白 · 靛蓝（默认）',
      bg_paper: '#FFFFFF',
      bg_card: '#F4F6F8',
      accent_color: '#23436B',
      tone: 'cool',
      border_style: 'solid',
      card_radius: 8,
      show_seq: true,
      show_price: true,
      show_location: true,
      is_builtin: true
    },
    {
      id: 'vs_warm_paper',
      name: '暖纸吊牌',
      bg_paper: '#F8F7F4',
      bg_card: '#F2F1EE',
      accent_color: '#C8522B',
      tone: 'warm',
      border_style: 'solid',
      card_radius: 6,
      show_seq: true,
      show_price: true,
      show_location: true,
      is_builtin: true
    },
    {
      id: 'vs_concrete_gallery',
      name: '静谧水泥画廊',
      bg_paper: '#EFECE6',
      bg_card: '#FFFFFF',
      accent_color: '#2E5341',
      tone: 'warm',
      border_style: 'none',
      card_radius: 0,
      show_seq: true,
      show_price: false,
      show_location: true,
      is_builtin: true
    },
    {
      id: 'vs_film_darkroom',
      name: '胶片暗房',
      bg_paper: '#12161B',
      bg_card: '#1C222A',
      accent_color: '#7FA5D6',
      tone: 'dark',
      border_style: 'dashed',
      card_radius: 8,
      show_seq: true,
      show_price: true,
      show_location: false,
      is_builtin: true
    }
  ];

  const CAMERA_SAMPLES = [
    {
      id: 'sample_trench',
      label: '米白风衣',
      svgKey: 'trench',
      aiGuess: { category_l1: 'outerwear', category_l2: '风衣', color_code: '米杏', seasons: ['春', '秋'], name: '米杏色双排扣风衣' }
    },
    {
      id: 'sample_knit',
      label: '炭黑毛衣',
      svgKey: 'knit',
      aiGuess: { category_l1: 'top', category_l2: '针织衫', color_code: '黑', seasons: ['秋', '冬'], name: '炭黑美利奴针织衫' }
    },
    {
      id: 'sample_shirt',
      label: '赤陶衬衫',
      svgKey: 'shirt',
      aiGuess: { category_l1: 'top', category_l2: '衬衫', color_code: '赤陶', seasons: ['春', '夏', '秋'], name: '赤陶色垂感衬衫' }
    },
    {
      id: 'sample_tote',
      label: '焦糖托特',
      svgKey: 'tote',
      aiGuess: { category_l1: 'bag', category_l2: '托特包', color_code: '棕', seasons: ['春', '夏', '秋', '冬'], name: '焦糖植鞣托特包' }
    }
  ];

  // Architectural Line Art for Blueprint Modules
  function buildModuleIcon(moduleType) {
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

  let svgUidCounter = 0;

  // Upgraded Boutique Editorial Garment SVG Renderers (Fabric Gradients, Collar/Fold Depth + Messy Raw Layer)
  function buildGarmentSvg(svgKey, isRaw) {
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
    const filterShadow = isRaw ? '' : 'style="filter: drop-shadow(0 12px 16px rgba(26,25,23,0.12))"';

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
            <line x1="92" y1="316" x2="208" y2="316" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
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
            <line x1="89" y1="323" x2="137" y2="323" stroke="#D7AE74" stroke-width="1.2" stroke-dasharray="3 2"/>
            <line x1="163" y1="323" x2="211" y2="323" stroke="#D7AE74" stroke-width="1.2" stroke-dasharray="3 2"/>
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
            <path d="M112 140 Q120 220 116 306 M188 140 Q180 220 184 306" stroke="rgba(255,255,255,0.14)" stroke-width="2" fill="none"/>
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
            <line x1="108" y1="164" x2="140" y2="164" stroke="#2F4033" stroke-width="1.2"/>
            <rect x="160" y="154" width="32" height="38" rx="2" fill="#425847" stroke="#2F4033" stroke-width="1.2"/>
            <line x1="160" y1="164" x2="192" y2="164" stroke="#2F4033" stroke-width="1.2"/>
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
            <path d="M132 162 L116 332 M168 162 L184 332" stroke="rgba(255,255,255,0.08)" stroke-width="2" fill="none"/>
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
            <path d="M84 166 Q100 156 116 166 M184 166 Q200 156 216 166" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2" stroke-linecap="round"/>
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
            <path d="M86 150 L96 312" stroke="rgba(255,255,255,0.16)" stroke-width="3" fill="none"/>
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

  function createSeedState() {
    const spaces = [
      { id: 'sp_1', name: '主卧大衣柜', columns: 2 },
      { id: 'sp_2', name: '玄关柜', columns: 2 },
      { id: 'sp_3', name: '次卧收纳', columns: 1 }
    ];
    const zones = [
      { id: 'zn_1', spaceId: 'sp_1', name: '左挂衣区', moduleType: 'tall_hang', colIndex: 0, rowOrder: 0 },
      { id: 'zn_2', spaceId: 'sp_1', name: '右叠放区', moduleType: 'shelf', colIndex: 1, rowOrder: 0 },
      { id: 'zn_3', spaceId: 'sp_1', name: '抽屉 2', moduleType: 'drawer', colIndex: 1, rowOrder: 1 },
      { id: 'zn_5', spaceId: 'sp_2', name: '随手挂钩', moduleType: 'short_hang', colIndex: 0, rowOrder: 0 },
      { id: 'zn_4', spaceId: 'sp_2', name: '鞋架第 2 层', moduleType: 'shoe_rack', colIndex: 1, rowOrder: 0 },
      { id: 'zn_6', spaceId: 'sp_3', name: '换季整理箱 A', moduleType: 'box', colIndex: 0, rowOrder: 0 }
    ];

    const garments = [
      {
        id: 'g_1', seq_no: 1, name: '米杏色双排扣风衣', category_l1: 'outerwear', category_l2: '风衣',
        color_code: '米杏', seasons: ['春', '秋'], purchased_at: '2025-10-12', price: 1680, currency: 'CNY',
        purchase_location: '上海安福路买手店', brand: 'LOW CLASSIC', size: 'S', location_id: 'zn_1',
        status: 'in_closet', notes: '防泼水棉混纺面料，建议送干洗店低温熨烫，肩线偏宽松可内搭厚毛衣。',
        tags: ['#通勤', '#经典款'], svgKey: 'trench', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'ghost_mannequin', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000100000
      },
      {
        id: 'g_2', seq_no: 2, name: '炭黑美利奴羊毛针织衫', category_l1: 'top', category_l2: '针织衫',
        color_code: '黑', seasons: ['秋', '冬'], purchased_at: '2026-01', price: 590, currency: 'CNY',
        purchase_location: 'COS 官方旗舰店', brand: 'COS', size: 'M', location_id: 'zn_2',
        status: 'in_closet', notes: '叠放收纳避免挂变形；冷水手洗平铺晾干。',
        tags: ['#基础打底', '#叠穿'], svgKey: 'knit', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'flat_lay', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000200000
      },
      {
        id: 'g_3', seq_no: 3, name: '复古靛蓝直筒牛仔裤', category_l1: 'bottom', category_l2: '牛仔裤',
        color_code: '靛蓝', seasons: ['春', '秋', '冬'], purchased_at: '2025-08-20', price: 780, currency: 'CNY',
        purchase_location: '杭州天目里', brand: 'OUR LEGACY', size: '28', location_id: 'zn_3',
        status: 'in_closet', notes: '裤长改短了 2cm，配平底乐福鞋刚好盖住鞋面。',
        tags: ['#日常', '#直筒版型'], svgKey: 'jeans', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'flat_lay', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000300000
      },
      {
        id: 'g_4', seq_no: 4, name: '赤陶色真丝垂感衬衫', category_l1: 'top', category_l2: '衬衫',
        color_code: '赤陶', seasons: ['春', '夏', '秋'], purchased_at: '2026-04-06', price: 890, currency: 'CNY',
        purchase_location: '小红书独立设计师店', brand: 'EENK', size: 'S', location_id: 'zn_1',
        status: 'cleaning', notes: '100% 桑蚕丝，送专业干洗护理中。',
        tags: ['#真丝', '#亮色点缀'], svgKey: 'shirt', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'flat_lay', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000400000
      },
      {
        id: 'g_5', seq_no: 5, name: '苔绿四袋工装夹克', category_l1: 'outerwear', category_l2: '夹克',
        color_code: '苔绿', seasons: ['春', '秋'], purchased_at: '2024-11', price: 1120, currency: 'CNY',
        purchase_location: '东京代购', brand: 'nanamica', size: 'M', location_id: 'zn_1',
        status: 'in_closet', notes: '口袋容量大，周末短途出门不用背包。',
        tags: ['#机能', '#Cityboy'], svgKey: 'jacket', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'ghost_mannequin', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000500000
      },
      {
        id: 'g_6', seq_no: 6, name: '奶油白厚底乐福鞋', category_l1: 'shoes', category_l2: '乐福鞋',
        color_code: '米杏', seasons: ['春', '夏', '秋'], purchased_at: '2026-05-18', price: 1290, currency: 'CNY',
        purchase_location: '静安嘉里中心门店', brand: 'Hereu', size: '38', location_id: 'zn_4',
        status: 'in_closet', notes: '头层小牛皮，前两次穿略磨脚后跟，已贴防磨贴。',
        tags: ['#好走', '#通勤鞋'], svgKey: 'loafers', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'true_cutout', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000600000
      },
      {
        id: 'g_7', seq_no: 7, name: '焦糖植鞣皮托特包', category_l1: 'bag', category_l2: '托特包',
        color_code: '棕', seasons: ['春', '夏', '秋', '冬'], purchased_at: '2025-12-03', price: 2150, currency: 'CNY',
        purchase_location: '官方海外直邮', brand: 'Aesther Ekme', size: '均码', location_id: 'zn_5',
        status: 'in_closet', notes: '可装下 14 寸笔记本电脑，定期涂护理油防划痕。',
        tags: ['#大容量', '#通勤包'], svgKey: 'tote', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'true_cutout', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000700000
      },
      {
        id: 'g_8', seq_no: 8, name: '极简吊带连衣裙', category_l1: 'dress', category_l2: '连衣裙',
        color_code: '黑', seasons: ['夏', '秋'], purchased_at: '2024-06', price: 640, currency: 'CNY',
        purchase_location: '淘宝独立工作室', brand: 'SIMPLE PROJECT', size: 'S', location_id: 'zn_6',
        status: 'archived', notes: '已归档至换季箱，明年夏天再取出。',
        tags: ['#极简'], svgKey: 'dress', photoOriginal: null, hasOriginal: true,
        ai_status: 'succeeded', ai_style: 'ghost_mannequin', cover_mode: 'ai_studio',
        ai_prefilled_fields: [], created_at: 1765000800000
      }
    ];

    return {
      activeStyleId: 'vs_cool_white',
      visualStyles: JSON.parse(JSON.stringify(BUILTIN_VISUAL_STYLES)),
      nextSeq: 9,
      spaces,
      zones,
      garments
    };
  }

  let state = loadState();
  let ui = {
    tab: 'closet',
    closetViewMode: 'doors', // 'doors' | 'categories' | 'gallery' | 'blueprint'
    doorsAnimating: false,
    gridCols: 2,
    category: 'all',
    search: '',
    searchOpen: false,
    filter: { sort: 'newest', spaceId: '', locationId: '', season: '', color: '', status: 'active_only', imgType: 'all' },
    // Blueprint DIY state
    bpSpaceId: state.spaces[0]?.id || '',
    bpEditMode: false,
    locateTarget: null, // { garmentId, zoneId }
    newClosetTpl: 'double_door',
    addModColIndex: 0,
    addModType: 'shelf',
    // Visual Style DIY Studio draft
    styleDraft: null,
    // Capture state
    captureQueue: [],
    captureIndex: 0,
    captureAiEnabled: true,
    captureAiStyle: 'flat_lay',
    selectedSampleId: CAMERA_SAMPLES[0].id,
    flashOn: false,
    // Detail & Edit state
    detailId: null,
    detailViewMode: 'ai',
    comparePercent: 52,
    editingId: null,
    editingDraft: null,
    quickLocGarmentId: null
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.garments) && Array.isArray(parsed.visualStyles)) {
          return parsed;
        }
      }
    } catch (e) {
      // ignore
    }
    return createSeedState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore quota error
    }
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSeq(seq) {
    return `NO. ${String(seq).padStart(4, '0')}`;
  }

  function formatPrice(price, currency) {
    if (price == null || price === '') return '—';
    const sym = CURRENCY_SYMBOLS[currency || 'CNY'] || '¥';
    const num = Number(price);
    if (Number.isNaN(num)) return '—';
    return `${sym}${Number.isInteger(num) ? num : num.toFixed(2)}`;
  }

  function getCategoryLabel(key) {
    const found = CATEGORIES.find((c) => c.key === key);
    return found ? found.label : '未分类';
  }

  function getLocationLabel(zoneId) {
    if (!zoneId) return '未分配位置';
    const zone = state.zones.find((z) => z.id === zoneId);
    if (!zone) return '未分配位置';
    const space = state.spaces.find((s) => s.id === zone.spaceId);
    return space ? `${space.name} · ${zone.name}` : zone.name;
  }

  function getDisplayName(g) {
    if (g.name && g.name.trim()) return g.name.trim();
    const colorPart = g.color_code || '';
    const catPart = g.category_l2 || getCategoryLabel(g.category_l1);
    return `${colorPart}${catPart}` || formatSeq(g.seq_no);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  // Reusable In-App Editorial Dialog (Eliminates all native confirm/prompt dialogs)
  function openAppDialog(opts) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('modal-dialog');
      const kickerEl = document.getElementById('dialog-kicker');
      const titleEl = document.getElementById('dialog-title');
      const msgEl = document.getElementById('dialog-message');
      const inputsWrap = document.getElementById('dialog-inputs');
      const label1 = document.getElementById('dialog-label-1');
      const input1 = document.getElementById('dialog-input-1');
      const group2 = document.getElementById('dialog-group-2');
      const label2 = document.getElementById('dialog-label-2');
      const input2 = document.getElementById('dialog-input-2');
      const cancelBtn = document.getElementById('btn-dialog-cancel');
      const confirmBtn = document.getElementById('btn-dialog-confirm');

      kickerEl.textContent = opts.kicker || (opts.mode === 'confirm' ? 'CONFIRMATION' : 'INPUT ARCHIVE');
      titleEl.textContent = opts.title || '确认操作';
      confirmBtn.textContent = opts.confirmText || '确认';
      confirmBtn.classList.toggle('danger-fill', !!opts.danger);

      if (opts.message) {
        msgEl.textContent = opts.message;
        msgEl.classList.remove('hidden');
      } else {
        msgEl.classList.add('hidden');
      }

      if (opts.mode === 'prompt' || opts.mode === 'dual') {
        inputsWrap.classList.remove('hidden');
        label1.textContent = opts.label1 || '名称';
        input1.value = opts.defaultValue1 || '';
        input1.placeholder = opts.placeholder1 || '';
        if (opts.mode === 'dual') {
          group2.classList.remove('hidden');
          label2.textContent = opts.label2 || '二级名称';
          input2.value = opts.defaultValue2 || '';
          input2.placeholder = opts.placeholder2 || '';
        } else {
          group2.classList.add('hidden');
        }
      } else {
        inputsWrap.classList.add('hidden');
      }

      overlay.classList.remove('hidden');
      if (opts.mode === 'prompt' || opts.mode === 'dual') {
        setTimeout(() => { input1.focus(); input1.select(); }, 40);
      }

      const cleanup = () => {
        overlay.classList.add('hidden');
        cancelBtn.removeEventListener('click', onCancel);
        confirmBtn.removeEventListener('click', onConfirm);
        overlay.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
      };

      const onCancel = () => { cleanup(); resolve(null); };
      const onConfirm = () => {
        if (opts.mode === 'confirm') {
          cleanup();
          resolve(true);
        } else if (opts.mode === 'prompt') {
          const val = input1.value.trim();
          if (!val) { showToast('请输入内容'); input1.focus(); return; }
          cleanup();
          resolve(val);
        } else {
          const v1 = input1.value.trim();
          const v2 = input2.value.trim();
          if (!v1) { showToast('请填写一级空间名称'); input1.focus(); return; }
          if (!v2) { showToast('请填写二级分区名称'); input2.focus(); return; }
          cleanup();
          resolve([v1, v2]);
        }
      };
      const onBackdrop = (e) => { if (e.target === overlay) onCancel(); };
      const onKey = (e) => {
        if (e.key === 'Escape') onCancel();
        if (e.key === 'Enter') { e.preventDefault(); onConfirm(); }
      };

      cancelBtn.addEventListener('click', onCancel);
      confirmBtn.addEventListener('click', onConfirm);
      overlay.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);
    });
  }

  function appConfirm(title, message, confirmText, danger) {
    return openAppDialog({ mode: 'confirm', title, message, confirmText: confirmText || '确认', danger: !!danger });
  }

  function appPrompt(title, label1, defaultValue1, placeholder1) {
    return openAppDialog({ mode: 'prompt', title, label1, defaultValue1, placeholder1, confirmText: '保存' });
  }

  function appDualPrompt(title, label1, placeholder1, label2, placeholder2) {
    return openAppDialog({ mode: 'dual', title, label1, placeholder1, label2, placeholder2, confirmText: '创建' });
  }

  // Color & Visual Style Engine
  function hexToRgb(hex) {
    const clean = (hex || '#F8F7F4').replace('#', '');
    if (clean.length !== 6) return { r: 248, g: 247, b: 244 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function isDarkHex(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.48;
  }

  function applyVisualStyle(styleObj) {
    const style = styleObj || state.visualStyles.find((s) => s.id === state.activeStyleId) || BUILTIN_VISUAL_STYLES[0];
    const root = document.documentElement;
    const shell = document.getElementById('app-shell');
    const dark = isDarkHex(style.bg_paper);
    const { r: ar, g: ag, b: ab } = hexToRgb(style.accent_color);
    const { r: pr, g: pg, b: pb } = hexToRgb(style.bg_paper);
    const isCool = !dark && (style.tone === 'cool' || (pr >= 248 && pg >= 248 && pb >= 248));

    root.style.setProperty('--bg-paper', style.bg_paper);
    root.style.setProperty('--bg-card', style.bg_card);
    root.style.setProperty('--bg-elevated', dark ? '#1B2129' : '#FFFFFF');
    root.style.setProperty('--ink', dark ? '#F2F5F8' : isCool ? '#12161B' : '#1A1917');
    root.style.setProperty('--muted', dark ? '#98A2B0' : isCool ? '#6E7781' : '#7F7B73');
    root.style.setProperty('--hairline', dark ? '#2B333E' : isCool ? '#E5E9EE' : '#E5E1D8');
    root.style.setProperty('--door-back', dark ? '#222933' : isCool ? '#E9EEF3' : '#E6E1D7');
    root.style.setProperty('--accent', style.accent_color);
    root.style.setProperty('--accent-rgb', `${ar}, ${ag}, ${ab}`);
    root.style.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, ${dark ? 0.18 : 0.10})`);
    root.style.setProperty('--bar-bg', `rgba(${pr}, ${pg}, ${pb}, 0.92)`);
    root.style.setProperty('--paper-veil', dark ? `rgba(${pr}, ${pg}, ${pb}, 0.66)` : `rgba(${pr}, ${pg}, ${pb}, 0.56)`);
    root.style.setProperty('--frosted-card', dark ? 'rgba(28, 34, 42, 0.86)' : 'rgba(255, 255, 255, 0.86)');
    root.style.setProperty('--specular', dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.82)');
    root.style.setProperty('--card-radius', `${style.card_radius}px`);
    root.style.setProperty('--card-border-width', style.border_style === 'none' ? '0px' : '1px');
    root.style.setProperty('--card-border-style', style.border_style === 'dashed' ? 'dashed' : 'solid');

    shell.classList.toggle('is-dark-theme', dark);
    shell.classList.toggle('hide-card-seq', !style.show_seq);
    shell.classList.toggle('hide-card-price', !style.show_price);
    shell.classList.toggle('hide-card-loc', !style.show_location);
  }

  function getZoneIdsForSpace(spaceId) {
    return new Set(state.zones.filter((z) => z.spaceId === spaceId).map((z) => z.id));
  }

  function getActiveGarmentsInSpace(spaceId) {
    const zoneIds = getZoneIdsForSpace(spaceId);
    return state.garments.filter((g) => g.status !== 'archived' && zoneIds.has(g.location_id));
  }

  // Rendering: Closet View State Machine ('doors' | 'categories' | 'gallery' | 'blueprint')
  function renderClosetViewMode(animateCatCards) {
    const mode = ui.closetViewMode;
    const doorStage = document.getElementById('wardrobe-door-stage');
    const isDoors = mode === 'doors';
    const isCats = mode === 'categories';
    const isGallery = mode === 'gallery';
    const isBp = mode === 'blueprint';

    if (!ui.doorsAnimating) {
      doorStage.classList.toggle('hidden', !isDoors);
      doorStage.classList.remove('opening');
    }

    document.getElementById('closet-categories-view').classList.toggle('hidden', !isCats);
    document.getElementById('closet-gallery-wrap').classList.toggle('hidden', !isGallery);
    document.getElementById('closet-blueprint-view').classList.toggle('hidden', !isBp);
    document.getElementById('category-strip').classList.toggle('hidden', !isGallery);
    document.getElementById('btn-toggle-blueprint').classList.toggle('active', isBp);
    document.getElementById('btn-toggle-grid').classList.toggle('hidden', !isGallery);

    // Top bar contextual navigation
    document.getElementById('btn-close-wardrobe-doors').classList.toggle('hidden', !isCats);
    document.getElementById('btn-back-categories').classList.toggle('hidden', !(isGallery || isBp));

    const currentSpace = state.spaces.find((s) => s.id === ui.bpSpaceId) || state.spaces[0];
    const spaceActiveCount = currentSpace ? getActiveGarmentsInSpace(currentSpace.id).length : 0;
    const headerTitle = document.getElementById('closet-header-title');
    if (isBp) {
      headerTitle.textContent = '衣柜格局';
      document.getElementById('closet-total-badge').textContent = `${state.spaces.length} CLOSETS`;
    } else if (isGallery) {
      headerTitle.textContent = ui.category === 'all' ? '全部单品' : getCategoryLabel(ui.category);
      const filteredCount = getFilteredGarments().length;
      document.getElementById('closet-total-badge').textContent = `${String(filteredCount).padStart(2, '0')} ITEMS`;
    } else {
      headerTitle.innerHTML = '<span class="armoir-wordmark bar-size" role="img" aria-label="Armoir"></span>';
      const spLabel = currentSpace ? `${currentSpace.name} · ` : '';
      document.getElementById('closet-total-badge').textContent = `${spLabel}${String(spaceActiveCount).padStart(2, '0')} ITEMS`;
    }

    if (!isBp) {
      ui.locateTarget = null;
    }

    if (isDoors) {
      renderWardrobeDoors();
    } else if (isCats) {
      document.getElementById('active-filters').classList.add('hidden');
      renderCategoryHub(!!animateCatCards);
    } else if (isBp) {
      document.getElementById('active-filters').classList.add('hidden');
      renderBlueprintView();
    } else {
      renderCategoryTabs();
      renderActiveFilterChips();
      renderGalleryScopeBar();
      renderClosetGrid();
    }
  }

  // Stage 1: Closed Wardrobe Doors & Opening Transition
  function renderWardrobeDoors() {
    if (!state.spaces.some((s) => s.id === ui.bpSpaceId)) {
      ui.bpSpaceId = state.spaces[0]?.id || '';
    }
    const space = state.spaces.find((s) => s.id === ui.bpSpaceId);
    const activeTotal = state.garments.filter((g) => g.status !== 'archived').length;
    document.getElementById('door-wardrobe-meta').textContent = `${String(activeTotal).padStart(2, '0')} ITEMS`;

    renderBlurredInteriorInto('door-interior-backdrop', space);
  }

  function openWardrobeDoors() {
    if (ui.doorsAnimating) return;
    ui.doorsAnimating = true;

    // Pre-mount Category Cards view underneath so the blurred interior & cards appear immediately as doors swing open
    ui.closetViewMode = 'categories';
    document.getElementById('closet-categories-view').classList.remove('hidden');
    document.getElementById('closet-gallery-wrap').classList.add('hidden');
    document.getElementById('closet-blueprint-view').classList.add('hidden');
    document.getElementById('category-strip').classList.add('hidden');
    document.getElementById('btn-close-wardrobe-doors').classList.remove('hidden');
    document.getElementById('btn-back-categories').classList.add('hidden');
    document.getElementById('btn-toggle-grid').classList.add('hidden');
    renderCategoryHub(true);

    const doorStage = document.getElementById('wardrobe-door-stage');
    doorStage.classList.add('opening');

    setTimeout(() => {
      ui.doorsAnimating = false;
      doorStage.classList.add('hidden');
      doorStage.classList.remove('opening');
      renderClosetViewMode(false);
    }, 760);
  }

  function closeWardrobeDoors() {
    if (ui.doorsAnimating) return;
    ui.doorsAnimating = true;
    ui.searchOpen = false;
    document.getElementById('search-bar-wrap').classList.add('hidden');

    renderWardrobeDoors();
    const doorStage = document.getElementById('wardrobe-door-stage');
    // Start in fully opened state, force layout reflow, then smoothly swing shut
    doorStage.classList.add('opening');
    doorStage.classList.remove('hidden');
    void doorStage.offsetWidth;
    doorStage.classList.remove('opening');

    setTimeout(() => {
      ui.doorsAnimating = false;
      ui.closetViewMode = 'doors';
      renderClosetViewMode(false);
    }, 760);
  }

  // Stage 2: Blurred Interior Backdrop + Foreground Category Cards
  function renderBlurredInteriorInto(targetId, space) {
    const el = document.getElementById(targetId);
    if (!el || !space) return;
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    el.innerHTML = `<div class="bp-cabinet-frame" style="grid-template-columns:repeat(${cols}, 1fr);height:100%;">${buildClosetInteriorHtml(space, false)}</div>`;
  }

  function renderCategoryHub(animateIn) {
    if (!state.spaces.some((s) => s.id === ui.bpSpaceId)) {
      ui.bpSpaceId = state.spaces[0]?.id || '';
    }
    const space = state.spaces.find((s) => s.id === ui.bpSpaceId);

    renderBlurredInteriorInto('cat-hub-blurred-bg', space);

    document.getElementById('cat-hub-space-pills').innerHTML = state.spaces
      .map(
        (sp) =>
          `<button type="button" class="bp-space-pill ${sp.id === ui.bpSpaceId ? 'active' : ''}" data-hub-space="${sp.id}">${escapeHtml(sp.name)}</button>`
      )
      .join('');

    // Space-linked Category Hub: only show categories present in the selected closet
    const spaceZoneIds = space ? getZoneIdsForSpace(space.id) : new Set();
    const spaceActiveGarments = space ? getActiveGarmentsInSpace(space.id) : [];
    const spaceArchivedCount = state.garments.filter((g) => g.status === 'archived' && spaceZoneIds.has(g.location_id)).length;

    const kickerEl = document.getElementById('cat-hub-scope-kicker');
    if (kickerEl) {
      kickerEl.textContent = `${space ? space.name : '当前衣柜'} · ${String(spaceActiveGarments.length).padStart(2, '0')} ITEMS`;
    }
    if (ui.closetViewMode === 'categories') {
      const spLabel = space ? `${space.name} · ` : '';
      document.getElementById('closet-total-badge').textContent = `${spLabel}${String(spaceActiveGarments.length).padStart(2, '0')} ITEMS`;
    }

    const visibleCategories = CATEGORIES.filter((c) => {
      if (c.key === 'all') return false;
      return spaceActiveGarments.some((g) => g.category_l1 === c.key);
    });

    const grid = document.getElementById('category-cards-grid');
    let cardsHtml = visibleCategories
      .map((cat, idx) => {
        const items = spaceActiveGarments.filter((g) => g.category_l1 === cat.key);
        const thumbs = items.slice(0, 2);
        const thumbsHtml = thumbs.map((g) => `<div class="cat-thumb-box">${renderGarmentVisual(g, false)}</div>`).join('');

        const animStyle = animateIn ? `style="animation-delay:${Math.min(idx * 50, 340)}ms"` : '';
        const idxLabel = String(idx + 1).padStart(2, '0');
        return `
          <button type="button" class="cat-hub-card ${animateIn ? 'animate-in' : ''}" ${animStyle} data-enter-category="${cat.key}">
            <div class="cat-card-head">
              <span class="cat-card-en mono">${idxLabel} · ${escapeHtml(cat.en || '')}</span>
              <span class="cat-card-title serif">${escapeHtml(cat.label)}</span>
              <span class="cat-card-count mono">${items.length} 件</span>
            </div>
            <div class="cat-card-thumbs">${thumbsHtml}</div>
            <span class="cat-card-arrow">↗</span>
          </button>`;
      })
      .join('');

    // If this closet has only archived items and no active items, add a clean archived entry card
    let extraCount = 0;
    if (visibleCategories.length === 0 && spaceArchivedCount > 0) {
      extraCount++;
      cardsHtml += `
        <button type="button" class="cat-hub-card ${animateIn ? 'animate-in' : ''}" data-enter-space-archived="true">
          <div class="cat-card-head">
            <span class="cat-card-en mono">ARCHIVE · 换季收纳</span>
            <span class="cat-card-title serif">已归档单品</span>
            <span class="cat-card-count mono">${spaceArchivedCount} 件</span>
          </div>
          <div class="cat-card-thumbs"><span class="cat-thumb-empty mono">ARCHIVED</span></div>
          <span class="cat-card-arrow">↗</span>
        </button>`;
    }

    // Keep 2-column grid balanced (or provide Quick Capture when closet is empty / odd count)
    const totalShown = visibleCategories.length + extraCount;
    if (totalShown === 0 || totalShown % 2 === 1) {
      const addAnim = animateIn ? `style="animation-delay:${Math.min(totalShown * 50, 360)}ms"` : '';
      cardsHtml += `
        <button type="button" class="cat-hub-card quick-add-card ${animateIn ? 'animate-in' : ''}" ${addAnim} data-hub-quick-capture="true">
          <span class="quick-add-plus">+</span>
          <span class="cat-card-title serif" style="font-size:16px;">录入新单品</span>
          <span class="cat-card-en mono">放入${escapeHtml(space ? space.name : '衣柜')}</span>
        </button>`;
    }

    grid.innerHTML = cardsHtml;
  }

  function renderGalleryScopeBar() {
    const bar = document.getElementById('gallery-scope-bar');
    if (!bar) return;
    const f = ui.filter;
    if (f.locationId) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const activeSpace = state.spaces.find((s) => s.id === (f.spaceId || ui.bpSpaceId));
    if (f.spaceId && activeSpace) {
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <span class="gallery-scope-label"><i class="gallery-scope-dot"></i>当前衣柜 · ${escapeHtml(activeSpace.name)}</span>
        <button type="button" class="scope-toggle-btn" data-toggle-scope="all">查看全部衣柜</button>
      `;
    } else if (activeSpace) {
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <span class="gallery-scope-label"><i class="gallery-scope-dot"></i>范围 · 全部衣柜空间</span>
        <button type="button" class="scope-toggle-btn" data-toggle-scope="current">仅看「${escapeHtml(activeSpace.name)}」</button>
      `;
    } else {
      bar.classList.add('hidden');
      bar.innerHTML = '';
    }
  }

  function getFilteredGarments() {
    const q = ui.search.trim().toLowerCase();
    const f = ui.filter;
    const spaceZoneIds = f.spaceId && !f.locationId ? getZoneIdsForSpace(f.spaceId) : null;

    const list = state.garments.filter((g) => {
      if (f.status === 'active_only' && g.status === 'archived') return false;
      if (f.status !== 'active_only' && f.status !== 'all' && g.status !== f.status) return false;
      if (ui.category !== 'all' && g.category_l1 !== ui.category) return false;
      if (f.locationId && g.location_id !== f.locationId) return false;
      if (spaceZoneIds && !spaceZoneIds.has(g.location_id)) return false;
      if (f.season && (!Array.isArray(g.seasons) || !g.seasons.includes(f.season))) return false;
      if (f.color && g.color_code !== f.color) return false;
      if (f.imgType === 'ai_only' && g.ai_status !== 'succeeded') return false;
      if (f.imgType === 'raw_only' && g.cover_mode !== 'original') return false;

      if (q) {
        const hay = [
          getDisplayName(g), g.brand || '', g.purchase_location || '',
          getLocationLabel(g.location_id), g.notes || '', (g.tags || []).join(' '), formatSeq(g.seq_no)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (f.sort === 'price_desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (f.sort === 'price_asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (f.sort === 'purchase_desc') return String(b.purchased_at || '').localeCompare(String(a.purchased_at || ''));
      return b.created_at - a.created_at;
    });

    return list;
  }

  function renderCategoryTabs() {
    const strip = document.getElementById('category-strip');
    strip.innerHTML = CATEGORIES.map(
      (cat) =>
        `<button type="button" class="cat-tab ${ui.category === cat.key ? 'active' : ''}" data-cat="${cat.key}">${escapeHtml(cat.label)}</button>`
    ).join('');
  }

  function renderActiveFilterChips() {
    const wrap = document.getElementById('active-filters');
    const chips = [];
    const f = ui.filter;
    if (f.locationId) chips.push({ key: 'locationId', label: `位置: ${getLocationLabel(f.locationId)}` });
    if (f.season) chips.push({ key: 'season', label: `季节: ${f.season}` });
    if (f.color) chips.push({ key: 'color', label: `颜色: ${f.color}` });
    if (f.status !== 'active_only') {
      const sLabel = f.status === 'all' ? '含已归档' : STATUS_LIST.find((s) => s.key === f.status)?.label;
      chips.push({ key: 'status', label: `状态: ${sLabel}` });
    }
    if (f.imgType !== 'all') {
      chips.push({ key: 'imgType', label: f.imgType === 'ai_only' ? '仅 AI 棚拍图' : '仅实拍原图' });
    }
    if (f.sort !== 'newest') {
      const sortMap = { price_desc: '价格从高到低', price_asc: '价格从低到高', purchase_desc: '购买时间最新' };
      chips.push({ key: 'sort', label: `排序: ${sortMap[f.sort]}` });
    }

    document.getElementById('filter-active-dot').classList.toggle('hidden', chips.length === 0);

    if (chips.length === 0) {
      wrap.classList.add('hidden');
      wrap.innerHTML = '';
      return;
    }

    wrap.classList.remove('hidden');
    wrap.innerHTML = chips
      .map((c) => `<button type="button" class="active-chip" data-clear-filter="${c.key}">${escapeHtml(c.label)} <span>×</span></button>`)
      .join('');
  }

  function renderGarmentVisual(g, forceRaw) {
    const useAi = !forceRaw && g.ai_status === 'succeeded' && g.cover_mode === 'ai_studio';
    if (g.photoOriginal) {
      return `<img class="garment-photo ${useAi ? 'studio-enhanced' : ''}" src="${g.photoOriginal}" alt="${escapeHtml(getDisplayName(g))}" />`;
    }
    return buildGarmentSvg(g.svgKey || 'trench', !useAi);
  }

  function renderClosetGrid() {
    const grid = document.getElementById('garment-grid');
    const empty = document.getElementById('closet-empty');
    const list = getFilteredGarments();

    grid.className = `garment-grid cols-${ui.gridCols}`;
    document.getElementById('grid-mode-label').textContent = ui.gridCols === 2 ? '2C' : '3C';

    if (ui.closetViewMode === 'gallery') {
      document.getElementById('closet-total-badge').textContent = `${String(list.length).padStart(2, '0')} ITEMS`;
    }

    if (list.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = list
      .map((g) => {
        const isGenerating = g.ai_status === 'generating';
        const statusFlag =
          g.status !== 'in_closet'
            ? `<span class="card-status-flag">${escapeHtml(STATUS_LIST.find((s) => s.key === g.status)?.label || '')}</span>`
            : '';
        const aiBadge =
          g.ai_status === 'succeeded' && g.cover_mode === 'ai_studio'
            ? `<span class="card-badge-ai mono">STUDIO</span>`
            : '';
        const developingHtml = isGenerating
          ? `<div class="developing-overlay"><span class="developing-text mono">棚拍显影中...</span></div>`
          : '';

        return `
          <button type="button" class="garment-card" data-open-detail="${g.id}">
            <div class="card-canvas">
              ${renderGarmentVisual(g, false)}
              <span class="card-seq-tag mono">${formatSeq(g.seq_no)}</span>
              ${aiBadge}
              ${statusFlag}
              ${developingHtml}
            </div>
            <div class="card-meta">
              <div class="card-name">${escapeHtml(getDisplayName(g))}</div>
              <div class="card-sub">
                <span class="card-loc">${escapeHtml(getLocationLabel(g.location_id))}</span>
                <span class="mono card-price-val">${escapeHtml(formatPrice(g.price, g.currency))}</span>
              </div>
            </div>
          </button>`;
      })
      .join('');
  }

  // Reusable Architectural Closet Interior Builder (used for Blueprint DIY + Blurred Category Hub Backdrop)
  function buildClosetInteriorHtml(space, isEditMode, locateTarget) {
    if (!space) return '';
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    const spaceZones = state.zones.filter((z) => z.spaceId === space.id);
    const hasLocateInThisSpace = !!(locateTarget && spaceZones.some((z) => z.id === locateTarget.zoneId));
    const locatedGarment = hasLocateInThisSpace
      ? state.garments.find((g) => g.id === locateTarget.garmentId)
      : null;
    let colsHtml = '';

    for (let c = 0; c < cols; c++) {
      const colZones = spaceZones
        .filter((z) => (z.colIndex || 0) === c)
        .sort((a, b) => (a.rowOrder || 0) - (b.rowOrder || 0));

      const modsHtml = colZones
        .map((z, idx) => {
          const modMeta = MODULE_TYPES.find((m) => m.key === z.moduleType) || MODULE_TYPES[2];
          const itemsInZone = state.garments.filter((g) => g.location_id === z.id && g.status !== 'archived');
          const isTarget = hasLocateInThisSpace && locateTarget.zoneId === z.id;
          const isDimmed = hasLocateInThisSpace && !isTarget;
          const dotsHtml = itemsInZone
            .slice(0, 8)
            .map((g) => {
              const clr = COLORS.find((item) => item.code === g.color_code);
              const bg = clr ? clr.hex : '#9B9890';
              return `<span class="bp-item-dot" style="background:${bg}"></span>`;
            })
            .join('');

          const locatedChip = isTarget && locatedGarment
            ? `<div class="bp-located-chip">
                 <span class="bp-located-dot"></span>
                 <span class="bp-located-chip-name">在这里 · ${escapeHtml(getDisplayName(locatedGarment))}</span>
               </div>`
            : '';

          const editBar = isEditMode
            ? `<div class="bp-mod-edit-bar">
                ${idx > 0 ? `<button type="button" class="bp-mod-act" data-mod-up="${z.id}">↑</button>` : ''}
                ${idx < colZones.length - 1 ? `<button type="button" class="bp-mod-act" data-mod-down="${z.id}">↓</button>` : ''}
                <button type="button" class="bp-mod-act" data-mod-rename="${z.id}">✎</button>
                <button type="button" class="bp-mod-act danger" data-mod-del="${z.id}">×</button>
              </div>`
            : '';

          return `
            <div class="bp-module ${modMeta.sizeClass} ${isTarget ? 'located-target' : ''} ${isDimmed ? 'located-dim' : ''}" data-bp-zone="${z.id}" role="button" tabindex="0">
              <div class="bp-mod-top">
                <span class="bp-mod-name">${escapeHtml(z.name)}</span>
                <span class="bp-mod-count mono">${itemsInZone.length}</span>
              </div>
              <div class="bp-mod-art">${buildModuleIcon(z.moduleType)}</div>
              <div class="bp-mod-dots">${dotsHtml}</div>
              ${locatedChip}
              ${editBar}
            </div>`;
        })
        .join('');

      const addBtnHtml = isEditMode
        ? `<button type="button" class="bp-add-mod-btn" data-add-mod-col="${c}">+ 添加模块</button>`
        : '';

      colsHtml += `<div class="bp-col">${modsHtml}${addBtnHtml}</div>`;
    }
    return colsHtml;
  }

  // Rendering: Physical Closet Blueprint DIY
  function renderBlueprintView() {
    if (!state.spaces.some((s) => s.id === ui.bpSpaceId)) {
      ui.bpSpaceId = state.spaces[0]?.id || '';
    }
    const space = state.spaces.find((s) => s.id === ui.bpSpaceId);

    document.getElementById('bp-space-pills').innerHTML = state.spaces
      .map(
        (sp) =>
          `<button type="button" class="bp-space-pill ${sp.id === ui.bpSpaceId ? 'active' : ''}" data-bp-space="${sp.id}">${escapeHtml(sp.name)}</button>`
      )
      .join('');

    const editBtn = document.getElementById('btn-bp-edit-toggle');
    editBtn.textContent = ui.bpEditMode ? '完成格局' : '编辑格局';
    editBtn.classList.toggle('editing', ui.bpEditMode);
    document.getElementById('bp-edit-toolbar').classList.toggle('hidden', !ui.bpEditMode);

    // Render Locate Spotlight Banner if active
    const banner = document.getElementById('bp-locate-banner');
    const activeLocate =
      !ui.bpEditMode &&
      ui.locateTarget &&
      state.zones.some((z) => z.id === ui.locateTarget.zoneId && z.spaceId === ui.bpSpaceId)
        ? ui.locateTarget
        : null;

    if (activeLocate) {
      const targetGarment = state.garments.find((g) => g.id === activeLocate.garmentId);
      if (targetGarment) {
        banner.classList.remove('hidden');
        banner.innerHTML = `
          <div class="bp-locate-info">
            <div class="bp-locate-thumb">${renderGarmentVisual(targetGarment, false)}</div>
            <div class="bp-locate-text">
              <div class="bp-locate-title">${escapeHtml(getDisplayName(targetGarment))}</div>
              <div class="bp-locate-sub">位于：${escapeHtml(getLocationLabel(activeLocate.zoneId))}</div>
            </div>
          </div>
          <div class="bp-locate-ops">
            <button type="button" class="bp-mini-btn" id="btn-locate-back-detail">返回吊牌</button>
            <button type="button" class="text-btn" id="btn-clear-locate" aria-label="关闭定位">×</button>
          </div>
        `;
        document.getElementById('btn-locate-back-detail').addEventListener('click', () => {
          openDetailModal(targetGarment.id);
        });
        document.getElementById('btn-clear-locate').addEventListener('click', () => {
          ui.locateTarget = null;
          renderBlueprintView();
        });
      } else {
        banner.classList.add('hidden');
      }
    } else {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }

    document.getElementById('bp-mode-hint').textContent = ui.bpEditMode
      ? '编辑中：可调整列数、增删模块或调整分区顺序。修改后将自动同步为品类页的模糊背景。'
      : activeLocate
        ? '已为你高亮标记该单品所在衣柜区域，点击该区域可查看同区全部单品。'
        : '点击任意衣柜分区，即可查看并筛选存放其中的衣物。';

    if (!space) return;
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    document.querySelectorAll('#bp-col-pills .bp-col-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.cols) === cols);
    });

    const frame = document.getElementById('bp-cabinet-grid');
    frame.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    frame.innerHTML = buildClosetInteriorHtml(space, ui.bpEditMode, activeLocate);

    if (activeLocate) {
      const el = frame.querySelector('.bp-module.located-target');
      if (el) {
        el.classList.add('locate-pulsing');
        clearTimeout(renderBlueprintView._pulseTimer);
        renderBlueprintView._pulseTimer = setTimeout(() => {
          el.classList.remove('locate-pulsing');
        }, 3000);
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      }
    }
  }

  // Rendering: Profile Stats & Visual Style List
  function renderProfileStats() {
    const active = state.garments.filter((g) => g.status !== 'archived');
    const archived = state.garments.filter((g) => g.status === 'archived');
    const totalVal = active.reduce((sum, g) => sum + (Number(g.price) || 0), 0);

    document.getElementById('stat-active-count').textContent = String(active.length);
    document.getElementById('stat-total-value').textContent = `¥${Math.round(totalVal).toLocaleString()}`;
    document.getElementById('stat-archived-count').textContent = String(archived.length);

    const catContainer = document.getElementById('stat-category-bars');
    const catStats = CATEGORIES.filter((c) => c.key !== 'all')
      .map((c) => ({ label: c.label, count: active.filter((g) => g.category_l1 === c.key).length }))
      .filter((item) => item.count > 0);
    const maxCat = Math.max(1, ...catStats.map((c) => c.count));
    catContainer.innerHTML =
      catStats.length === 0
        ? '<span class="muted-xs">暂无在柜单品</span>'
        : catStats
            .map(
              (c) => `
          <div class="stat-bar-row">
            <span>${escapeHtml(c.label)}</span>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${(c.count / maxCat) * 100}%"></div></div>
            <span class="mono" style="text-align:right">${c.count}件</span>
          </div>`
            )
            .join('');

    const locList = document.getElementById('stat-location-list');
    locList.innerHTML = state.zones
      .map((z) => ({
        id: z.id,
        label: getLocationLabel(z.id),
        count: active.filter((g) => g.location_id === z.id).length
      }))
      .map(
        (item) => `
        <button type="button" class="loc-stat-btn" data-jump-loc="${item.id}">
          <span>${escapeHtml(item.label)}</span>
          <span class="mono">${item.count} 件 →</span>
        </button>`
      )
      .join('');

    renderVisualStylesList();
  }

  function renderVisualStylesList() {
    const wrap = document.getElementById('visual-style-list');
    wrap.innerHTML = state.visualStyles
      .map((st) => {
        const isActive = st.id === state.activeStyleId;
        const actions = st.is_builtin
          ? `<span class="mono muted-xs">${isActive ? '使用中' : '精选'}</span>`
          : `<button type="button" class="text-btn" data-edit-style="${st.id}">编辑</button>
             <button type="button" class="text-btn danger-subtle" data-del-style="${st.id}">删除</button>`;

        return `
          <div class="style-card-item ${isActive ? 'active' : ''}">
            <button type="button" class="style-card-main" data-apply-style="${st.id}">
              <div class="style-swatches">
                <span style="background:${escapeHtml(st.bg_paper)}"></span>
                <span style="background:${escapeHtml(st.bg_card)}"></span>
                <span style="background:${escapeHtml(st.accent_color)}"></span>
              </div>
              <div>
                <div style="font-size:12px;font-weight:600;">${escapeHtml(st.name)}</div>
                <div class="mono muted-xs" style="font-size:10px;">R${st.card_radius} · ${st.border_style === 'none' ? '无框' : st.border_style === 'dashed' ? '虚线' : '细线'}</div>
              </div>
            </button>
            <div class="style-card-actions">${actions}</div>
          </div>`;
      })
      .join('');
  }

  // Visual Style DIY Studio Modal
  function openStyleStudio(styleId) {
    if (styleId) {
      const existing = state.visualStyles.find((s) => s.id === styleId);
      ui.styleDraft = existing ? JSON.parse(JSON.stringify(existing)) : null;
    }
    if (!ui.styleDraft || !styleId) {
      const base = state.visualStyles.find((s) => s.id === state.activeStyleId) || BUILTIN_VISUAL_STYLES[0];
      ui.styleDraft = {
        ...JSON.parse(JSON.stringify(base)),
        id: null,
        name: `我的样式 ${state.visualStyles.filter((s) => !s.is_builtin).length + 1}`,
        is_builtin: false
      };
    }

    document.getElementById('style-studio-title').textContent = ui.styleDraft.id ? '编辑视觉样式' : '新建视觉样式';
    document.getElementById('st-name').value = ui.styleDraft.name;
    document.getElementById('st-bg-paper').value = ui.styleDraft.bg_paper;
    document.getElementById('st-bg-card').value = ui.styleDraft.bg_card;
    document.getElementById('st-accent').value = ui.styleDraft.accent_color;
    document.getElementById('st-show-seq').checked = !!ui.styleDraft.show_seq;
    document.getElementById('st-show-price').checked = !!ui.styleDraft.show_price;
    document.getElementById('st-show-loc').checked = !!ui.styleDraft.show_location;

    renderStyleStudioControls();
    renderStyleLivePreview();
    document.getElementById('modal-style-studio').classList.remove('hidden');
  }

  function renderStyleStudioControls() {
    const d = ui.styleDraft;
    document.getElementById('st-paper-presets').innerHTML = STYLE_PAPER_PRESETS.map(
      (hex) => `<button type="button" class="color-dot-btn ${d.bg_paper.toUpperCase() === hex ? 'active' : ''}" data-st-paper="${hex}" style="background:${hex}"></button>`
    ).join('');

    document.getElementById('st-card-presets').innerHTML = STYLE_CARD_PRESETS.map(
      (hex) => `<button type="button" class="color-dot-btn ${d.bg_card.toUpperCase() === hex ? 'active' : ''}" data-st-card="${hex}" style="background:${hex}"></button>`
    ).join('');

    document.getElementById('st-accent-presets').innerHTML = STYLE_ACCENT_PRESETS.map(
      (hex) => `<button type="button" class="color-dot-btn ${d.accent_color.toUpperCase() === hex ? 'active' : ''}" data-st-accent="${hex}" style="background:${hex}"></button>`
    ).join('');

    const borders = [
      { key: 'solid', label: '1px细线' },
      { key: 'none', label: '无边框' },
      { key: 'dashed', label: '胶片虚线' }
    ];
    document.getElementById('st-border-pills').innerHTML = borders
      .map((b) => `<button type="button" class="choice-pill ${d.border_style === b.key ? 'active' : ''}" data-st-border="${b.key}">${b.label}</button>`)
      .join('');

    const radii = [
      { val: 0, label: '0px' },
      { val: 6, label: '6px' },
      { val: 14, label: '14px' }
    ];
    document.getElementById('st-radius-pills').innerHTML = radii
      .map((r) => `<button type="button" class="choice-pill ${Number(d.card_radius) === r.val ? 'active' : ''}" data-st-radius="${r.val}">${r.label}</button>`)
      .join('');
  }

  function renderStyleLivePreview() {
    const d = ui.styleDraft;
    const stage = document.getElementById('style-live-preview');
    const dark = isDarkHex(d.bg_paper);
    const ink = dark ? '#F2EFE9' : '#1A1917';
    const muted = dark ? '#9B968E' : '#8C8982';
    const line = dark ? '#36332F' : '#E5E1D8';
    const borderCss = d.border_style === 'none' ? 'none' : `1px ${d.border_style} ${line}`;

    stage.style.background = d.bg_paper;
    stage.style.borderColor = line;

    const items = [
      { seq: 'NO. 0001', name: '米杏色双排扣风衣', loc: '主卧 · 左挂区', price: '¥1680', svg: 'trench' },
      { seq: 'NO. 0004', name: '赤陶色真丝衬衫', loc: '主卧 · 左挂区', price: '¥890', svg: 'shirt' }
    ];

    stage.innerHTML = items
      .map(
        (it) => `
      <div class="mini-pv-card">
        <div class="mini-pv-box" style="background:${escapeHtml(d.bg_card)};border:${borderCss};border-radius:${d.card_radius}px;">
          ${buildGarmentSvg(it.svg, false)}
          ${d.show_seq ? `<span class="mono" style="position:absolute;top:5px;left:5px;font-size:10px;color:${muted};background:${d.bg_paper};padding:1px 4px;border-radius:3px;">${it.seq}</span>` : ''}
          <span class="mono" style="position:absolute;top:5px;right:5px;font-size:10px;color:${d.accent_color};border:1px solid ${line};background:${d.bg_paper};padding:1px 4px;border-radius:3px;">STUDIO</span>
        </div>
        <div style="padding-top:5px;color:${ink};font-size:11px;font-weight:500;">${it.name}</div>
        ${
          d.show_location || d.show_price
            ? `<div style="display:flex;justify-content:space-between;font-size:10px;color:${muted};margin-top:1px;">
                <span>${d.show_location ? it.loc : ''}</span>
                <span class="mono" style="color:${d.accent_color};">${d.show_price ? it.price : ''}</span>
              </div>`
            : ''
        }
      </div>`
      )
      .join('');
  }

  function saveStyleStudio() {
    const d = ui.styleDraft;
    if (!d) return;
    d.name = document.getElementById('st-name').value.trim() || '自定义样式';
    if (d.id) {
      const idx = state.visualStyles.findIndex((s) => s.id === d.id);
      if (idx >= 0) state.visualStyles[idx] = d;
    } else {
      d.id = `vs_${Date.now()}`;
      state.visualStyles.push(d);
    }
    state.activeStyleId = d.id;
    saveState();
    applyVisualStyle(d);
    document.getElementById('modal-style-studio').classList.add('hidden');
    renderVisualStylesList();
    showToast(`已保存并应用「${d.name}」`);
  }

  // Tab Navigation
  function switchTab(tab) {
    ui.tab = tab;
    document.getElementById('view-closet').classList.toggle('active', tab === 'closet');
    document.getElementById('view-profile').classList.toggle('active', tab === 'profile');
    document.getElementById('nav-closet').classList.toggle('active', tab === 'closet');
    document.getElementById('nav-profile').classList.toggle('active', tab === 'profile');
    if (tab === 'profile') renderProfileStats();
    if (tab === 'closet') renderClosetViewMode();
  }

  // Capture Flow
  function openCaptureModal() {
    ui.captureQueue = [];
    ui.captureIndex = 0;
    renderCameraSamples();
    showCaptureStep('camera');
    document.getElementById('modal-capture').classList.remove('hidden');
  }

  function closeCaptureModal() {
    document.getElementById('modal-capture').classList.add('hidden');
  }

  function showCaptureStep(step) {
    document.getElementById('capture-step-camera').classList.toggle('hidden', step !== 'camera');
    document.getElementById('capture-step-confirm').classList.toggle('hidden', step !== 'confirm');
  }

  function renderCameraSamples() {
    const pills = document.getElementById('sample-shot-pills');
    pills.innerHTML = CAMERA_SAMPLES.map(
      (s) =>
        `<button type="button" class="sample-pill ${ui.selectedSampleId === s.id ? 'active' : ''}" data-sample-id="${s.id}">${escapeHtml(s.label)}</button>`
    ).join('');
    const current = CAMERA_SAMPLES.find((s) => s.id === ui.selectedSampleId) || CAMERA_SAMPLES[0];
    document.getElementById('vf-preview-subject').innerHTML = buildGarmentSvg(current.svgKey, true);
  }

  function renderConfirmStep() {
    const item = ui.captureQueue[ui.captureIndex];
    if (!item) return;
    document.getElementById('capture-queue-title').textContent = `确认入库 (${ui.captureIndex + 1}/${ui.captureQueue.length})`;
    const box = document.getElementById('confirm-preview-box');
    box.innerHTML = item.photoDataUrl ? `<img src="${item.photoDataUrl}" alt="预览" />` : buildGarmentSvg(item.svgKey, true);

    document.getElementById('toggle-ai-studio').checked = ui.captureAiEnabled;
    document.getElementById('capture-style-selector').classList.toggle('hidden', !ui.captureAiEnabled);
    document.querySelectorAll('#capture-style-selector .style-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.style === ui.captureAiStyle);
    });
  }

  function handleCameraShutter() {
    const flash = document.getElementById('shutter-flash');
    if (flash) {
      flash.classList.remove('active');
      void flash.offsetWidth;
      flash.classList.add('active');
    }
    const sample = CAMERA_SAMPLES.find((s) => s.id === ui.selectedSampleId) || CAMERA_SAMPLES[0];
    ui.captureQueue = [{ svgKey: sample.svgKey, photoDataUrl: null, aiGuess: sample.aiGuess }];
    ui.captureIndex = 0;
    setTimeout(() => {
      renderConfirmStep();
      showCaptureStep('confirm');
    }, 150);
  }

  function handleAlbumFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      showToast('未检测到有效图片文件');
      return;
    }
    let trimmed = files;
    if (files.length > 9) {
      trimmed = files.slice(0, 9);
      showToast('单次最多导入 9 张，已截取前 9 张');
    }

    Promise.all(
      trimmed.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                svgKey: 'shirt',
                photoDataUrl: reader.result,
                aiGuess: {
                  category_l1: 'top',
                  category_l2: '日常上装',
                  color_code: '米杏',
                  seasons: ['春', '秋'],
                  name: file.name.replace(/\.[^.]+$/, '').slice(0, 20) || '新录入单品'
                }
              });
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then((items) => {
      ui.captureQueue = items.filter(Boolean);
      ui.captureIndex = 0;
      if (ui.captureQueue.length > 0) {
        renderConfirmStep();
        showCaptureStep('confirm');
      }
    });
  }

  function commitCurrentCapture(mode) {
    const item = ui.captureQueue[ui.captureIndex];
    if (!item) return;

    const enableAiStudio = ui.captureAiEnabled;
    const newGarment = {
      id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      seq_no: state.nextSeq++,
      name: '',
      category_l1: 'other',
      category_l2: '',
      color_code: '',
      seasons: [],
      purchased_at: '',
      price: null,
      currency: 'CNY',
      purchase_location: '',
      brand: '',
      size: '',
      location_id: (state.zones.find((z) => z.spaceId === ui.bpSpaceId) || state.zones[0] || {}).id || '',
      status: 'in_closet',
      notes: '',
      tags: [],
      svgKey: item.svgKey,
      photoOriginal: item.photoDataUrl || null,
      hasOriginal: true,
      ai_status: enableAiStudio ? 'generating' : 'unprocessed',
      ai_style: ui.captureAiStyle,
      cover_mode: enableAiStudio ? 'ai_studio' : 'original',
      ai_prefilled_fields: [],
      manual_touched_fields: [],
      created_at: Date.now()
    };

    state.garments.unshift(newGarment);
    saveState();
    scheduleAsyncAiPipeline(newGarment.id, item.aiGuess, enableAiStudio);

    if (ui.captureIndex < ui.captureQueue.length - 1) {
      ui.captureIndex++;
      renderConfirmStep();
      showToast(`已入库 ${formatSeq(newGarment.seq_no)}，请确认下一张`);
      return;
    }

    if (mode === 'next') {
      showCaptureStep('camera');
      showToast(`已保存 ${formatSeq(newGarment.seq_no)}，继续拍摄下一件`);
      renderClosetGrid();
      return;
    }

    closeCaptureModal();
    ui.category = 'all';
    ui.filter.locationId = '';
    ui.filter.spaceId = ui.bpSpaceId || '';
    ui.closetViewMode = 'gallery';
    switchTab('closet');

    if (mode === 'edit') {
      openEditModal(newGarment.id);
    } else {
      showToast(enableAiStudio ? `已入库 ${formatSeq(newGarment.seq_no)}，AI 识别与棚拍处理中...` : `已入库 ${formatSeq(newGarment.seq_no)}`);
    }
  }

  function scheduleAsyncAiPipeline(garmentId, aiGuess, enableAiStudio) {
    setTimeout(() => {
      const target = state.garments.find((g) => g.id === garmentId);
      if (!target || !aiGuess) return;
      const touched = new Set(target.manual_touched_fields || []);
      const prefilled = new Set(target.ai_prefilled_fields || []);

      if (!touched.has('category_l1') && (!target.category_l1 || target.category_l1 === 'other')) {
        target.category_l1 = aiGuess.category_l1;
        prefilled.add('category_l1');
      }
      if (!touched.has('category_l2') && !target.category_l2) {
        target.category_l2 = aiGuess.category_l2;
        prefilled.add('category_l2');
      }
      if (!touched.has('color_code') && !target.color_code) {
        target.color_code = aiGuess.color_code;
        prefilled.add('color_code');
      }
      if (!touched.has('seasons') && (!target.seasons || target.seasons.length === 0)) {
        target.seasons = aiGuess.seasons.slice();
        prefilled.add('seasons');
      }
      if (!touched.has('name') && !target.name) {
        target.name = aiGuess.name;
        prefilled.add('name');
      }
      target.ai_prefilled_fields = Array.from(prefilled);
      saveState();

      if (ui.tab === 'closet' && ui.closetViewMode === 'gallery') renderClosetGrid();
      if (ui.tab === 'closet' && ui.closetViewMode === 'categories') renderCategoryHub(false);
      if (ui.detailId === garmentId) renderDetailModal();
      if (ui.editingId === garmentId && !document.getElementById('modal-edit').classList.contains('hidden')) {
        syncEditFormWithAsyncPrefill(target);
      }
    }, 900);

    if (enableAiStudio) {
      setTimeout(() => {
        const target = state.garments.find((g) => g.id === garmentId);
        if (!target) return;
        target.ai_status = 'succeeded';
        target.cover_mode = 'ai_studio';
        saveState();
        if (ui.tab === 'closet' && ui.closetViewMode === 'gallery') renderClosetGrid();
        if (ui.detailId === garmentId) renderDetailModal();
        showToast(`${formatSeq(target.seq_no)} 电商棚拍图生成完成`);
      }, 2200);
    }
  }

  // Detail Modal & Before/After Slider
  function openDetailModal(garmentId) {
    const g = state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    ui.detailId = garmentId;
    ui.detailViewMode = g.ai_status === 'succeeded' && g.hasOriginal ? 'compare' : g.cover_mode === 'ai_studio' ? 'ai' : 'original';
    ui.comparePercent = 52;
    renderDetailModal();
    document.getElementById('modal-detail').classList.remove('hidden');
  }

  function closeDetailModal() {
    ui.detailId = null;
    document.getElementById('modal-detail').classList.add('hidden');
  }

  function renderDetailImgNode(g, isRaw) {
    if (g.photoOriginal) {
      return `<img class="${isRaw ? 'raw-photo' : 'studio-photo'}" src="${g.photoOriginal}" alt="${escapeHtml(getDisplayName(g))}" />`;
    }
    return buildGarmentSvg(g.svgKey || 'trench', isRaw);
  }

  function renderDetailCanvas() {
    const g = state.garments.find((item) => item.id === ui.detailId);
    if (!g) return;
    const box = document.getElementById('detail-canvas-box');
    const canCompare = g.ai_status === 'succeeded' && g.hasOriginal;

    if (!canCompare || ui.detailViewMode === 'ai') {
      const showStudio = g.ai_status === 'succeeded';
      box.innerHTML = `<div class="compare-layer">${renderDetailImgNode(g, !showStudio)}</div>`;
    } else if (ui.detailViewMode === 'original') {
      box.innerHTML = `<div class="compare-layer raw-layer">${renderDetailImgNode(g, true)}</div>`;
    } else {
      const pct = ui.comparePercent;
      box.innerHTML = `
        <div class="compare-layer raw-layer">
          ${renderDetailImgNode(g, true)}
          <span class="compare-label left mono">实拍原图</span>
        </div>
        <div class="compare-layer" id="compare-after-layer" style="clip-path: inset(0 0 0 ${pct}%);">
          ${renderDetailImgNode(g, false)}
          <span class="compare-label right mono">AI 棚拍 · ${escapeHtml(AI_STYLES[g.ai_style] || '经典平铺')}</span>
        </div>
        <div class="compare-handle" id="compare-handle" style="left:${pct}%;">
          <div class="compare-knob mono">↔</div>
        </div>
      `;
      bindCompareSliderDrag();
    }

    document.querySelectorAll('#detail-view-switch .seg-btn').forEach((btn) => {
      const m = btn.dataset.mode;
      const disabled = !canCompare && (m === 'compare' || (m === 'original' && !g.hasOriginal));
      btn.disabled = disabled;
      btn.style.opacity = disabled ? '0.4' : '1';
      btn.classList.toggle('active', ui.detailViewMode === m);
    });

    document.getElementById('btn-purge-original').classList.toggle('hidden', !(g.ai_status === 'succeeded' && g.hasOriginal));
  }

  function bindCompareSliderDrag() {
    const box = document.getElementById('detail-canvas-box');
    const handle = document.getElementById('compare-handle');
    const afterLayer = document.getElementById('compare-after-layer');
    if (!box || !handle || !afterLayer) return;

    let dragging = false;
    const updatePos = (clientX) => {
      const rect = box.getBoundingClientRect();
      const rawPct = ((clientX - rect.left) / rect.width) * 100;
      const pct = Math.max(5, Math.min(95, rawPct));
      ui.comparePercent = pct;
      handle.style.left = `${pct}%`;
      afterLayer.style.clipPath = `inset(0 0 0 ${pct}%)`;
    };

    handle.addEventListener('pointerdown', (e) => {
      dragging = true;
      handle.setPointerCapture(e.pointerId);
      updatePos(e.clientX);
    });
    handle.addEventListener('pointermove', (e) => {
      if (dragging) updatePos(e.clientX);
    });
    handle.addEventListener('pointerup', () => { dragging = false; });
    handle.addEventListener('pointercancel', () => { dragging = false; });
  }

  function renderDetailModal() {
    const g = state.garments.find((item) => item.id === ui.detailId);
    if (!g) return;
    document.getElementById('detail-seq-header').textContent = formatSeq(g.seq_no);
    renderDetailCanvas();

    const statusLabel = STATUS_LIST.find((s) => s.key === g.status)?.label || '在柜中';
    const card = document.getElementById('detail-hangtag-card');
    const seasonsText = Array.isArray(g.seasons) && g.seasons.length ? g.seasons.join(' / ') : '未设定';
    const brandSize = [g.brand, g.size].filter(Boolean).join(' · ') || '—';
    const tagsHtml =
      Array.isArray(g.tags) && g.tags.length
        ? g.tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')
        : '<span class="muted-xs">暂无标签</span>';

    const styleActionLabel = g.ai_status === 'succeeded' ? '切换棚拍风格重绘' : '生成 AI 电商效果图';

    card.innerHTML = `
      <div class="hangtag-top">
        <div>
          <span class="hangtag-no mono">${formatSeq(g.seq_no)} · ${escapeHtml(getCategoryLabel(g.category_l1))}${g.category_l2 ? ' / ' + escapeHtml(g.category_l2) : ''}</span>
          <h2 class="hangtag-title">${escapeHtml(getDisplayName(g))}</h2>
        </div>
        <div class="hangtag-price-col">
          <div class="hangtag-price mono">${escapeHtml(formatPrice(g.price, g.currency))}</div>
          <span class="hangtag-status">${escapeHtml(statusLabel)}</span>
        </div>
      </div>

      <div class="hangtag-rows">
        <div class="ht-row"><span class="ht-key">购买时间</span><span class="ht-val mono">${escapeHtml(g.purchased_at || '—')}</span></div>
        <div class="ht-row"><span class="ht-key">购买地点</span><span class="ht-val">${escapeHtml(g.purchase_location || '—')}</span></div>
        <div class="ht-row clickable" id="btn-detail-quick-loc"><span class="ht-key">衣橱位置</span><span class="ht-val">${escapeHtml(getLocationLabel(g.location_id))} ▸</span></div>
        <div class="ht-row"><span class="ht-key">品牌 / 尺码</span><span class="ht-val">${escapeHtml(brandSize)}</span></div>
        <div class="ht-row"><span class="ht-key">适用季节 / 主色</span><span class="ht-val">${escapeHtml(seasonsText)} · ${escapeHtml(g.color_code || '未标色')}</span></div>
      </div>

      <div class="ht-notes">
        <span class="ht-key">备注</span>
        <p class="ht-notes-body">${escapeHtml(g.notes || '暂无备注')}</p>
      </div>

      <div class="ht-tags">${tagsHtml}</div>

      <button type="button" class="btn-locate-primary" id="btn-detail-locate">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 21s-6-5.6-6-10a6 6 0 1 1 12 0c0 4.4-6 10-6 10Z"></path>
          <circle cx="12" cy="11" r="2.2"></circle>
        </svg>
        <span>找到它 · 在衣柜中查看位置</span>
      </button>

      <div class="hangtag-actions">
        <button type="button" class="btn-outline" id="btn-detail-restyle">${styleActionLabel}</button>
        <button type="button" class="btn-danger-outline" id="btn-detail-delete">删除单品</button>
      </div>
    `;

    document.getElementById('btn-detail-locate').addEventListener('click', () => locateGarmentInCloset(g.id));
    document.getElementById('btn-detail-quick-loc').addEventListener('click', () => openQuickLocModal(g.id));
    document.getElementById('btn-detail-restyle').addEventListener('click', () => cycleRestyleDetail(g.id));
    document.getElementById('btn-detail-delete').addEventListener('click', () => deleteGarment(g.id));
  }

  function locateGarmentInCloset(garmentId) {
    const g = state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    const zone = state.zones.find((z) => z.id === g.location_id);
    if (!zone) {
      showToast('该单品尚未设置衣橱位置，请先指定存放区域');
      openQuickLocModal(g.id);
      return;
    }

    ui.bpSpaceId = zone.spaceId;
    ui.bpEditMode = false;
    ui.locateTarget = { garmentId: g.id, zoneId: zone.id };
    closeDetailModal();
    ui.closetViewMode = 'blueprint';
    switchTab('closet');
    showToast(`已定位至：${getLocationLabel(zone.id)}`);
  }

  function cycleRestyleDetail(garmentId) {
    const g = state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    const order = ['flat_lay', 'ghost_mannequin', 'true_cutout'];
    const nextStyle = g.ai_status === 'succeeded' ? order[(order.indexOf(g.ai_style) + 1) % order.length] : 'flat_lay';
    g.ai_style = nextStyle;
    g.ai_status = 'generating';
    g.cover_mode = 'ai_studio';
    saveState();
    renderClosetGrid();
    renderDetailModal();
    showToast(`正在以「${AI_STYLES[nextStyle]}」重新渲染...`);

    setTimeout(() => {
      const target = state.garments.find((item) => item.id === garmentId);
      if (!target) return;
      target.ai_status = 'succeeded';
      saveState();
      renderClosetGrid();
      if (ui.detailId === garmentId) {
        ui.detailViewMode = target.hasOriginal ? 'compare' : 'ai';
        renderDetailModal();
      }
      showToast(`已切换为「${AI_STYLES[nextStyle]}」`);
    }, 1500);
  }

  async function deleteGarment(garmentId) {
    const g = state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    const ok = await appConfirm('删除单品档案', `确定删除 ${formatSeq(g.seq_no)}「${getDisplayName(g)}」吗？删除后无法恢复。`, '删除', true);
    if (!ok) return;
    state.garments = state.garments.filter((item) => item.id !== garmentId);
    saveState();
    closeDetailModal();
    renderClosetGrid();
    showToast('已删除单品档案');
  }

  // Edit Hangtag Modal
  function openEditModal(garmentId) {
    const g = state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    ui.editingId = garmentId;
    ui.editingDraft = JSON.parse(JSON.stringify(g));
    ui.editingDraft.manual_touched_fields = ui.editingDraft.manual_touched_fields || [];

    document.getElementById('edit-modal-title').textContent = `${formatSeq(g.seq_no)} · 编辑吊牌`;
    document.getElementById('f-name').value = ui.editingDraft.name || '';
    document.getElementById('f-cat2').value = ui.editingDraft.category_l2 || '';
    document.getElementById('f-size').value = ui.editingDraft.size || '';
    document.getElementById('f-purchased-at').value = ui.editingDraft.purchased_at || '';
    document.getElementById('f-price').value = ui.editingDraft.price != null ? ui.editingDraft.price : '';
    document.getElementById('f-currency').value = ui.editingDraft.currency || 'CNY';
    document.getElementById('f-purchase-location').value = ui.editingDraft.purchase_location || '';
    document.getElementById('f-brand').value = ui.editingDraft.brand || '';
    document.getElementById('f-notes').value = ui.editingDraft.notes || '';
    document.getElementById('f-tags').value = (ui.editingDraft.tags || []).join(' ');

    renderEditFormPills();
    renderEditLocationSelects(ui.editingDraft.location_id);
    renderPurchaseLocSuggestions();
    updateAiBadgesInEditForm();

    document.getElementById('modal-edit').classList.remove('hidden');
  }

  function markFieldTouched(field) {
    if (!ui.editingDraft) return;
    if (!ui.editingDraft.manual_touched_fields.includes(field)) {
      ui.editingDraft.manual_touched_fields.push(field);
    }
    ui.editingDraft.ai_prefilled_fields = (ui.editingDraft.ai_prefilled_fields || []).filter((f) => f !== field);
    const live = state.garments.find((g) => g.id === ui.editingId);
    if (live) {
      live.manual_touched_fields = live.manual_touched_fields || [];
      if (!live.manual_touched_fields.includes(field)) live.manual_touched_fields.push(field);
    }
    updateAiBadgesInEditForm();
  }

  function syncEditFormWithAsyncPrefill(liveGarment) {
    const d = ui.editingDraft;
    if (!d) return;
    const touched = new Set(d.manual_touched_fields || []);
    if (!touched.has('name') && !d.name && liveGarment.name) {
      d.name = liveGarment.name;
      document.getElementById('f-name').value = d.name;
    }
    if (!touched.has('category_l1') && d.category_l1 === 'other' && liveGarment.category_l1) {
      d.category_l1 = liveGarment.category_l1;
    }
    if (!touched.has('category_l2') && !d.category_l2 && liveGarment.category_l2) {
      d.category_l2 = liveGarment.category_l2;
      document.getElementById('f-cat2').value = d.category_l2;
    }
    if (!touched.has('color_code') && !d.color_code && liveGarment.color_code) {
      d.color_code = liveGarment.color_code;
    }
    if (!touched.has('seasons') && (!d.seasons || d.seasons.length === 0) && liveGarment.seasons) {
      d.seasons = liveGarment.seasons.slice();
    }
    d.ai_prefilled_fields = (liveGarment.ai_prefilled_fields || []).filter((f) => !touched.has(f));
    renderEditFormPills();
    updateAiBadgesInEditForm();
  }

  function updateAiBadgesInEditForm() {
    const prefilled = new Set((ui.editingDraft && ui.editingDraft.ai_prefilled_fields) || []);
    ['name', 'category_l1', 'category_l2', 'color_code', 'seasons'].forEach((field) => {
      const badge = document.getElementById(`badge-${field}`);
      if (badge) badge.classList.toggle('hidden', !prefilled.has(field));
    });
  }

  function renderEditFormPills() {
    const d = ui.editingDraft;
    document.getElementById('f-cat1-pills').innerHTML = CATEGORIES.filter((c) => c.key !== 'all')
      .map((c) => `<button type="button" class="choice-pill ${d.category_l1 === c.key ? 'active' : ''}" data-edit-cat1="${c.key}">${escapeHtml(c.label)}</button>`)
      .join('');

    document.getElementById('f-color-palette').innerHTML = COLORS.map(
      (c) => `<button type="button" class="color-dot-btn ${d.color_code === c.code ? 'active' : ''}" data-edit-color="${c.code}" title="${c.code}" style="background:${c.hex}"></button>`
    ).join('');

    document.getElementById('f-season-pills').innerHTML = SEASONS.map(
      (s) => `<button type="button" class="choice-pill ${(d.seasons || []).includes(s) ? 'active' : ''}" data-edit-season="${s}">${s}</button>`
    ).join('');

    document.getElementById('f-status-pills').innerHTML = STATUS_LIST.map(
      (st) => `<button type="button" class="choice-pill ${d.status === st.key ? 'active' : ''}" data-edit-status="${st.key}">${st.label}</button>`
    ).join('');
  }

  function renderEditLocationSelects(selectedZoneId) {
    const spaceSel = document.getElementById('f-loc-space');
    const zoneSel = document.getElementById('f-loc-zone');
    const selectedZone = state.zones.find((z) => z.id === selectedZoneId);
    const activeSpaceId = selectedZone ? selectedZone.spaceId : state.spaces[0]?.id || '';

    spaceSel.innerHTML =
      `<option value="">未选择空间</option>` +
      state.spaces.map((s) => `<option value="${s.id}" ${s.id === activeSpaceId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');

    const fillZones = (spaceId, zoneIdToPick) => {
      const list = state.zones.filter((z) => z.spaceId === spaceId);
      zoneSel.innerHTML =
        `<option value="">未选分区</option>` +
        list.map((z) => `<option value="${z.id}" ${z.id === zoneIdToPick ? 'selected' : ''}>${escapeHtml(z.name)}</option>`).join('');
    };

    fillZones(activeSpaceId, selectedZoneId);
    spaceSel.onchange = () => {
      const firstZone = state.zones.find((z) => z.spaceId === spaceSel.value);
      fillZones(spaceSel.value, firstZone ? firstZone.id : '');
    };
  }

  function renderPurchaseLocSuggestions() {
    const wrap = document.getElementById('purchase-loc-suggestions');
    const seen = [];
    state.garments.forEach((g) => {
      if (g.purchase_location && !seen.includes(g.purchase_location)) seen.push(g.purchase_location);
    });
    wrap.innerHTML = seen
      .slice(0, 5)
      .map((loc) => `<button type="button" class="suggest-pill" data-suggest-loc="${escapeHtml(loc)}">${escapeHtml(loc)}</button>`)
      .join('');
  }

  function saveEditModal() {
    const d = ui.editingDraft;
    const target = state.garments.find((g) => g.id === ui.editingId);
    if (!d || !target) return;

    const priceStr = document.getElementById('f-price').value.trim();
    const rawTags = document.getElementById('f-tags').value.trim();
    const tags = rawTags
      ? rawTags.split(/[\s,，]+/).map((t) => (t.startsWith('#') ? t : `#${t}`)).filter((t) => t.length > 1).slice(0, 8)
      : [];

    Object.assign(target, {
      name: document.getElementById('f-name').value.trim(),
      category_l1: d.category_l1,
      category_l2: document.getElementById('f-cat2').value.trim(),
      size: document.getElementById('f-size').value.trim(),
      color_code: d.color_code,
      seasons: d.seasons || [],
      purchased_at: document.getElementById('f-purchased-at').value.trim(),
      price: priceStr === '' ? null : Math.max(0, Number(priceStr)),
      currency: document.getElementById('f-currency').value,
      purchase_location: document.getElementById('f-purchase-location').value.trim(),
      brand: document.getElementById('f-brand').value.trim(),
      location_id: document.getElementById('f-loc-zone').value,
      status: d.status,
      notes: document.getElementById('f-notes').value.trim(),
      tags,
      ai_prefilled_fields: d.ai_prefilled_fields || [],
      manual_touched_fields: d.manual_touched_fields || []
    });

    saveState();
    document.getElementById('modal-edit').classList.add('hidden');
    renderClosetGrid();
    if (ui.detailId === target.id) renderDetailModal();
    showToast('已更新吊牌档案');
  }

  // Filter Modal
  function openFilterModal() {
    const f = ui.filter;
    const sorts = [
      { key: 'newest', label: '最新录入' },
      { key: 'purchase_desc', label: '购买时间最新' },
      { key: 'price_desc', label: '价格从高到低' },
      { key: 'price_asc', label: '价格从低到高' }
    ];
    document.getElementById('filter-sort-pills').innerHTML = sorts
      .map((s) => `<button type="button" class="choice-pill ${f.sort === s.key ? 'active' : ''}" data-fsort="${s.key}">${s.label}</button>`)
      .join('');

    const locSel = document.getElementById('filter-location-select');
    locSel.innerHTML =
      `<option value="">全部位置</option>` +
      state.zones.map((z) => `<option value="${z.id}" ${f.locationId === z.id ? 'selected' : ''}>${escapeHtml(getLocationLabel(z.id))}</option>`).join('');

    document.getElementById('filter-season-pills').innerHTML =
      `<button type="button" class="choice-pill ${f.season === '' ? 'active' : ''}" data-fseason="">不限</button>` +
      SEASONS.map((s) => `<button type="button" class="choice-pill ${f.season === s ? 'active' : ''}" data-fseason="${s}">${s}</button>`).join('');

    document.getElementById('filter-color-palette').innerHTML = COLORS.map(
      (c) => `<button type="button" class="color-dot-btn ${f.color === c.code ? 'active' : ''}" data-fcolor="${c.code}" title="${c.code}" style="background:${c.hex}"></button>`
    ).join('');

    const stOpts = [
      { key: 'active_only', label: '在柜/护理(默认)' },
      { key: 'all', label: '全部含已归档' },
      { key: 'cleaning', label: '仅清洗中' },
      { key: 'archived', label: '仅已归档' }
    ];
    document.getElementById('filter-status-pills').innerHTML = stOpts
      .map((s) => `<button type="button" class="choice-pill ${f.status === s.key ? 'active' : ''}" data-fstatus="${s.key}">${s.label}</button>`)
      .join('');

    const imgOpts = [
      { key: 'all', label: '全部图片' },
      { key: 'ai_only', label: '仅 AI 电商图' },
      { key: 'raw_only', label: '仅实拍原图' }
    ];
    document.getElementById('filter-imgtype-pills').innerHTML = imgOpts
      .map((o) => `<button type="button" class="choice-pill ${f.imgType === o.key ? 'active' : ''}" data-fimg="${o.key}">${o.label}</button>`)
      .join('');

    document.getElementById('modal-filter').classList.remove('hidden');
  }

  // Quick Location Picker & Locations Manager
  function openQuickLocModal(garmentId) {
    ui.quickLocGarmentId = garmentId;
    const g = state.garments.find((item) => item.id === garmentId);
    const list = document.getElementById('quick-loc-list');
    list.innerHTML =
      `<button type="button" class="quick-loc-item ${!g.location_id ? 'active' : ''}" data-pick-zone=""><span>未分配位置</span><span>${!g.location_id ? '✓' : ''}</span></button>` +
      state.zones
        .map(
          (z) =>
            `<button type="button" class="quick-loc-item ${g.location_id === z.id ? 'active' : ''}" data-pick-zone="${z.id}"><span>${escapeHtml(getLocationLabel(z.id))}</span><span>${g.location_id === z.id ? '✓' : ''}</span></button>`
        )
        .join('');
    document.getElementById('modal-quick-location').classList.remove('hidden');
  }

  function renderLocationsManager() {
    const sel = document.getElementById('target-space-for-zone');
    sel.innerHTML = state.spaces.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

    const tree = document.getElementById('loc-tree-list');
    tree.innerHTML = state.spaces
      .map((sp) => {
        const zones = state.zones.filter((z) => z.spaceId === sp.id);
        return `
          <div class="loc-space-card">
            <div class="loc-space-head">
              <span>${escapeHtml(sp.name)}</span>
              <span class="mono muted-xs">${zones.length} 个分区</span>
            </div>
            <div class="loc-zone-chips">
              ${
                zones.length === 0
                  ? '<span class="muted-xs">暂无二级分区</span>'
                  : zones
                      .map((z) => `<span class="loc-zone-chip">${escapeHtml(z.name)} <button type="button" class="text-btn" data-del-zone="${z.id}" aria-label="删除分区">×</button></span>`)
                      .join('')
              }
            </div>
          </div>`;
      })
      .join('');
  }

  async function createQuickLocationViaPrompt(onCreated) {
    const res = await appDualPrompt(
      '新建衣橱位置',
      '一级空间名称',
      '如：主卧大衣柜、次卧飘窗',
      '二级分区名称',
      '如：第 3 层、抽屉 A'
    );
    if (!res) return;
    const [spaceName, zoneName] = res;

    let space = state.spaces.find((s) => s.name === spaceName);
    if (!space) {
      space = { id: `sp_${Date.now()}`, name: spaceName, columns: 2 };
      state.spaces.push(space);
    }
    const existingCol0 = state.zones.filter((z) => z.spaceId === space.id && (z.colIndex || 0) === 0).length;
    const zone = {
      id: `zn_${Date.now()}`,
      spaceId: space.id,
      name: zoneName,
      moduleType: 'shelf',
      colIndex: 0,
      rowOrder: existingCol0
    };
    state.zones.push(zone);
    saveState();
    onCreated(zone.id);
  }

  // New Closet Template Modal & Add Module Modal
  function openNewClosetModal() {
    document.getElementById('new-closet-name').value = '';
    ui.newClosetTpl = 'double_door';
    renderClosetTemplates();
    document.getElementById('modal-new-closet').classList.remove('hidden');
  }

  function renderClosetTemplates() {
    document.getElementById('closet-template-grid').innerHTML = CLOSET_TEMPLATES.map(
      (t) => `
      <button type="button" class="tpl-card ${ui.newClosetTpl === t.key ? 'active' : ''}" data-tpl-key="${t.key}">
        <span class="tpl-title">${escapeHtml(t.title)}</span>
        <span class="tpl-desc">${escapeHtml(t.desc)}</span>
      </button>`
    ).join('');
  }

  function openAddModuleModal(colIndex) {
    ui.addModColIndex = colIndex;
    ui.addModType = 'shelf';
    document.getElementById('add-module-title').textContent = `向第 ${colIndex + 1} 列添加模块`;
    document.getElementById('add-module-name').value = '叠放隔板';
    renderAddModuleTypeGrid();
    document.getElementById('modal-add-module').classList.remove('hidden');
  }

  function renderAddModuleTypeGrid() {
    document.getElementById('add-module-type-grid').innerHTML = MODULE_TYPES.map(
      (m) => `
      <button type="button" class="mod-type-card ${ui.addModType === m.key ? 'active' : ''}" data-mod-type="${m.key}">
        ${buildModuleIcon(m.key)}
        <span>${escapeHtml(m.label)}</span>
      </button>`
    ).join('');
  }

  // Event Binding
  function bindEvents() {
    // Stage 1: Wardrobe Door Events
    document.getElementById('btn-open-closet-doors').addEventListener('click', openWardrobeDoors);

    // Stage 2: Category Hub Events
    document.getElementById('btn-close-wardrobe-doors').addEventListener('click', closeWardrobeDoors);
    document.getElementById('btn-back-categories').addEventListener('click', () => {
      ui.searchOpen = false;
      document.getElementById('search-bar-wrap').classList.add('hidden');
      ui.closetViewMode = 'categories';
      renderClosetViewMode(false);
    });
    document.getElementById('cat-hub-space-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hub-space]');
      if (!btn) return;
      ui.bpSpaceId = btn.dataset.hubSpace;
      renderCategoryHub(false);
    });
    document.getElementById('btn-cat-hub-all-spaces').addEventListener('click', () => {
      ui.category = 'all';
      ui.filter.spaceId = '';
      ui.filter.locationId = '';
      ui.filter.status = 'active_only';
      ui.closetViewMode = 'gallery';
      renderClosetViewMode(false);
    });
    document.getElementById('btn-cat-hub-diy').addEventListener('click', () => {
      ui.closetViewMode = 'blueprint';
      ui.bpEditMode = true;
      renderClosetViewMode(false);
    });
    document.getElementById('category-cards-grid').addEventListener('click', (e) => {
      if (e.target.closest('[data-hub-quick-capture]')) {
        openCaptureModal();
        return;
      }
      if (e.target.closest('[data-enter-space-archived]')) {
        ui.category = 'all';
        ui.filter.spaceId = ui.bpSpaceId;
        ui.filter.locationId = '';
        ui.filter.status = 'archived';
        ui.closetViewMode = 'gallery';
        renderClosetViewMode(false);
        return;
      }
      const card = e.target.closest('[data-enter-category]');
      if (!card) return;
      ui.category = card.dataset.enterCategory;
      ui.filter.spaceId = ui.bpSpaceId;
      ui.filter.locationId = '';
      ui.filter.status = 'active_only';
      ui.closetViewMode = 'gallery';
      renderClosetViewMode(false);
    });
    document.getElementById('gallery-scope-bar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-scope]');
      if (!btn) return;
      if (btn.dataset.toggleScope === 'all') {
        ui.filter.spaceId = '';
      } else {
        ui.filter.spaceId = ui.bpSpaceId;
      }
      renderClosetViewMode(false);
    });

    // Bottom Nav
    document.getElementById('nav-closet').addEventListener('click', () => {
      if (ui.tab === 'closet' && (ui.closetViewMode === 'gallery' || ui.closetViewMode === 'blueprint')) {
        ui.closetViewMode = 'categories';
      } else if (ui.closetViewMode === 'doors') {
        ui.closetViewMode = 'categories';
      }
      switchTab('closet');
    });
    document.getElementById('nav-profile').addEventListener('click', () => switchTab('profile'));
    document.getElementById('nav-capture').addEventListener('click', openCaptureModal);
    document.getElementById('btn-empty-capture').addEventListener('click', openCaptureModal);

    // Top Bar Actions
    document.getElementById('btn-toggle-search').addEventListener('click', () => {
      if (ui.closetViewMode !== 'gallery') {
        ui.category = 'all';
        ui.filter.spaceId = '';
        ui.closetViewMode = 'gallery';
        renderClosetViewMode(false);
      }
      ui.searchOpen = !ui.searchOpen;
      document.getElementById('search-bar-wrap').classList.toggle('hidden', !ui.searchOpen);
      if (ui.searchOpen) document.getElementById('search-input').focus();
    });

    document.getElementById('search-input').addEventListener('input', (e) => {
      ui.search = e.target.value;
      document.getElementById('btn-clear-search').classList.toggle('hidden', !ui.search);
      renderClosetGrid();
    });

    document.getElementById('btn-clear-search').addEventListener('click', () => {
      ui.search = '';
      document.getElementById('search-input').value = '';
      document.getElementById('btn-clear-search').classList.add('hidden');
      renderClosetGrid();
    });

    document.getElementById('btn-toggle-grid').addEventListener('click', () => {
      ui.closetViewMode = 'gallery';
      ui.gridCols = ui.gridCols === 2 ? 3 : 2;
      renderClosetViewMode(false);
    });

    document.getElementById('btn-toggle-blueprint').addEventListener('click', () => {
      ui.closetViewMode = ui.closetViewMode === 'blueprint' ? 'categories' : 'blueprint';
      renderClosetViewMode(false);
    });

    document.getElementById('btn-open-filter').addEventListener('click', openFilterModal);

    // Category Tabs & Active Filter Clear & Card Clicks
    document.getElementById('category-strip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      ui.category = btn.dataset.cat;
      renderClosetViewMode(false);
    });

    document.getElementById('active-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-clear-filter]');
      if (!chip) return;
      const key = chip.dataset.clearFilter;
      if (key === 'status') ui.filter.status = 'active_only';
      else if (key === 'imgType') ui.filter.imgType = 'all';
      else if (key === 'sort') ui.filter.sort = 'newest';
      else ui.filter[key] = '';
      renderActiveFilterChips();
      renderClosetGrid();
    });

    document.getElementById('garment-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-open-detail]');
      if (card) openDetailModal(card.dataset.openDetail);
    });

    // Blueprint DIY Events
    document.getElementById('bp-space-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bp-space]');
      if (!btn) return;
      ui.bpSpaceId = btn.dataset.bpSpace;
      ui.locateTarget = null;
      renderBlueprintView();
    });

    document.getElementById('btn-bp-edit-toggle').addEventListener('click', () => {
      ui.bpEditMode = !ui.bpEditMode;
      if (ui.bpEditMode) ui.locateTarget = null;
      renderBlueprintView();
    });

    document.getElementById('bp-col-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cols]');
      if (!btn) return;
      const space = state.spaces.find((s) => s.id === ui.bpSpaceId);
      if (!space) return;
      const newCols = Number(btn.dataset.cols);
      space.columns = newCols;
      // Re-home any zones in removed columns to last valid column
      state.zones.forEach((z) => {
        if (z.spaceId === space.id && (z.colIndex || 0) >= newCols) {
          z.colIndex = newCols - 1;
        }
      });
      saveState();
      renderBlueprintView();
    });

    document.getElementById('btn-bp-rename-space').addEventListener('click', async () => {
      const space = state.spaces.find((s) => s.id === ui.bpSpaceId);
      if (!space) return;
      const next = await appPrompt('修改衣柜名称', '衣柜名称', space.name, '输入新名称');
      if (next) {
        space.name = next;
        saveState();
        renderBlueprintView();
        showToast('已更新衣柜名称');
      }
    });

    document.getElementById('btn-bp-delete-space').addEventListener('click', async () => {
      if (state.spaces.length <= 1) {
        showToast('至少保留 1 个衣柜空间');
        return;
      }
      const space = state.spaces.find((s) => s.id === ui.bpSpaceId);
      if (!space) return;
      const ok = await appConfirm('删除衣柜空间', `确认删除「${space.name}」吗？其中的衣物将转为未分配位置，不会删除衣物档案。`, '确认删除', true);
      if (!ok) return;
      const zoneIds = new Set(state.zones.filter((z) => z.spaceId === space.id).map((z) => z.id));
      state.garments.forEach((g) => {
        if (zoneIds.has(g.location_id)) g.location_id = '';
      });
      state.zones = state.zones.filter((z) => z.spaceId !== space.id);
      state.spaces = state.spaces.filter((s) => s.id !== space.id);
      ui.bpSpaceId = state.spaces[0]?.id || '';
      saveState();
      renderBlueprintView();
      showToast('已删除该衣柜空间');
    });

    document.getElementById('bp-cabinet-grid').addEventListener('click', async (e) => {
      const addBtn = e.target.closest('[data-add-mod-col]');
      if (addBtn) {
        openAddModuleModal(Number(addBtn.dataset.addModCol));
        return;
      }

      const upBtn = e.target.closest('[data-mod-up]');
      const downBtn = e.target.closest('[data-mod-down]');
      const renameBtn = e.target.closest('[data-mod-rename]');
      const delBtn = e.target.closest('[data-mod-del]');

      if (upBtn || downBtn) {
        const zid = (upBtn || downBtn).dataset.modUp || (upBtn || downBtn).dataset.modDown;
        const target = state.zones.find((z) => z.id === zid);
        if (!target) return;
        const siblings = state.zones
          .filter((z) => z.spaceId === target.spaceId && (z.colIndex || 0) === (target.colIndex || 0))
          .sort((a, b) => (a.rowOrder || 0) - (b.rowOrder || 0));
        const idx = siblings.findIndex((z) => z.id === zid);
        const swapIdx = upBtn ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < siblings.length) {
          const temp = siblings[idx];
          siblings[idx] = siblings[swapIdx];
          siblings[swapIdx] = temp;
          siblings.forEach((z, i) => { z.rowOrder = i; });
          saveState();
          renderBlueprintView();
        }
        return;
      }

      if (renameBtn) {
        const z = state.zones.find((item) => item.id === renameBtn.dataset.modRename);
        if (!z) return;
        const next = await appPrompt('修改分区名称', '分区名称', z.name, '输入新名称');
        if (next) {
          z.name = next;
          saveState();
          renderBlueprintView();
          showToast('已更新分区名称');
        }
        return;
      }

      if (delBtn) {
        const zid = delBtn.dataset.modDel;
        const ok = await appConfirm('删除衣柜分区', '确认删除此衣柜分区吗？该区内的衣物将转为未分配位置，不会丢失单品档案。', '确认删除', true);
        if (!ok) return;
        state.zones = state.zones.filter((z) => z.id !== zid);
        state.garments.forEach((g) => {
          if (g.location_id === zid) g.location_id = '';
        });
        saveState();
        renderBlueprintView();
        showToast('已删除分区');
        return;
      }

      if (!ui.bpEditMode) {
        const mod = e.target.closest('[data-bp-zone]');
        if (mod) {
          ui.category = 'all';
          ui.filter.locationId = mod.dataset.bpZone;
          ui.closetViewMode = 'gallery';
          renderClosetViewMode();
          showToast(`已筛选：${getLocationLabel(mod.dataset.bpZone)}`);
        }
      }
    });

    // New Closet & Add Module Modals
    document.getElementById('btn-bp-new-space').addEventListener('click', openNewClosetModal);
    document.getElementById('btn-close-new-closet').addEventListener('click', () => {
      document.getElementById('modal-new-closet').classList.add('hidden');
    });
    document.getElementById('closet-template-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-tpl-key]');
      if (!card) return;
      ui.newClosetTpl = card.dataset.tplKey;
      renderClosetTemplates();
    });
    document.getElementById('btn-create-closet').addEventListener('click', () => {
      const name = document.getElementById('new-closet-name').value.trim();
      if (!name) {
        showToast('请输入衣柜名称');
        return;
      }
      const tpl = CLOSET_TEMPLATES.find((t) => t.key === ui.newClosetTpl) || CLOSET_TEMPLATES[0];
      const spId = `sp_${Date.now()}`;
      state.spaces.push({ id: spId, name, columns: tpl.columns });
      const colCounters = {};
      tpl.modules.forEach((m, idx) => {
        const ci = m.colIndex || 0;
        const rOrder = colCounters[ci] || 0;
        colCounters[ci] = rOrder + 1;
        state.zones.push({
          id: `zn_${Date.now()}_${idx}`,
          spaceId: spId,
          name: m.name,
          moduleType: m.moduleType,
          colIndex: ci,
          rowOrder: rOrder
        });
      });
      ui.bpSpaceId = spId;
      saveState();
      document.getElementById('modal-new-closet').classList.add('hidden');
      renderBlueprintView();
      showToast(`已新建衣柜「${name}」`);
    });

    document.getElementById('btn-close-add-module').addEventListener('click', () => {
      document.getElementById('modal-add-module').classList.add('hidden');
    });
    document.getElementById('add-module-type-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-mod-type]');
      if (!card) return;
      ui.addModType = card.dataset.modType;
      const meta = MODULE_TYPES.find((m) => m.key === ui.addModType);
      if (meta) document.getElementById('add-module-name').value = meta.label;
      renderAddModuleTypeGrid();
    });
    document.getElementById('btn-confirm-add-module').addEventListener('click', () => {
      const name = document.getElementById('add-module-name').value.trim() || '新分区';
      const existingCount = state.zones.filter((z) => z.spaceId === ui.bpSpaceId && (z.colIndex || 0) === ui.addModColIndex).length;
      state.zones.push({
        id: `zn_${Date.now()}`,
        spaceId: ui.bpSpaceId,
        name,
        moduleType: ui.addModType,
        colIndex: ui.addModColIndex,
        rowOrder: existingCount
      });
      saveState();
      document.getElementById('modal-add-module').classList.add('hidden');
      renderBlueprintView();
      showToast(`已添加「${name}」`);
    });

    // Profile & Visual Style DIY Studio Events
    document.getElementById('btn-reset-demo').addEventListener('click', async () => {
      const ok = await appConfirm('重置演示数据', '将恢复为初始买手店示例衣橱、衣柜格局与默认视觉样式，确认继续？', '确认重置', true);
      if (!ok) return;
      state = createSeedState();
      ui.bpSpaceId = state.spaces[0]?.id || '';
      ui.filter = { sort: 'newest', spaceId: '', locationId: '', season: '', color: '', status: 'active_only', imgType: 'all' };
      saveState();
      applyVisualStyle();
      renderProfileStats();
      showToast('已重置演示数据');
    });

    document.getElementById('stat-location-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jump-loc]');
      if (!btn) return;
      ui.category = 'all';
      ui.filter.spaceId = '';
      ui.filter.locationId = btn.dataset.jumpLoc;
      ui.closetViewMode = 'gallery';
      switchTab('closet');
    });

    document.getElementById('btn-open-locations').addEventListener('click', () => {
      ui.closetViewMode = 'blueprint';
      ui.bpEditMode = true;
      switchTab('closet');
    });

    document.getElementById('btn-open-style-studio').addEventListener('click', () => openStyleStudio(null));

    document.getElementById('visual-style-list').addEventListener('click', async (e) => {
      const applyBtn = e.target.closest('[data-apply-style]');
      if (applyBtn) {
        state.activeStyleId = applyBtn.dataset.applyStyle;
        saveState();
        applyVisualStyle();
        renderVisualStylesList();
        showToast('已切换衣橱视觉样式');
        return;
      }
      const editBtn = e.target.closest('[data-edit-style]');
      if (editBtn) {
        openStyleStudio(editBtn.dataset.editStyle);
        return;
      }
      const delBtn = e.target.closest('[data-del-style]');
      if (delBtn) {
        const sid = delBtn.dataset.delStyle;
        const ok = await appConfirm('删除自定义样式', '确认删除此自定义视觉样式吗？删除后将无法恢复。', '删除', true);
        if (!ok) return;
        state.visualStyles = state.visualStyles.filter((s) => s.id !== sid);
        if (state.activeStyleId === sid) {
          state.activeStyleId = BUILTIN_VISUAL_STYLES[0].id;
          applyVisualStyle();
        }
        saveState();
        renderVisualStylesList();
        showToast('已删除自定义样式');
      }
    });

    // Style Studio Controls
    document.getElementById('btn-close-style-studio').addEventListener('click', () => {
      document.getElementById('modal-style-studio').classList.add('hidden');
    });
    document.getElementById('btn-save-style').addEventListener('click', saveStyleStudio);

    document.getElementById('st-paper-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-paper]');
      if (!btn || !ui.styleDraft) return;
      ui.styleDraft.bg_paper = btn.dataset.stPaper;
      document.getElementById('st-bg-paper').value = ui.styleDraft.bg_paper;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });
    document.getElementById('st-bg-paper').addEventListener('input', (e) => {
      if (!ui.styleDraft) return;
      ui.styleDraft.bg_paper = e.target.value;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });

    document.getElementById('st-card-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-card]');
      if (!btn || !ui.styleDraft) return;
      ui.styleDraft.bg_card = btn.dataset.stCard;
      document.getElementById('st-bg-card').value = ui.styleDraft.bg_card;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });
    document.getElementById('st-bg-card').addEventListener('input', (e) => {
      if (!ui.styleDraft) return;
      ui.styleDraft.bg_card = e.target.value;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });

    document.getElementById('st-accent-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-accent]');
      if (!btn || !ui.styleDraft) return;
      ui.styleDraft.accent_color = btn.dataset.stAccent;
      document.getElementById('st-accent').value = ui.styleDraft.accent_color;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });
    document.getElementById('st-accent').addEventListener('input', (e) => {
      if (!ui.styleDraft) return;
      ui.styleDraft.accent_color = e.target.value;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });

    document.getElementById('st-border-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-border]');
      if (!btn || !ui.styleDraft) return;
      ui.styleDraft.border_style = btn.dataset.stBorder;
      renderStyleStudioControls();
      renderStyleLivePreview();
    });

    document.getElementById('st-radius-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-radius]');
      if (!btn || !ui.styleDraft) return;
      ui.styleDraft.card_radius = Number(btn.dataset.stRadius);
      renderStyleStudioControls();
      renderStyleLivePreview();
    });

    ['st-show-seq', 'st-show-price', 'st-show-loc'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        if (!ui.styleDraft) return;
        ui.styleDraft.show_seq = document.getElementById('st-show-seq').checked;
        ui.styleDraft.show_price = document.getElementById('st-show-price').checked;
        ui.styleDraft.show_location = document.getElementById('st-show-loc').checked;
        renderStyleLivePreview();
      });
    });

    // Capture Modal Events
    document.getElementById('btn-close-capture').addEventListener('click', closeCaptureModal);
    document.getElementById('btn-close-capture-2').addEventListener('click', closeCaptureModal);
    document.getElementById('btn-back-camera').addEventListener('click', () => showCaptureStep('camera'));
    document.getElementById('btn-toggle-flash').addEventListener('click', (e) => {
      ui.flashOn = !ui.flashOn;
      e.target.textContent = `闪光: ${ui.flashOn ? '开' : '关'}`;
    });
    document.getElementById('sample-shot-pills').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-sample-id]');
      if (!pill) return;
      ui.selectedSampleId = pill.dataset.sampleId;
      renderCameraSamples();
    });
    document.getElementById('btn-shutter').addEventListener('click', handleCameraShutter);
    document.getElementById('album-file-input').addEventListener('change', (e) => {
      handleAlbumFiles(e.target.files);
      e.target.value = '';
    });
    document.getElementById('toggle-ai-studio').addEventListener('change', (e) => {
      ui.captureAiEnabled = e.target.checked;
      document.getElementById('capture-style-selector').classList.toggle('hidden', !ui.captureAiEnabled);
    });
    document.getElementById('capture-style-selector').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-style]');
      if (!pill) return;
      ui.captureAiStyle = pill.dataset.style;
      document.querySelectorAll('#capture-style-selector .style-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.style === ui.captureAiStyle);
      });
    });
    document.getElementById('btn-save-quick').addEventListener('click', () => commitCurrentCapture('quick'));
    document.getElementById('btn-save-and-next').addEventListener('click', () => commitCurrentCapture('next'));
    document.getElementById('btn-save-and-fill').addEventListener('click', () => commitCurrentCapture('edit'));

    // Detail Modal Events
    document.getElementById('btn-close-detail').addEventListener('click', closeDetailModal);
    document.getElementById('btn-detail-edit').addEventListener('click', () => {
      if (ui.detailId) openEditModal(ui.detailId);
    });
    document.getElementById('detail-view-switch').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn || btn.disabled) return;
      ui.detailViewMode = btn.dataset.mode;
      renderDetailCanvas();
    });
    document.getElementById('btn-purge-original').addEventListener('click', async () => {
      const g = state.garments.find((item) => item.id === ui.detailId);
      if (!g) return;
      const ok = await appConfirm('销毁实拍原图', '确认已满意 AI 电商效果图并彻底删除杂乱实拍原图吗？删除后将不可恢复原图。', '彻底删除', true);
      if (!ok) return;
      g.hasOriginal = false;
      g.cover_mode = 'ai_studio';
      saveState();
      ui.detailViewMode = 'ai';
      renderDetailModal();
      showToast('已彻底销毁居家实拍原图');
    });

    // Edit Modal Events
    document.getElementById('btn-cancel-edit').addEventListener('click', () => {
      document.getElementById('modal-edit').classList.add('hidden');
    });
    document.getElementById('btn-submit-edit').addEventListener('click', saveEditModal);
    document.getElementById('f-name').addEventListener('input', () => markFieldTouched('name'));
    document.getElementById('f-cat2').addEventListener('input', () => markFieldTouched('category_l2'));

    document.getElementById('f-cat1-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-cat1]');
      if (!btn || !ui.editingDraft) return;
      ui.editingDraft.category_l1 = btn.dataset.editCat1;
      markFieldTouched('category_l1');
      renderEditFormPills();
    });
    document.getElementById('f-color-palette').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-color]');
      if (!btn || !ui.editingDraft) return;
      ui.editingDraft.color_code = btn.dataset.editColor;
      markFieldTouched('color_code');
      renderEditFormPills();
    });
    document.getElementById('f-season-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-season]');
      if (!btn || !ui.editingDraft) return;
      const s = btn.dataset.editSeason;
      const cur = ui.editingDraft.seasons || [];
      ui.editingDraft.seasons = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
      markFieldTouched('seasons');
      renderEditFormPills();
    });
    document.getElementById('f-status-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-status]');
      if (!btn || !ui.editingDraft) return;
      ui.editingDraft.status = btn.dataset.editStatus;
      renderEditFormPills();
    });
    document.getElementById('purchase-loc-suggestions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggest-loc]');
      if (!btn) return;
      document.getElementById('f-purchase-location').value = btn.dataset.suggestLoc;
    });
    document.getElementById('btn-inline-add-loc').addEventListener('click', () => {
      createQuickLocationViaPrompt((newZoneId) => {
        renderEditLocationSelects(newZoneId);
        showToast('已新建并选中衣橱位置');
      });
    });

    // Filter Modal Events
    document.getElementById('modal-filter').addEventListener('click', (e) => {
      if (e.target.id === 'modal-filter') document.getElementById('modal-filter').classList.add('hidden');
    });
    document.getElementById('btn-reset-filter').addEventListener('click', () => {
      ui.filter = { sort: 'newest', spaceId: '', locationId: '', season: '', color: '', status: 'active_only', imgType: 'all' };
      openFilterModal();
    });
    document.getElementById('btn-apply-filter').addEventListener('click', () => {
      ui.filter.locationId = document.getElementById('filter-location-select').value;
      if (ui.filter.locationId) ui.filter.spaceId = '';
      document.getElementById('modal-filter').classList.add('hidden');
      ui.closetViewMode = 'gallery';
      renderClosetViewMode(false);
    });
    document.getElementById('filter-sort-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fsort]');
      if (!btn) return;
      ui.filter.sort = btn.dataset.fsort;
      openFilterModal();
    });
    document.getElementById('filter-season-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fseason]');
      if (!btn) return;
      ui.filter.season = btn.dataset.fseason;
      openFilterModal();
    });
    document.getElementById('filter-color-palette').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fcolor]');
      if (!btn) return;
      ui.filter.color = ui.filter.color === btn.dataset.fcolor ? '' : btn.dataset.fcolor;
      openFilterModal();
    });
    document.getElementById('filter-status-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fstatus]');
      if (!btn) return;
      ui.filter.status = btn.dataset.fstatus;
      openFilterModal();
    });
    document.getElementById('filter-imgtype-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fimg]');
      if (!btn) return;
      ui.filter.imgType = btn.dataset.fimg;
      openFilterModal();
    });

    // Quick Location Picker
    document.getElementById('btn-close-quick-loc').addEventListener('click', () => {
      document.getElementById('modal-quick-location').classList.add('hidden');
    });
    document.getElementById('quick-loc-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-zone]');
      if (!btn) return;
      const g = state.garments.find((item) => item.id === ui.quickLocGarmentId);
      if (!g) return;
      g.location_id = btn.dataset.pickZone;
      saveState();
      document.getElementById('modal-quick-location').classList.add('hidden');
      renderDetailModal();
      renderClosetGrid();
      showToast('已更新衣橱位置');
    });
    document.getElementById('btn-quick-add-loc').addEventListener('click', () => {
      createQuickLocationViaPrompt((newZoneId) => {
        const g = state.garments.find((item) => item.id === ui.quickLocGarmentId);
        if (g) {
          g.location_id = newZoneId;
          saveState();
        }
        document.getElementById('modal-quick-location').classList.add('hidden');
        renderDetailModal();
        renderClosetGrid();
        showToast('已新建并变更位置');
      });
    });

    // Locations Manager Modal (kept for direct compatibility)
    document.getElementById('btn-close-locations').addEventListener('click', () => {
      document.getElementById('modal-locations').classList.add('hidden');
      renderProfileStats();
    });
    document.getElementById('btn-add-space').addEventListener('click', () => {
      const input = document.getElementById('new-space-name');
      const name = input.value.trim();
      if (!name) return;
      state.spaces.push({ id: `sp_${Date.now()}`, name, columns: 2 });
      input.value = '';
      saveState();
      renderLocationsManager();
      showToast('已添加一级空间');
    });
    document.getElementById('btn-add-zone').addEventListener('click', () => {
      const spaceId = document.getElementById('target-space-for-zone').value;
      const input = document.getElementById('new-zone-name');
      const name = input.value.trim();
      if (!spaceId || !name) return;
      const existing = state.zones.filter((z) => z.spaceId === spaceId && (z.colIndex || 0) === 0).length;
      state.zones.push({ id: `zn_${Date.now()}`, spaceId, name, moduleType: 'shelf', colIndex: 0, rowOrder: existing });
      input.value = '';
      saveState();
      renderLocationsManager();
      showToast('已添加二级分区');
    });
    document.getElementById('loc-tree-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-zone]');
      if (!btn) return;
      const zid = btn.dataset.delZone;
      state.zones = state.zones.filter((z) => z.id !== zid);
      state.garments.forEach((g) => {
        if (g.location_id === zid) g.location_id = '';
      });
      saveState();
      renderLocationsManager();
      renderClosetGrid();
      showToast('已删除分区');
    });
  }

  // Init
  applyVisualStyle();
  bindEvents();
  switchTab('closet');
})();
