export type CategoryKey =
  | 'all'
  | 'outerwear'
  | 'top'
  | 'bottom'
  | 'dress'
  | 'shoes'
  | 'bag'
  | 'accessory'
  | 'other';

export type GarmentStatus = 'in_closet' | 'cleaning' | 'lent' | 'archived';

export type CurrencyCode = 'CNY' | 'USD' | 'EUR' | 'JPY';

export type StudioStyleMode = 'true_cutout' | 'studio_light' | 'flat_lay';

export type AiProcessingStatus = 'unprocessed' | 'generating' | 'succeeded' | 'failed';

export type CoverMode = 'ai_studio' | 'original';

export type ClosetModuleType =
  | 'tall_hang'
  | 'short_hang'
  | 'shelf'
  | 'drawer'
  | 'shoe_rack'
  | 'box';

export type BorderStyleMode = 'solid' | 'none' | 'dashed';

export type ThemeTone = 'cool' | 'warm' | 'dark';

export type SortMode = 'newest' | 'price_desc' | 'price_asc' | 'purchase_desc';

export type FilterImgType = 'all' | 'ai_only' | 'raw_only';

export type PrefillFieldKey = 'name' | 'category_l1' | 'category_l2' | 'color_code' | 'seasons';

export interface ClosetSpace {
  id: string;
  name: string;
  columns: number;
}

export interface ClosetZone {
  id: string;
  spaceId: string;
  name: string;
  moduleType: ClosetModuleType;
  colIndex: number;
  rowOrder: number;
}

export interface VisualStyle {
  id: string;
  name: string;
  bg_paper: string;
  bg_card: string;
  accent_color: string;
  tone?: ThemeTone;
  border_style: BorderStyleMode;
  card_radius: number;
  show_seq: boolean;
  show_price: boolean;
  show_location: boolean;
  is_builtin: boolean;
}

export interface Garment {
  id: string;
  seq_no: number;
  name: string;
  category_l1: Exclude<CategoryKey, 'all'>;
  category_l2: string;
  color_code: string;
  seasons: string[];
  purchased_at: string;
  price: number | null;
  currency: CurrencyCode;
  purchase_location: string;
  brand: string;
  size: string;
  location_id: string;
  status: GarmentStatus;
  notes: string;
  tags: string[];
  /** Built-in SVG key for curated demo garments */
  svgKey?: string;
  /** Key reference into IndexedDB image store or inline dataURL for original photo */
  originalImageId: string | null;
  /** Key reference into IndexedDB image store or inline dataURL for studio processed image */
  studioImageId: string | null;
  hasOriginal: boolean;
  ai_status: AiProcessingStatus;
  ai_style: StudioStyleMode;
  cover_mode: CoverMode;
  ai_prefilled_fields: PrefillFieldKey[];
  manual_touched_fields?: PrefillFieldKey[];
  created_at: number;
}

export interface StudioApiSettings {
  /** Optional external zero-hallucination cutout endpoint (e.g. BiRefNet / Remove.bg proxy) */
  cutoutEndpoint: string;
  cutoutApiKey: string;
  /** Optional lightweight vision auto-prefill endpoint */
  visionEndpoint: string;
  visionApiKey: string;
  /** Default processing mode for newly captured garments */
  defaultStudioMode: StudioStyleMode;
}

export interface AppState {
  schemaVersion: number;
  activeStyleId: string;
  visualStyles: VisualStyle[];
  nextSeq: number;
  spaces: ClosetSpace[];
  zones: ClosetZone[];
  garments: Garment[];
  settings: StudioApiSettings;
}

export interface FilterCriteria {
  sort: SortMode;
  spaceId: string;
  locationId: string;
  season: string;
  color: string;
  status: 'active_only' | 'all' | GarmentStatus;
  imgType: FilterImgType;
}

export interface AutoPrefillGuess {
  category_l1?: Exclude<CategoryKey, 'all'>;
  category_l2?: string;
  color_code?: string;
  seasons?: string[];
  name?: string;
}

export interface BackupPayload {
  app: 'ARMOIR';
  schemaVersion: number;
  exportedAt: string;
  state: AppState;
  images: Record<string, string>;
}
