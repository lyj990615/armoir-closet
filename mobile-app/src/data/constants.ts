import type {
  CategoryKey,
  ClosetModuleType,
  CurrencyCode,
  GarmentStatus,
  StudioApiSettings,
  StudioStyleMode,
  VisualStyle
} from '../types/domain';

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  en: string;
}

export interface ColorMeta {
  code: string;
  hex: string;
  rgb?: [number, number, number];
}

export interface ClosetTemplate {
  key: string;
  title: string;
  desc: string;
  columns: number;
  modules: Array<{ colIndex: number; moduleType: ClosetModuleType; name: string }>;
}

export const SCHEMA_VERSION = 1;

export const CATEGORIES: CategoryMeta[] = [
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

export const COLORS: ColorMeta[] = [
  { code: '黑', hex: '#1E1D1B', rgb: [30, 29, 27] },
  { code: '白', hex: '#FAF9F6', rgb: [248, 247, 244] },
  { code: '米杏', hex: '#E5DCCB', rgb: [229, 220, 203] },
  { code: '灰', hex: '#9B9890', rgb: [155, 152, 144] },
  { code: '卡其', hex: '#B99C74', rgb: [185, 156, 116] },
  { code: '棕', hex: '#7A5438', rgb: [122, 84, 56] },
  { code: '赤陶', hex: '#C8522B', rgb: [200, 82, 43] },
  { code: '苔绿', hex: '#4B6350', rgb: [75, 99, 80] },
  { code: '靛蓝', hex: '#355070', rgb: [53, 80, 112] },
  { code: '深蓝', hex: '#1F2E46', rgb: [31, 46, 70] },
  { code: '酒红', hex: '#7C2E35', rgb: [124, 46, 53] },
  { code: '花色', hex: 'linear-gradient(135deg,#23436B 0%,#E5DCCB 50%,#C8522B 100%)' }
];

export const SEASONS = ['春', '夏', '秋', '冬'] as const;

export const STATUS_LIST: Array<{ key: GarmentStatus; label: string }> = [
  { key: 'in_closet', label: '在柜中' },
  { key: 'cleaning', label: '清洗中' },
  { key: 'lent', label: '外借中' },
  { key: 'archived', label: '已归档' }
];

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  CNY: '¥',
  USD: '$',
  EUR: '€',
  JPY: 'JP¥'
};

/** Approximate static rates to CNY for total wardrobe estimate when mixed currencies exist */
export const CURRENCY_TO_CNY: Record<CurrencyCode, number> = {
  CNY: 1,
  USD: 7.2,
  EUR: 7.8,
  JPY: 0.048
};

export const STUDIO_MODES: Record<StudioStyleMode, { label: string; desc: string }> = {
  true_cutout: { label: '纯净去背', desc: '零幻觉边缘抠图 + 自动白平衡 + 冷灰棚拍底' },
  studio_light: { label: '棚拍柔光', desc: '100% 保真原图 + 自动去偏色提亮 + 3:4 居中装裱' },
  flat_lay: { label: '平铺精修', desc: '纯净去背 + 立体柔光轻投影（配远端 API 效果更佳）' }
};

export const MODULE_TYPES: Array<{ key: ClosetModuleType; label: string; sizeClass: string }> = [
  { key: 'tall_hang', label: '长挂衣区', sizeClass: 'mod-tall' },
  { key: 'short_hang', label: '短挂衣区', sizeClass: 'mod-medium' },
  { key: 'shelf', label: '叠放隔板', sizeClass: 'mod-medium' },
  { key: 'drawer', label: '抽屉格', sizeClass: 'mod-compact' },
  { key: 'shoe_rack', label: '鞋架层', sizeClass: 'mod-compact' },
  { key: 'box', label: '收纳箱/顶柜', sizeClass: 'mod-compact' }
];

export const CLOSET_TEMPLATES: ClosetTemplate[] = [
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

export const STYLE_PAPER_PRESETS = ['#FFFFFF', '#F8F7F4', '#EFECE6', '#EAE7E0', '#12161B', '#181715'];
export const STYLE_CARD_PRESETS = ['#F4F6F8', '#F2F1EE', '#FFFFFF', '#E8E4DA', '#1C222A', '#252320'];
export const STYLE_ACCENT_PRESETS = ['#23436B', '#C8522B', '#2E5341', '#8C6239', '#12161B', '#7FA5D6'];

export const BUILTIN_VISUAL_STYLES: VisualStyle[] = [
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

export const DEFAULT_API_SETTINGS: StudioApiSettings = {
  cutoutEndpoint: '',
  cutoutApiKey: '',
  visionEndpoint: '',
  visionApiKey: '',
  defaultStudioMode: 'true_cutout'
};

export const DEMO_CAMERA_SAMPLES = [
  {
    id: 'sample_trench',
    label: '米白风衣',
    svgKey: 'trench',
    aiGuess: {
      category_l1: 'outerwear' as const,
      category_l2: '风衣',
      color_code: '米杏',
      seasons: ['春', '秋'],
      name: '米杏色双排扣风衣'
    }
  },
  {
    id: 'sample_knit',
    label: '炭黑毛衣',
    svgKey: 'knit',
    aiGuess: {
      category_l1: 'top' as const,
      category_l2: '针织衫',
      color_code: '黑',
      seasons: ['秋', '冬'],
      name: '炭黑美利奴针织衫'
    }
  },
  {
    id: 'sample_shirt',
    label: '赤陶衬衫',
    svgKey: 'shirt',
    aiGuess: {
      category_l1: 'top' as const,
      category_l2: '衬衫',
      color_code: '赤陶',
      seasons: ['春', '夏', '秋'],
      name: '赤陶色垂感衬衫'
    }
  },
  {
    id: 'sample_tote',
    label: '焦糖托特',
    svgKey: 'tote',
    aiGuess: {
      category_l1: 'bag' as const,
      category_l2: '托特包',
      color_code: '棕',
      seasons: ['春', '夏', '秋', '冬'],
      name: '焦糖植鞣托特包'
    }
  }
];
