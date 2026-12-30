import type {
  AppState,
  AutoPrefillGuess,
  CategoryKey,
  ClosetModuleType,
  ClosetSpace,
  CurrencyCode,
  FilterCriteria,
  Garment,
  GarmentStatus,
  PrefillFieldKey,
  SortMode,
  StudioStyleMode,
  VisualStyle
} from '../types/domain';
import {
  BUILTIN_VISUAL_STYLES,
  CATEGORIES,
  CLOSET_TEMPLATES,
  COLORS,
  DEMO_CAMERA_SAMPLES,
  MODULE_TYPES,
  SEASONS,
  STATUS_LIST,
  STUDIO_MODES,
  STYLE_ACCENT_PRESETS,
  STYLE_CARD_PRESETS,
  STYLE_PAPER_PRESETS
} from '../data/constants';
import { WardrobeRepository } from '../data/db';
import {
  applyNonOverwritePrefill,
  computeWardrobeLedger,
  escapeHtml,
  filterAndSortGarments,
  formatPrice,
  formatSeq,
  getActiveGarmentsInSpace,
  getCategoryLabel,
  getDisplayName,
  getLocationLabel,
  getZoneIdsForSpace
} from '../services/filterEngine';
import {
  blobToDataUrl,
  captureNativeCameraPhoto,
  exportJsonFile,
  isNativeMobile,
  pickNativeGalleryPhotos,
  registerBackButtonHandler,
  triggerHaptic
} from '../services/nativeBridge';
import {
  analyzeGarmentAutoPrefill,
  compressPhotoDataUrl,
  processStudioImage
} from '../services/studioProcessor';
import {
  buildCategoryBarsHtml,
  buildCategoryDonutHtml,
  buildSpatialGroupsHtml,
  buildStyleLivePreviewHtml,
  buildThemeWallHtml,
  buildWardrobeColorDna,
  computeCategoryStats,
  sanitizeHexColor,
  shortThemeLabel
} from './adminRenderer';
import { dismissActiveDialog, isDialogOpen, openAppDialog } from './dialogs';
import { dismissHelpPopover, initHelpPopover, isHelpPopoverOpen } from './helpPopover';
import { buildGarmentSvg, buildModuleIcon } from './svgArt';
import { applyVisualStyle, isDarkHex } from './themeEngine';

interface CaptureQueueItem {
  svgKey?: string;
  photoDataUrl: string | null;
  aiGuess: AutoPrefillGuess | null;
}

interface UiState {
  tab: 'closet' | 'profile';
  closetViewMode: 'doors' | 'categories' | 'gallery' | 'blueprint';
  doorsAnimating: boolean;
  gridCols: 2 | 3;
  category: CategoryKey;
  search: string;
  searchOpen: boolean;
  filter: FilterCriteria;
  bpSpaceId: string;
  bpEditMode: boolean;
  locateTarget: { garmentId: string; zoneId: string } | null;
  newClosetTpl: string;
  addModColIndex: number;
  addModType: ClosetModuleType;
  styleDraft: VisualStyle | null;
  captureQueue: CaptureQueueItem[];
  captureIndex: number;
  captureAiEnabled: boolean;
  captureAiStyle: StudioStyleMode;
  selectedSampleId: string;
  detailId: string | null;
  detailViewMode: 'ai' | 'compare' | 'original';
  comparePercent: number;
  editingId: string | null;
  editingDraft: Garment | null;
  isNewCaptureEntry: boolean;
  quickLocGarmentId: string | null;
}

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node as T;
}

export class ArmoirMobileApp {
  private repo: WardrobeRepository;
  private state!: AppState;
  private ui!: UiState;
  private toastTimer: number | null = null;
  private pulseTimer: number | null = null;
  private doorAnimTimer: number | null = null;
  private captureDraftToken = 0;
  private isSavingCapture = false;
  private restylingGarmentIds = new Set<string>();

  constructor(repo: WardrobeRepository) {
    this.repo = repo;
  }

  async mount(): Promise<void> {
    if (isNativeMobile()) {
      document.body.classList.add('is-native-app');
    }

    this.state = await this.repo.loadState();
    this.ui = {
      tab: 'closet',
      closetViewMode: 'doors',
      doorsAnimating: false,
      gridCols: 2,
      category: 'all',
      search: '',
      searchOpen: false,
      filter: {
        sort: 'newest',
        spaceId: '',
        locationId: '',
        season: '',
        color: '',
        status: 'active_only',
        imgType: 'all'
      },
      bpSpaceId: this.state.spaces[0]?.id || '',
      bpEditMode: false,
      locateTarget: null,
      newClosetTpl: 'double_door',
      addModColIndex: 0,
      addModType: 'shelf',
      styleDraft: null,
      captureQueue: [],
      captureIndex: 0,
      captureAiEnabled: true,
      captureAiStyle: this.state.settings.defaultStudioMode || 'true_cutout',
      selectedSampleId: DEMO_CAMERA_SAMPLES[0].id,
      detailId: null,
      detailViewMode: 'ai',
      comparePercent: 52,
      editingId: null,
      editingDraft: null,
      isNewCaptureEntry: false,
      quickLocGarmentId: null
    };

    this.applyActiveTheme();
    initHelpPopover(document.getElementById('app-shell'));
    this.bindEvents();
    this.bindHardwareBackButton();
    this.switchTab('closet');
  }

  private persist(): void {
    void this.repo.saveState(this.state);
  }

  private applyActiveTheme(styleObj?: VisualStyle): void {
    const active =
      styleObj ||
      this.state.visualStyles.find((s) => s.id === this.state.activeStyleId) ||
      BUILTIN_VISUAL_STYLES[0];
    applyVisualStyle(active);
  }

  private showToast(msg: string): void {
    const toast = el('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2400);
  }

  private async appConfirm(title: string, message: string, confirmText = '确认', danger = false): Promise<boolean> {
    const res = await openAppDialog(
      { mode: 'confirm', title, message, confirmText, danger },
      (m) => this.showToast(m)
    );
    return res === true;
  }

  private async appPrompt(
    title: string,
    label1: string,
    defaultValue1 = '',
    placeholder1 = ''
  ): Promise<string | null> {
    const res = await openAppDialog(
      { mode: 'prompt', title, label1, defaultValue1, placeholder1, confirmText: '保存' },
      (m) => this.showToast(m)
    );
    return typeof res === 'string' ? res : null;
  }

  private async appDualPrompt(
    title: string,
    label1: string,
    placeholder1: string,
    label2: string,
    placeholder2: string
  ): Promise<[string, string] | null> {
    const res = await openAppDialog(
      { mode: 'dual', title, label1, placeholder1, label2, placeholder2, confirmText: '创建' },
      (m) => this.showToast(m)
    );
    return Array.isArray(res) ? res : null;
  }

  // Android Hardware Back Button Navigation Stack
  private bindHardwareBackButton(): void {
    registerBackButtonHandler(() => {
      if (isHelpPopoverOpen()) return dismissHelpPopover(true);
      if (isDialogOpen()) return dismissActiveDialog();

      const modals = [
        'modal-advanced-settings',
        'modal-api-settings',
        'modal-add-module',
        'modal-new-closet',
        'modal-quick-location',
        'modal-filter',
        'modal-style-studio',
        'modal-edit',
        'modal-detail',
        'modal-capture'
      ];
      for (const id of modals) {
        const m = document.getElementById(id);
        if (m && !m.classList.contains('hidden')) {
          if (id === 'modal-detail') {
            this.closeDetailModal();
          } else if (id === 'modal-edit' && this.ui.isNewCaptureEntry) {
            this.captureDraftToken++;
            this.ui.isNewCaptureEntry = false;
            this.ui.editingDraft = null;
            m.classList.add('hidden');
          } else {
            m.classList.add('hidden');
          }
          return true;
        }
      }

      if (this.ui.tab === 'profile') {
        this.switchTab('closet');
        return true;
      }
      if (this.ui.closetViewMode === 'gallery' || this.ui.closetViewMode === 'blueprint') {
        this.ui.closetViewMode = 'categories';
        this.renderClosetViewMode(false);
        return true;
      }
      if (this.ui.closetViewMode === 'categories') {
        this.closeWardrobeDoors();
        return true;
      }
      return false; // At root closed doors -> allow OS exit
    });
  }

  // =========================================================================
  // CLOSET VIEW STATE MACHINE ('doors' | 'categories' | 'gallery' | 'blueprint')
  // =========================================================================
  private renderClosetViewMode(animateCatCards = false): void {
    const mode = this.ui.closetViewMode;
    const doorStage = el('wardrobe-door-stage');
    const isDoors = mode === 'doors';
    const isCats = mode === 'categories';
    const isGallery = mode === 'gallery';
    const isBp = mode === 'blueprint';

    if (!this.ui.doorsAnimating) {
      doorStage.classList.toggle('hidden', !isDoors);
      doorStage.classList.remove('opening');
    }

    el('closet-categories-view').classList.toggle('hidden', !isCats);
    el('closet-gallery-wrap').classList.toggle('hidden', !isGallery);
    el('closet-blueprint-view').classList.toggle('hidden', !isBp);
    el('category-strip').classList.toggle('hidden', !isGallery);
    el('btn-toggle-blueprint').classList.toggle('active', isBp);
    el('btn-toggle-grid').classList.toggle('hidden', !isGallery);

    el('btn-close-wardrobe-doors').classList.toggle('hidden', !isCats);
    el('btn-back-categories').classList.toggle('hidden', !(isGallery || isBp));

    const currentSpace = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId) || this.state.spaces[0];
    const spaceActiveCount = currentSpace
      ? getActiveGarmentsInSpace(this.state.garments, this.state.zones, currentSpace.id).length
      : 0;
    const headerTitle = el('closet-header-title');

    if (isBp) {
      headerTitle.textContent = '衣柜格局';
      el('closet-total-badge').textContent = `${this.state.spaces.length} CLOSETS`;
    } else if (isGallery) {
      headerTitle.textContent = this.ui.category === 'all' ? '全部单品' : getCategoryLabel(this.ui.category);
      const filteredCount = this.getFilteredGarments().length;
      el('closet-total-badge').textContent = `${String(filteredCount).padStart(2, '0')} ITEMS`;
    } else {
      headerTitle.innerHTML = '<span class="armoir-wordmark bar-size" role="img" aria-label="Armoir"></span>';
      const spLabel = currentSpace ? `${currentSpace.name} · ` : '';
      el('closet-total-badge').textContent = `${spLabel}${String(spaceActiveCount).padStart(2, '0')} ITEMS`;
    }

    if (!isBp) {
      this.ui.locateTarget = null;
    }

    if (isDoors) {
      this.renderWardrobeDoors();
    } else if (isCats) {
      el('active-filters').classList.add('hidden');
      this.renderCategoryHub(animateCatCards);
    } else if (isBp) {
      el('active-filters').classList.add('hidden');
      this.renderBlueprintView();
    } else {
      this.renderCategoryTabs();
      this.renderActiveFilterChips();
      this.renderGalleryScopeBar();
      this.renderClosetGrid();
    }
  }

  // Stage 1: Pure Closed Wardrobe Doors (No bottom space bar, no door icon above calligraphy)
  private renderWardrobeDoors(): void {
    if (!this.state.spaces.some((s) => s.id === this.ui.bpSpaceId)) {
      this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
    }
    const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);
    const activeTotal = this.state.garments.filter((g) => g.status !== 'archived').length;
    el('door-wardrobe-meta').textContent = `${String(activeTotal).padStart(2, '0')} ITEMS`;
    this.renderBlurredInteriorInto('door-interior-backdrop', space);
  }

  private openWardrobeDoors(): void {
    if (this.ui.doorsAnimating) return;
    this.ui.doorsAnimating = true;
    void triggerHaptic('medium');

    this.ui.closetViewMode = 'categories';
    el('closet-categories-view').classList.remove('hidden');
    el('closet-gallery-wrap').classList.add('hidden');
    el('closet-blueprint-view').classList.add('hidden');
    el('category-strip').classList.add('hidden');
    el('btn-close-wardrobe-doors').classList.remove('hidden');
    el('btn-back-categories').classList.add('hidden');
    el('btn-toggle-grid').classList.add('hidden');
    this.renderCategoryHub(true);

    const doorStage = el('wardrobe-door-stage');
    doorStage.classList.add('opening');

    if (this.doorAnimTimer !== null) window.clearTimeout(this.doorAnimTimer);
    this.doorAnimTimer = window.setTimeout(() => {
      this.ui.doorsAnimating = false;
      doorStage.classList.add('hidden');
      doorStage.classList.remove('opening');
      this.renderClosetViewMode(false);
    }, 790);
  }

  private closeWardrobeDoors(): void {
    if (this.ui.doorsAnimating) return;
    this.ui.doorsAnimating = true;
    void triggerHaptic('light');

    this.ui.searchOpen = false;
    el('search-bar-wrap').classList.add('hidden');

    this.renderWardrobeDoors();
    const doorStage = el('wardrobe-door-stage');
    doorStage.classList.add('opening');
    doorStage.classList.remove('hidden');
    void doorStage.offsetWidth;
    doorStage.classList.remove('opening');

    if (this.doorAnimTimer !== null) window.clearTimeout(this.doorAnimTimer);
    this.doorAnimTimer = window.setTimeout(() => {
      this.ui.doorsAnimating = false;
      this.ui.closetViewMode = 'doors';
      this.renderClosetViewMode(false);
    }, 790);
  }

  private renderBlurredInteriorInto(targetId: string, space?: ClosetSpace): void {
    const node = document.getElementById(targetId);
    if (!node || !space) return;
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    node.innerHTML = `<div class="bp-cabinet-frame" style="grid-template-columns:repeat(${cols}, 1fr);height:100%;">${this.buildClosetInteriorHtml(space, false)}</div>`;
  }

  // Stage 2: Space-Linked Category Hub (NO "全部单品" card; odd count filled by "+ 录入新单品")
  private renderCategoryHub(animateIn: boolean): void {
    if (!this.state.spaces.some((s) => s.id === this.ui.bpSpaceId)) {
      this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
    }
    const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);
    this.renderBlurredInteriorInto('cat-hub-blurred-bg', space);

    el('cat-hub-space-pills').innerHTML = this.state.spaces
      .map(
        (sp) =>
          `<button type="button" class="bp-space-pill ${sp.id === this.ui.bpSpaceId ? 'active' : ''}" data-hub-space="${escapeHtml(sp.id)}">${escapeHtml(sp.name)}</button>`
      )
      .join('');

    const spaceZoneIds = space ? getZoneIdsForSpace(this.state.zones, space.id) : new Set<string>();
    const spaceActiveGarments = space
      ? getActiveGarmentsInSpace(this.state.garments, this.state.zones, space.id)
      : [];
    const spaceArchivedCount = this.state.garments.filter(
      (g) => g.status === 'archived' && spaceZoneIds.has(g.location_id)
    ).length;

    const allValidZoneIds = new Set(this.state.zones.map((z) => z.id));
    const unassignedCount = this.state.garments.filter(
      (g) => g.status !== 'archived' && !allValidZoneIds.has(g.location_id)
    ).length;

    el('cat-hub-scope-kicker').textContent = `${space ? space.name : '当前衣柜'} · ${String(spaceActiveGarments.length).padStart(2, '0')} ITEMS`;
    el('btn-cat-hub-all-spaces').textContent =
      unassignedCount > 0 ? `含 ${unassignedCount} 件未分配 · 查看全部 →` : '查看全部衣柜 →';
    if (this.ui.closetViewMode === 'categories') {
      const spLabel = space ? `${space.name} · ` : '';
      el('closet-total-badge').textContent = `${spLabel}${String(spaceActiveGarments.length).padStart(2, '0')} ITEMS`;
    }

    const visibleCategories = CATEGORIES.filter((c) => {
      if (c.key === 'all') return false;
      return spaceActiveGarments.some((g) => g.category_l1 === c.key);
    });

    let cardsHtml = visibleCategories
      .map((cat, idx) => {
        const items = spaceActiveGarments.filter((g) => g.category_l1 === cat.key);
        const thumbsHtml = items
          .slice(0, 2)
          .map((g) => `<div class="cat-thumb-box">${this.renderGarmentVisual(g, false)}</div>`)
          .join('');
        const animStyle = animateIn ? `style="animation-delay:${Math.min(idx * 50, 340)}ms"` : '';
        const idxLabel = String(idx + 1).padStart(2, '0');
        return `
          <button type="button" class="cat-hub-card ${animateIn ? 'animate-in' : ''}" ${animStyle} data-enter-category="${escapeHtml(cat.key)}">
            <div class="cat-card-head">
              <span class="cat-card-en mono">${idxLabel} · ${escapeHtml(cat.en)}</span>
              <span class="cat-card-title serif">${escapeHtml(cat.label)}</span>
              <span class="cat-card-count mono">${items.length} 件</span>
            </div>
            <div class="cat-card-thumbs">${thumbsHtml}</div>
            <span class="cat-card-arrow">↗</span>
          </button>`;
      })
      .join('');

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

    const catGrid = el('category-cards-grid');
    catGrid.innerHTML = cardsHtml;
    this.hydrateLazyImages(catGrid);
  }

  // Stage 3: Garment Gallery & Scope Bar
  private getFilteredGarments(): Garment[] {
    return filterAndSortGarments(
      this.state.garments,
      this.state.spaces,
      this.state.zones,
      this.ui.category,
      this.ui.search,
      this.ui.filter
    );
  }

  private renderCategoryTabs(): void {
    el('category-strip').innerHTML = CATEGORIES.map(
      (cat) =>
        `<button type="button" class="cat-tab ${this.ui.category === cat.key ? 'active' : ''}" data-cat="${escapeHtml(cat.key)}">${escapeHtml(cat.label)}</button>`
    ).join('');
  }

  private renderGalleryScopeBar(): void {
    const bar = el('gallery-scope-bar');
    const f = this.ui.filter;
    if (f.locationId) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const activeSpace = this.state.spaces.find((s) => s.id === (f.spaceId || this.ui.bpSpaceId));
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

  private renderActiveFilterChips(): void {
    const wrap = el('active-filters');
    const chips: Array<{ key: string; label: string }> = [];
    const f = this.ui.filter;
    if (f.locationId) {
      chips.push({ key: 'locationId', label: `位置: ${getLocationLabel(this.state.spaces, this.state.zones, f.locationId)}` });
    }
    if (f.season) chips.push({ key: 'season', label: `季节: ${f.season}` });
    if (f.color) chips.push({ key: 'color', label: `颜色: ${f.color}` });
    if (f.status !== 'active_only') {
      const sLabel = f.status === 'all' ? '含已归档' : STATUS_LIST.find((s) => s.key === f.status)?.label || '';
      chips.push({ key: 'status', label: `状态: ${sLabel}` });
    }
    if (f.imgType !== 'all') {
      chips.push({ key: 'imgType', label: f.imgType === 'ai_only' ? '仅棚拍图' : '仅实拍原图' });
    }
    if (f.sort !== 'newest') {
      const sortMap: Record<SortMode, string> = {
        newest: '最新录入',
        price_desc: '价格从高到低',
        price_asc: '价格从低到高',
        purchase_desc: '购买时间最新'
      };
      chips.push({ key: 'sort', label: `排序: ${sortMap[f.sort]}` });
    }

    el('filter-active-dot').classList.toggle('hidden', chips.length === 0);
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

  private hydrateLazyImages(container: HTMLElement | null): void {
    if (!container) return;
    const nodes = container.querySelectorAll<HTMLImageElement>('img[data-lazy-img]');
    nodes.forEach((img) => {
      const imageId = img.dataset.lazyImg;
      if (!imageId) return;
      const preferThumb = img.dataset.lazyThumb !== '0';
      const isStudio = img.dataset.lazyStudio === '1';
      img.removeAttribute('data-lazy-img');

      void this.repo.resolveImage(imageId, preferThumb).then((dataUrl) => {
        if (!dataUrl || !img.isConnected) return;
        img.src = dataUrl;
        img.classList.remove('lazy-loading');
        if (isStudio && dataUrl.startsWith('data:image/png')) {
          img.classList.add('studio-cutout');
        }
      });
    });
  }

  private renderGarmentVisual(g: Garment, forceRaw: boolean): string {
    const useStudio = !forceRaw && g.ai_status === 'succeeded' && g.cover_mode === 'ai_studio';
    const targetImgId = (useStudio ? g.studioImageId : null) || g.originalImageId;

    if (targetImgId) {
      const cached = this.repo.getThumbCached(targetImgId);
      if (cached) {
        const isPngCutout = useStudio && cached.startsWith('data:image/png');
        return `<img class="garment-photo ${isPngCutout ? 'studio-cutout' : ''}" src="${escapeHtml(cached)}" alt="${escapeHtml(getDisplayName(g))}" />`;
      }
      return `<img class="garment-photo lazy-loading" data-lazy-img="${escapeHtml(targetImgId)}" data-lazy-thumb="1" data-lazy-studio="${useStudio ? '1' : '0'}" alt="${escapeHtml(getDisplayName(g))}" />`;
    }
    return buildGarmentSvg(g.svgKey || 'trench', !useStudio);
  }

  private renderClosetGrid(): void {
    const grid = el('garment-grid');
    const empty = el('closet-empty');
    const list = this.getFilteredGarments();

    grid.className = `garment-grid cols-${this.ui.gridCols}`;
    el('grid-mode-label').textContent = this.ui.gridCols === 2 ? '2C' : '3C';

    if (this.ui.closetViewMode === 'gallery') {
      el('closet-total-badge').textContent = `${String(list.length).padStart(2, '0')} ITEMS`;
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
          ? `<div class="developing-overlay"><span class="developing-text mono">棚拍处理中...</span></div>`
          : '';

        return `
          <button type="button" class="garment-card" data-open-detail="${escapeHtml(g.id)}">
            <div class="card-canvas">
              ${this.renderGarmentVisual(g, false)}
              <span class="card-seq-tag mono">${formatSeq(g.seq_no)}</span>
              ${aiBadge}
              ${statusFlag}
              ${developingHtml}
            </div>
            <div class="card-meta">
              <div class="card-name">${escapeHtml(getDisplayName(g))}</div>
              <div class="card-sub">
                <span class="card-loc">${escapeHtml(getLocationLabel(this.state.spaces, this.state.zones, g.location_id))}</span>
                <span class="mono card-price-val">${escapeHtml(formatPrice(g.price, g.currency))}</span>
              </div>
            </div>
          </button>`;
      })
      .join('');
    this.hydrateLazyImages(grid);
  }

  // =========================================================================
  // PHYSICAL CLOSET BLUEPRINT DIY + "找到它" LOCATE SPOTLIGHT
  // =========================================================================
  private buildClosetInteriorHtml(
    space: ClosetSpace,
    isEditMode: boolean,
    locateTarget?: { garmentId: string; zoneId: string } | null
  ): string {
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    const spaceZones = this.state.zones.filter((z) => z.spaceId === space.id);
    const hasLocate = Boolean(locateTarget && spaceZones.some((z) => z.id === locateTarget.zoneId));
    const locatedGarment = hasLocate
      ? this.state.garments.find((g) => g.id === locateTarget!.garmentId)
      : null;

    let colsHtml = '';
    for (let c = 0; c < cols; c++) {
      const colZones = spaceZones
        .filter((z) => (z.colIndex || 0) === c)
        .sort((a, b) => (a.rowOrder || 0) - (b.rowOrder || 0));

      const modsHtml = colZones
        .map((z, idx) => {
          const modMeta = MODULE_TYPES.find((m) => m.key === z.moduleType) || MODULE_TYPES[2];
          const itemsInZone = this.state.garments.filter((g) => g.location_id === z.id && g.status !== 'archived');
          const isTarget = hasLocate && locateTarget!.zoneId === z.id;
          const isDimmed = hasLocate && !isTarget;
          const dotsHtml = itemsInZone
            .slice(0, 8)
            .map((g) => {
              const clr = COLORS.find((item) => item.code === g.color_code);
              return `<span class="bp-item-dot" style="background:${clr ? clr.hex : '#9B9890'}"></span>`;
            })
            .join('');

          const locatedChip =
            isTarget && locatedGarment
              ? `<div class="bp-located-chip">
                   <span class="bp-located-dot"></span>
                   <span class="bp-located-chip-name">在这里 · ${escapeHtml(getDisplayName(locatedGarment))}</span>
                 </div>`
              : '';

          const safeZid = escapeHtml(z.id);
          const editBar = isEditMode
            ? `<div class="bp-mod-edit-bar">
                ${idx > 0 ? `<button type="button" class="bp-mod-act" data-mod-up="${safeZid}">↑</button>` : ''}
                ${idx < colZones.length - 1 ? `<button type="button" class="bp-mod-act" data-mod-down="${safeZid}">↓</button>` : ''}
                <button type="button" class="bp-mod-act" data-mod-rename="${safeZid}">✎</button>
                <button type="button" class="bp-mod-act danger" data-mod-del="${safeZid}">×</button>
              </div>`
            : '';

          return `
            <div class="bp-module ${modMeta.sizeClass} ${isTarget ? 'located-target' : ''} ${isDimmed ? 'located-dim' : ''}" data-bp-zone="${safeZid}" role="button" tabindex="0">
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

  private renderBlueprintView(): void {
    if (!this.state.spaces.some((s) => s.id === this.ui.bpSpaceId)) {
      this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
    }
    const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);

    el('bp-space-pills').innerHTML = this.state.spaces
      .map(
        (sp) =>
          `<button type="button" class="bp-space-pill ${sp.id === this.ui.bpSpaceId ? 'active' : ''}" data-bp-space="${escapeHtml(sp.id)}">${escapeHtml(sp.name)}</button>`
      )
      .join('');

    const editBtn = el('btn-bp-edit-toggle');
    editBtn.textContent = this.ui.bpEditMode ? '完成格局' : '编辑格局';
    editBtn.classList.toggle('editing', this.ui.bpEditMode);
    el('bp-edit-toolbar').classList.toggle('hidden', !this.ui.bpEditMode);

    const banner = el('bp-locate-banner');
    const activeLocate =
      !this.ui.bpEditMode &&
      this.ui.locateTarget &&
      this.state.zones.some((z) => z.id === this.ui.locateTarget!.zoneId && z.spaceId === this.ui.bpSpaceId)
        ? this.ui.locateTarget
        : null;

    if (activeLocate) {
      const targetGarment = this.state.garments.find((g) => g.id === activeLocate.garmentId);
      if (targetGarment) {
        banner.classList.remove('hidden');
        banner.innerHTML = `
          <div class="bp-locate-info">
            <div class="bp-locate-thumb">${this.renderGarmentVisual(targetGarment, false)}</div>
            <div class="bp-locate-text">
              <div class="bp-locate-title">${escapeHtml(getDisplayName(targetGarment))}</div>
              <div class="bp-locate-sub">位于：${escapeHtml(getLocationLabel(this.state.spaces, this.state.zones, activeLocate.zoneId))}</div>
            </div>
          </div>
          <div class="bp-locate-ops">
            <button type="button" class="bp-mini-btn" id="btn-locate-back-detail">返回吊牌</button>
            <button type="button" class="text-btn" id="btn-clear-locate" aria-label="关闭定位">×</button>
          </div>
        `;
        el('btn-locate-back-detail').addEventListener('click', () => this.openDetailModal(targetGarment.id));
        el('btn-clear-locate').addEventListener('click', () => {
          this.ui.locateTarget = null;
          this.renderBlueprintView();
        });
        this.hydrateLazyImages(banner);
      } else {
        banner.classList.add('hidden');
      }
    } else {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }

    el('bp-mode-hint').textContent = this.ui.bpEditMode
      ? '编辑中：可调整列数、增删模块或调整分区顺序。修改后将同步更新门后内景。'
      : activeLocate
        ? '已为你高亮标记该单品所在衣柜区域，点击该区域可查看同区全部单品。'
        : '点击任意衣柜分区，即可查看并筛选存放其中的衣物。';

    if (!space) return;
    const cols = Math.max(1, Math.min(4, space.columns || 2));
    document.querySelectorAll<HTMLButtonElement>('#bp-col-pills .bp-col-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.cols) === cols);
    });

    const frame = el('bp-cabinet-grid');
    frame.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    frame.innerHTML = this.buildClosetInteriorHtml(space, this.ui.bpEditMode, activeLocate);

    if (activeLocate) {
      const targetEl = frame.querySelector('.bp-module.located-target');
      if (targetEl) {
        targetEl.classList.add('locate-pulsing');
        if (this.pulseTimer !== null) window.clearTimeout(this.pulseTimer);
        this.pulseTimer = window.setTimeout(() => targetEl.classList.remove('locate-pulsing'), 3000);
        window.setTimeout(() => targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      }
    }
  }

  // =========================================================================
  // PROFILE, LEDGER, VISUAL STYLE DIY, BACKUP & API SETTINGS
  // =========================================================================
  private renderProfileStats(): void {
    const ledger = computeWardrobeLedger(this.state.garments);
    const active = this.state.garments.filter((g) => g.status !== 'archived');

    el('stat-active-count').textContent = String(ledger.activeCount);
    el('stat-total-value').textContent = `${ledger.hasMixedCurrencies ? '≈¥' : '¥'}${ledger.estimatedCnyTotal.toLocaleString()}`;
    el('stat-archived-count').textContent = String(ledger.archivedCount);

    const avgPrice = ledger.activeCount > 0 ? Math.round(ledger.estimatedCnyTotal / ledger.activeCount) : 0;
    const avgEl = document.getElementById('stat-avg-price');
    if (avgEl) avgEl.textContent = `均价 ${ledger.hasMixedCurrencies ? '≈¥' : '¥'}${avgPrice.toLocaleString()}/件`;

    const spaceSummaryEl = document.getElementById('stat-space-summary');
    if (spaceSummaryEl) spaceSummaryEl.textContent = `${this.state.spaces.length}柜·${this.state.zones.length}区`;

    const now = new Date();
    el('ledger-date').textContent = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`;

    const storage = this.repo.getStorageSummary();
    el('storage-usage-badge').textContent = `${storage.imageCount} 图 · ${storage.approxMB} MB`;

    const dna = buildWardrobeColorDna(active);
    const dnaBar = document.getElementById('wardrobe-color-dna');
    if (dnaBar) dnaBar.innerHTML = dna.barHtml;
    const dnaText = document.getElementById('wardrobe-color-dna-text');
    if (dnaText) dnaText.textContent = dna.summaryText;

    const catStats = computeCategoryStats(active);
    const catTypesEl = document.getElementById('stat-category-total-types');
    if (catTypesEl) catTypesEl.textContent = `共 ${catStats.length} 类`;

    const donutEl = document.getElementById('stat-category-donut');
    if (donutEl) donutEl.innerHTML = buildCategoryDonutHtml(catStats, active.length);
    el('stat-category-bars').innerHTML = buildCategoryBarsHtml(catStats);

    el('stat-location-list').innerHTML = buildSpatialGroupsHtml(this.state.spaces, this.state.zones, active);

    this.updateBentoConsoleMeta();
    this.renderVisualStylesList();
  }

  private updateBentoConsoleMeta(): void {
    const bpMeta = document.getElementById('bento-blueprint-meta');
    if (bpMeta) bpMeta.textContent = `${this.state.spaces.length} 柜 · ${this.state.zones.length} 分区`;

    const activeStyle =
      this.state.visualStyles.find((s) => s.id === this.state.activeStyleId) || BUILTIN_VISUAL_STYLES[0];
    const styleMeta = document.getElementById('bento-style-meta');
    if (styleMeta) styleMeta.textContent = `当前：${shortThemeLabel(activeStyle.name)}`;
    const styleSwatches = document.getElementById('bento-style-swatches');
    if (styleSwatches) {
      styleSwatches.innerHTML = `
        <span style="background:${sanitizeHexColor(activeStyle.bg_paper, '#FFFFFF')}"></span>
        <span style="background:${sanitizeHexColor(activeStyle.bg_card, '#F4F6F8')}"></span>
        <span style="background:${sanitizeHexColor(activeStyle.accent_color, '#23436B')}"></span>
      `;
    }

    const hasCloud = Boolean(
      (this.state.settings.cutoutEndpoint || '').trim() || (this.state.settings.visionEndpoint || '').trim()
    );
    const studioMeta = document.getElementById('bento-studio-meta');
    if (studioMeta) studioMeta.textContent = hasCloud ? '云端代理已连' : '离线本地引擎';
    const studioDot = document.getElementById('bento-studio-dot');
    if (studioDot) studioDot.classList.toggle('is-cloud', hasCloud);
  }

  private renderVisualStylesList(): void {
    el('visual-style-list').innerHTML = buildThemeWallHtml(this.state.visualStyles, this.state.activeStyleId);
    this.updateBentoConsoleMeta();
  }

  private openStyleStudio(styleId: string | null): void {
    if (styleId) {
      const existing = this.state.visualStyles.find((s) => s.id === styleId);
      this.ui.styleDraft = existing ? structuredClone(existing) : null;
    }
    if (!this.ui.styleDraft || !styleId) {
      const base =
        this.state.visualStyles.find((s) => s.id === this.state.activeStyleId) || BUILTIN_VISUAL_STYLES[0];
      this.ui.styleDraft = {
        ...structuredClone(base),
        id: '',
        name: `我的样式 ${this.state.visualStyles.filter((s) => !s.is_builtin).length + 1}`,
        is_builtin: false
      };
    }

    el('style-studio-title').textContent = this.ui.styleDraft.id ? '编辑视觉样式' : '新建视觉样式';
    el<HTMLInputElement>('st-name').value = this.ui.styleDraft.name;
    el<HTMLInputElement>('st-bg-paper').value = this.ui.styleDraft.bg_paper;
    el<HTMLInputElement>('st-bg-card').value = this.ui.styleDraft.bg_card;
    el<HTMLInputElement>('st-accent').value = this.ui.styleDraft.accent_color;
    el<HTMLInputElement>('st-show-seq').checked = Boolean(this.ui.styleDraft.show_seq);
    el<HTMLInputElement>('st-show-price').checked = Boolean(this.ui.styleDraft.show_price);
    el<HTMLInputElement>('st-show-loc').checked = Boolean(this.ui.styleDraft.show_location);

    this.renderStyleStudioControls();
    this.renderStyleLivePreview();
    el('modal-style-studio').classList.remove('hidden');
  }

  private renderStyleStudioControls(): void {
    const d = this.ui.styleDraft;
    if (!d) return;

    el('st-paper-presets').innerHTML = STYLE_PAPER_PRESETS.map(
      (hex) =>
        `<button type="button" class="color-dot-btn ${d.bg_paper.toUpperCase() === hex ? 'active' : ''}" data-st-paper="${hex}" style="background:${hex}"></button>`
    ).join('');

    el('st-card-presets').innerHTML = STYLE_CARD_PRESETS.map(
      (hex) =>
        `<button type="button" class="color-dot-btn ${d.bg_card.toUpperCase() === hex ? 'active' : ''}" data-st-card="${hex}" style="background:${hex}"></button>`
    ).join('');

    el('st-accent-presets').innerHTML = STYLE_ACCENT_PRESETS.map(
      (hex) =>
        `<button type="button" class="color-dot-btn ${d.accent_color.toUpperCase() === hex ? 'active' : ''}" data-st-accent="${hex}" style="background:${hex}"></button>`
    ).join('');

    const borders: Array<{ key: VisualStyle['border_style']; label: string }> = [
      { key: 'solid', label: '1px细线' },
      { key: 'none', label: '无边框' },
      { key: 'dashed', label: '胶片虚线' }
    ];
    el('st-border-pills').innerHTML = borders
      .map(
        (b) =>
          `<button type="button" class="choice-pill ${d.border_style === b.key ? 'active' : ''}" data-st-border="${b.key}">${b.label}</button>`
      )
      .join('');

    const radii = [
      { val: 0, label: '0px' },
      { val: 6, label: '6px' },
      { val: 8, label: '8px' },
      { val: 14, label: '14px' }
    ];
    el('st-radius-pills').innerHTML = radii
      .map(
        (r) =>
          `<button type="button" class="choice-pill ${Number(d.card_radius) === r.val ? 'active' : ''}" data-st-radius="${r.val}">${r.label}</button>`
      )
      .join('');
  }

  private renderStyleLivePreview(): void {
    const d = this.ui.styleDraft;
    if (!d) return;
    const stage = el('style-live-preview');
    const dark = isDarkHex(d.bg_paper);
    const line = dark ? '#2B333E' : '#E5E9EE';

    stage.style.background = d.bg_paper;
    stage.style.borderColor = line;
    stage.innerHTML = buildStyleLivePreviewHtml(d);
  }

  private saveStyleStudio(): void {
    const d = this.ui.styleDraft;
    if (!d) return;
    d.name = el<HTMLInputElement>('st-name').value.trim() || '自定义样式';
    if (d.id) {
      const idx = this.state.visualStyles.findIndex((s) => s.id === d.id);
      if (idx >= 0) this.state.visualStyles[idx] = d;
    } else {
      d.id = `vs_${Date.now()}`;
      this.state.visualStyles.push(d);
    }
    this.state.activeStyleId = d.id;
    this.persist();
    this.applyActiveTheme(d);
    el('modal-style-studio').classList.add('hidden');
    this.renderVisualStylesList();
    this.showToast(`已保存并应用「${d.name}」`);
  }

  // =========================================================================
  // CAPTURE -> DIRECT ENTRY FORM & ZERO-HALLUCINATION STUDIO PIPELINE
  // =========================================================================
  private openCaptureModal(): void {
    this.ui.captureQueue = [];
    this.ui.captureIndex = 0;
    this.ui.isNewCaptureEntry = false;
    this.ui.captureAiStyle = this.state.settings.defaultStudioMode || 'true_cutout';
    this.renderCameraSamples();
    el('modal-capture').classList.remove('hidden');
  }

  private renderCameraSamples(): void {
    const cur = DEMO_CAMERA_SAMPLES.find((s) => s.id === this.ui.selectedSampleId) || DEMO_CAMERA_SAMPLES[0];
    el('vf-preview-subject').innerHTML = buildGarmentSvg(cur.svgKey, true);
    el('sample-shot-pills').innerHTML = DEMO_CAMERA_SAMPLES.map(
      (s) =>
        `<button type="button" class="sample-pill ${s.id === cur.id ? 'active' : ''}" data-sample-id="${escapeHtml(s.id)}">${escapeHtml(s.label)}</button>`
    ).join('');
  }

  private flashShutter(): void {
    const flash = el('shutter-flash');
    flash.classList.remove('flash-active');
    void flash.offsetWidth;
    flash.classList.add('flash-active');
    void triggerHaptic('medium');
  }

  private async triggerRealCamera(): Promise<void> {
    if (isNativeMobile()) {
      try {
        const dataUrl = await captureNativeCameraPhoto();
        if (!dataUrl) return;
        this.flashShutter();
        const compressed = await compressPhotoDataUrl(dataUrl);
        this.ui.captureQueue = [{ photoDataUrl: compressed, aiGuess: null }];
        this.ui.captureIndex = 0;
        this.openNewCaptureEntryModal();
      } catch {
        this.showToast('相机拍照已取消或未授权相机权限');
      }
      return;
    }
    el<HTMLInputElement>('camera-file-input').click();
  }

  private async triggerRealAlbumPicker(): Promise<void> {
    if (isNativeMobile()) {
      try {
        const photos = await pickNativeGalleryPhotos(9);
        if (!photos || photos.length === 0) return;
        const compressed: CaptureQueueItem[] = [];
        for (const p of photos.slice(0, 9)) {
          compressed.push({ photoDataUrl: await compressPhotoDataUrl(p), aiGuess: null });
        }
        this.ui.captureQueue = compressed;
        this.ui.captureIndex = 0;
        this.openNewCaptureEntryModal();
      } catch {
        this.showToast('未选择照片或未授权相册权限');
      }
      return;
    }
    el<HTMLInputElement>('album-file-input').click();
  }

  private async handleWebFileInputs(fileList: FileList | null): Promise<void> {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).slice(0, 9);
    if (fileList.length > 9) this.showToast('单次最多导入 9 张，已截取前 9 张');

    const queue: CaptureQueueItem[] = [];
    for (const file of files) {
      const rawUrl = await blobToDataUrl(file);
      const compressed = await compressPhotoDataUrl(rawUrl);
      queue.push({ photoDataUrl: compressed, aiGuess: null });
    }
    this.ui.captureQueue = queue;
    this.ui.captureIndex = 0;
    this.openNewCaptureEntryModal();
  }

  private handleDemoSampleCapture(): void {
    this.flashShutter();
    const cur = DEMO_CAMERA_SAMPLES.find((s) => s.id === this.ui.selectedSampleId) || DEMO_CAMERA_SAMPLES[0];
    this.ui.captureQueue = [{ svgKey: cur.svgKey, photoDataUrl: null, aiGuess: structuredClone(cur.aiGuess) }];
    this.ui.captureIndex = 0;
    window.setTimeout(() => {
      this.openNewCaptureEntryModal();
    }, 140);
  }

  /**
   * Immediately jumps from Camera/Album straight into the Information Entry Screen (#modal-edit)
   * with an unsaved in-memory draft (zero orphan data if cancelled) and live non-overwriting auto-prefill.
   */
  private openNewCaptureEntryModal(): void {
    const item = this.ui.captureQueue[this.ui.captureIndex];
    if (!item) return;

    el('modal-capture').classList.add('hidden');
    this.ui.isNewCaptureEntry = true;
    this.ui.editingId = null;

    const defaultZone = this.state.zones.find((z) => z.spaceId === this.ui.bpSpaceId) || this.state.zones[0];
    this.ui.editingDraft = {
      id: `draft_${Date.now()}`,
      seq_no: this.state.nextSeq,
      name: '',
      category_l1: 'other',
      category_l2: '',
      color_code: '',
      seasons: [],
      purchased_at: new Date().toISOString().slice(0, 10),
      price: null,
      currency: 'CNY',
      purchase_location: '',
      brand: '',
      size: '',
      location_id: defaultZone ? defaultZone.id : '',
      status: 'in_closet',
      notes: '',
      tags: [],
      svgKey: item.svgKey,
      originalImageId: null,
      studioImageId: null,
      hasOriginal: true,
      ai_status: this.ui.captureAiEnabled ? 'generating' : 'unprocessed',
      ai_style: this.ui.captureAiStyle,
      cover_mode: this.ui.captureAiEnabled ? 'ai_studio' : 'original',
      ai_prefilled_fields: [],
      manual_touched_fields: [],
      created_at: Date.now()
    };

    const total = this.ui.captureQueue.length;
    const hasMore = this.ui.captureIndex < total - 1;
    el('btn-cancel-edit').textContent = '← 重拍';
    el('edit-modal-title').textContent =
      total > 1 ? `录入单品信息 (${this.ui.captureIndex + 1}/${total})` : '录入单品信息';
    el('btn-submit-edit').textContent = hasMore ? '存并录下一件' : '保存入库';
    el('btn-save-new-primary').textContent = hasMore ? `保存并录下一件 (${this.ui.captureIndex + 2}/${total})` : '保存入库';

    // Show & populate top captured photo + zero-hallucination studio toggle banner
    el('edit-capture-banner').classList.remove('hidden');
    el('edit-capture-footer').classList.remove('hidden');
    el('edit-capture-thumb').innerHTML = item.photoDataUrl
      ? `<img src="${item.photoDataUrl}" alt="刚拍摄的衣物" />`
      : buildGarmentSvg(item.svgKey || 'trench', true);

    el<HTMLInputElement>('edit-toggle-studio').checked = this.ui.captureAiEnabled;
    el('edit-studio-style-pills').classList.toggle('hidden', !this.ui.captureAiEnabled);
    document.querySelectorAll<HTMLButtonElement>('#edit-studio-style-pills .style-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.style === this.ui.captureAiStyle);
    });
    el('edit-prefill-text').textContent = '自动识别主色与季节中，随时可直接手填';

    this.populateEditFormInputs(this.ui.editingDraft);
    el('modal-edit').classList.remove('hidden');
    el('edit-form').scrollTop = 0;

    // Kick off non-overwriting async prefill directly on the live entry draft
    const token = ++this.captureDraftToken;
    void this.prefillCaptureDraftAsync(token, item);
  }

  private async prefillCaptureDraftAsync(token: number, item: CaptureQueueItem): Promise<void> {
    try {
      const guess = item.photoDataUrl
        ? await analyzeGarmentAutoPrefill(item.photoDataUrl, this.state.settings)
        : item.aiGuess;

      if (token !== this.captureDraftToken || !this.ui.isNewCaptureEntry || !this.ui.editingDraft) {
        return;
      }
      if (guess) {
        applyNonOverwritePrefill(this.ui.editingDraft, guess);
        this.syncEditFormWithAsyncPrefill(this.ui.editingDraft);
        el('edit-prefill-text').textContent = '已自动预填主色与参考项，绝不覆盖你的手动输入';
      } else {
        el('edit-prefill-text').textContent = '可按需填写吊牌信息，或留空直接保存入库';
      }
    } catch {
      if (token === this.captureDraftToken && this.ui.isNewCaptureEntry) {
        el('edit-prefill-text').textContent = '可按需填写吊牌信息，或留空直接保存入库';
      }
    }
  }

  private async commitNewCaptureFromEntryForm(continueShooting: boolean): Promise<void> {
    if (this.isSavingCapture) return;
    const item = this.ui.captureQueue[this.ui.captureIndex];
    const d = this.ui.editingDraft;
    if (!item || !d) return;

    this.isSavingCapture = true;
    try {
      const enableStudio = this.ui.captureAiEnabled;
      const seqNo = this.state.nextSeq++;
      const garmentId = `g_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      let originalImageId: string | null = null;
      if (item.photoDataUrl) {
        originalImageId = `img_orig_${garmentId}`;
        await this.repo.saveImage(originalImageId, item.photoDataUrl);
      }

      const formValues = this.readEditFormValues(d);
      const newGarment: Garment = {
        ...d,
        ...formValues,
        id: garmentId,
        seq_no: seqNo,
        svgKey: item.svgKey,
        originalImageId,
        studioImageId: null,
        hasOriginal: true,
        ai_status: enableStudio ? 'generating' : 'unprocessed',
        ai_style: this.ui.captureAiStyle,
        cover_mode: enableStudio ? 'ai_studio' : 'original',
        created_at: Date.now()
      };

      this.state.garments.unshift(newGarment);
      this.persist();
      void triggerHaptic('success');

      // Run zero-hallucination studio cutout & lighting in background
      if (enableStudio) {
        void this.runAsyncStudioOnlyPipeline(garmentId, item.photoDataUrl, this.ui.captureAiStyle);
      }

      // If batch-importing multiple album photos, advance directly to the next photo's entry form
      if (!continueShooting && this.ui.captureIndex < this.ui.captureQueue.length - 1) {
        this.ui.captureIndex++;
        this.openNewCaptureEntryModal();
        this.showToast(`已保存 ${formatSeq(newGarment.seq_no)}，继续录入下一张`);
        return;
      }

      this.ui.isNewCaptureEntry = false;
      this.ui.editingDraft = null;
      el('modal-edit').classList.add('hidden');

      if (continueShooting) {
        this.openCaptureModal();
        this.showToast(`已保存 ${formatSeq(newGarment.seq_no)}，请拍摄下一件`);
        return;
      }

      // Navigate cleanly to the garment's closet gallery
      const savedZone = this.state.zones.find((z) => z.id === newGarment.location_id);
      if (savedZone) this.ui.bpSpaceId = savedZone.spaceId;
      this.ui.category = 'all';
      this.ui.filter.locationId = '';
      this.ui.filter.spaceId = this.ui.bpSpaceId || '';
      this.ui.closetViewMode = 'gallery';
      this.switchTab('closet');
      this.showToast(
        enableStudio
          ? `已入库 ${formatSeq(newGarment.seq_no)}，零幻觉棚拍后台处理中...`
          : `已成功入库 ${formatSeq(newGarment.seq_no)}`
      );
    } finally {
      this.isSavingCapture = false;
    }
  }

  private async runAsyncStudioOnlyPipeline(
    garmentId: string,
    rawDataUrl: string | null,
    styleMode: StudioStyleMode
  ): Promise<void> {
    try {
      let studioImageId: string | null = null;
      if (rawDataUrl) {
        const result = await processStudioImage(rawDataUrl, styleMode, this.state.settings);
        studioImageId = `img_studio_${garmentId}`;
        await this.repo.saveImage(studioImageId, result.dataUrl);
      } else {
        await new Promise((r) => window.setTimeout(r, 900));
      }

      const target = this.state.garments.find((g) => g.id === garmentId);
      if (!target) return;
      target.studioImageId = studioImageId;
      target.ai_status = 'succeeded';
      target.cover_mode = 'ai_studio';
      this.persist();
      this.refreshLiveGarmentViews(garmentId, target);
      this.showToast(`${formatSeq(target.seq_no)} 零幻觉棚拍图已生成`);
    } catch {
      const target = this.state.garments.find((g) => g.id === garmentId);
      if (target) {
        target.ai_status = 'failed';
        target.cover_mode = 'original';
        this.persist();
        this.refreshLiveGarmentViews(garmentId, target);
        this.showToast('棚拍处理失败，已保留原始实拍图');
      }
    }
  }

  private refreshLiveGarmentViews(garmentId: string, target: Garment): void {
    if (this.ui.tab === 'closet' && this.ui.closetViewMode === 'gallery') this.renderClosetGrid();
    if (this.ui.tab === 'closet' && this.ui.closetViewMode === 'categories') this.renderCategoryHub(false);
    if (this.ui.detailId === garmentId) this.renderDetailModal();
    if (this.ui.editingId === garmentId && !el('modal-edit').classList.contains('hidden')) {
      this.syncEditFormWithAsyncPrefill(target);
    }
  }

  // =========================================================================
  // GARMENT DETAIL (PAPER HANGTAG), BEFORE/AFTER SLIDER & LOCATE
  // =========================================================================
  private openDetailModal(garmentId: string): void {
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    this.ui.detailId = garmentId;
    this.ui.detailViewMode =
      g.ai_status === 'succeeded' ? 'ai' : g.cover_mode === 'ai_studio' && !g.hasOriginal ? 'ai' : 'original';
    this.ui.comparePercent = 52;
    this.renderDetailModal();
    el('modal-detail').classList.remove('hidden');
  }

  private closeDetailModal(): void {
    this.ui.detailId = null;
    el('modal-detail').classList.add('hidden');
  }

  private renderDetailImgNode(g: Garment, isRaw: boolean): string {
    const targetImgId = isRaw ? g.originalImageId : g.studioImageId || g.originalImageId;
    if (targetImgId) {
      const fullSrc = this.repo.getCachedImage(targetImgId);
      if (fullSrc) {
        const isCutout = !isRaw && fullSrc.startsWith('data:image/png');
        return `<img class="${isRaw ? 'raw-photo' : 'studio-photo'} ${isCutout ? 'studio-cutout' : ''}" src="${escapeHtml(fullSrc)}" alt="${escapeHtml(getDisplayName(g))}" />`;
      }
      const previewThumb = this.repo.getThumbCached(targetImgId);
      const isThumbCutout = Boolean(previewThumb && !isRaw && previewThumb.startsWith('data:image/png'));
      return `<img class="${isRaw ? 'raw-photo' : 'studio-photo'} ${isThumbCutout ? 'studio-cutout' : ''} ${previewThumb ? '' : 'lazy-loading'}" ${previewThumb ? `src="${escapeHtml(previewThumb)}"` : ''} data-lazy-img="${escapeHtml(targetImgId)}" data-lazy-thumb="0" data-lazy-studio="${!isRaw ? '1' : '0'}" alt="${escapeHtml(getDisplayName(g))}" />`;
    }
    return buildGarmentSvg(g.svgKey || 'trench', isRaw);
  }

  private renderDetailCanvas(): void {
    const g = this.state.garments.find((item) => item.id === this.ui.detailId);
    if (!g) return;
    const box = el('detail-canvas-box');
    const canCompare = g.ai_status === 'succeeded' && g.hasOriginal;

    if (!canCompare || this.ui.detailViewMode === 'ai') {
      const showStudio = g.ai_status === 'succeeded';
      box.innerHTML = `<div class="compare-layer">${this.renderDetailImgNode(g, !showStudio)}</div>`;
    } else if (this.ui.detailViewMode === 'original') {
      box.innerHTML = `<div class="compare-layer raw-layer">${this.renderDetailImgNode(g, true)}</div>`;
    } else {
      const pct = this.ui.comparePercent;
      box.innerHTML = `
        <div class="compare-layer raw-layer">
          ${this.renderDetailImgNode(g, true)}
          <span class="compare-label left mono">实拍原图</span>
        </div>
        <div class="compare-layer" id="compare-after-layer" style="clip-path: inset(0 0 0 ${pct}%);">
          ${this.renderDetailImgNode(g, false)}
          <span class="compare-label right mono">棚拍 · ${escapeHtml(STUDIO_MODES[g.ai_style]?.label || '纯净去背')}</span>
        </div>
        <div class="compare-handle" id="compare-handle" style="left:${pct}%;">
          <div class="compare-knob mono">↔</div>
        </div>
      `;
      this.bindCompareSliderDrag();
    }

    this.hydrateLazyImages(box);

    document.querySelectorAll<HTMLButtonElement>('#detail-view-switch .seg-btn').forEach((btn) => {
      const m = btn.dataset.mode;
      const disabled = !canCompare && (m === 'compare' || (m === 'original' && !g.hasOriginal));
      btn.disabled = disabled;
      btn.style.opacity = disabled ? '0.4' : '1';
      btn.classList.toggle('active', this.ui.detailViewMode === m);
    });

    el('btn-purge-original').classList.toggle('hidden', !(g.ai_status === 'succeeded' && g.hasOriginal));
  }

  private bindCompareSliderDrag(): void {
    const box = document.getElementById('detail-canvas-box');
    const handle = document.getElementById('compare-handle');
    const afterLayer = document.getElementById('compare-after-layer');
    if (!box || !handle || !afterLayer) return;

    let dragging = false;
    const updatePos = (clientX: number) => {
      const rect = box.getBoundingClientRect();
      const rawPct = ((clientX - rect.left) / rect.width) * 100;
      const pct = Math.max(5, Math.min(95, rawPct));
      this.ui.comparePercent = pct;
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

  private renderDetailModal(): void {
    const g = this.state.garments.find((item) => item.id === this.ui.detailId);
    if (!g) return;
    el('detail-seq-header').textContent = formatSeq(g.seq_no);
    this.renderDetailCanvas();

    const statusLabel = STATUS_LIST.find((s) => s.key === g.status)?.label || '在柜中';
    const seasonsText = Array.isArray(g.seasons) && g.seasons.length ? g.seasons.join(' / ') : '未设定';
    const brandSize = [g.brand, g.size].filter(Boolean).join(' · ') || '—';
    const tagsHtml =
      Array.isArray(g.tags) && g.tags.length
        ? g.tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')
        : '<span class="muted-xs">暂无标签</span>';

    const canRestyle = Boolean(g.hasOriginal || g.svgKey);
    const styleActionLabel = !canRestyle
      ? '原图已销毁（不可重算）'
      : g.ai_status === 'succeeded'
        ? '切换棚拍模式重算'
        : '生成零幻觉棚拍图';

    el('detail-hangtag-card').innerHTML = `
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
        <div class="ht-row clickable" id="btn-detail-quick-loc"><span class="ht-key">衣橱位置</span><span class="ht-val">${escapeHtml(getLocationLabel(this.state.spaces, this.state.zones, g.location_id))} ▸</span></div>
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
        <button type="button" class="btn-outline" id="btn-detail-restyle" ${canRestyle ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}>${styleActionLabel}</button>
        <button type="button" class="btn-danger-outline" id="btn-detail-delete">删除单品</button>
      </div>
    `;

    el('btn-detail-locate').addEventListener('click', () => this.locateGarmentInCloset(g.id));
    el('btn-detail-quick-loc').addEventListener('click', () => this.openQuickLocModal(g.id));
    el('btn-detail-restyle').addEventListener('click', () => void this.cycleRestyleDetail(g.id));
    el('btn-detail-delete').addEventListener('click', () => void this.deleteGarment(g.id));
  }

  private locateGarmentInCloset(garmentId: string): void {
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    const zone = this.state.zones.find((z) => z.id === g.location_id);
    if (!zone) {
      this.showToast('该单品尚未设置衣橱位置，请先指定存放区域');
      this.openQuickLocModal(g.id);
      return;
    }

    void triggerHaptic('medium');
    this.ui.bpSpaceId = zone.spaceId;
    this.ui.bpEditMode = false;
    this.ui.locateTarget = { garmentId: g.id, zoneId: zone.id };
    this.closeDetailModal();
    this.ui.closetViewMode = 'blueprint';
    this.switchTab('closet');
    this.showToast(`已定位至：${getLocationLabel(this.state.spaces, this.state.zones, zone.id)}`);
  }

  private async cycleRestyleDetail(garmentId: string): Promise<void> {
    if (this.restylingGarmentIds.has(garmentId)) return;
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    if (!g.hasOriginal && !g.svgKey) {
      this.showToast('已删除实拍原图，无法基于原图重新计算棚拍效果');
      return;
    }
    this.restylingGarmentIds.add(garmentId);
    const order: StudioStyleMode[] = ['true_cutout', 'studio_light', 'flat_lay'];
    const nextStyle =
      g.ai_status === 'succeeded'
        ? order[(order.indexOf(g.ai_style) + 1) % order.length]
        : 'true_cutout';

    g.ai_style = nextStyle;
    g.ai_status = 'generating';
    g.cover_mode = 'ai_studio';
    this.persist();
    this.renderClosetGrid();
    this.renderDetailModal();
    this.showToast(`正在以「${STUDIO_MODES[nextStyle].label}」重新处理...`);

    try {
      const rawSrc = await this.repo.resolveImage(g.originalImageId, false);
      if (rawSrc) {
        const res = await processStudioImage(rawSrc, nextStyle, this.state.settings);
        const studioId = g.studioImageId || `img_studio_${g.id}`;
        await this.repo.saveImage(studioId, res.dataUrl);
        g.studioImageId = studioId;
      } else {
        await new Promise((r) => window.setTimeout(r, 700));
      }
      g.ai_status = 'succeeded';
      this.persist();
      this.renderClosetGrid();
      if (this.ui.detailId === garmentId) {
        this.ui.detailViewMode = 'ai';
        this.renderDetailModal();
      }
      this.showToast(`已切换为「${STUDIO_MODES[nextStyle].label}」`);
    } catch {
      g.ai_status = 'failed';
      this.persist();
      this.renderDetailModal();
      this.showToast('处理失败，已保留原图');
    } finally {
      this.restylingGarmentIds.delete(garmentId);
    }
  }

  private async deleteGarment(garmentId: string): Promise<void> {
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    const ok = await this.appConfirm(
      '删除单品档案',
      `确定删除 ${formatSeq(g.seq_no)}「${getDisplayName(g)}」吗？删除后无法恢复。`,
      '删除',
      true
    );
    if (!ok) return;

    await this.repo.deleteImage(g.originalImageId);
    await this.repo.deleteImage(g.studioImageId);
    this.state.garments = this.state.garments.filter((item) => item.id !== garmentId);
    this.persist();
    this.closeDetailModal();
    this.renderClosetViewMode(false);
    this.showToast('已删除单品档案');
  }

  // =========================================================================
  // EDIT HANGTAG MODAL (Unified with New-Capture Entry Mode)
  // =========================================================================
  private openEditModal(garmentId: string): void {
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    this.ui.isNewCaptureEntry = false;
    this.ui.editingId = garmentId;
    this.ui.editingDraft = structuredClone(g);
    this.ui.editingDraft.manual_touched_fields = this.ui.editingDraft.manual_touched_fields || [];

    el('btn-cancel-edit').textContent = '取消';
    el('edit-modal-title').textContent = `${formatSeq(g.seq_no)} · 编辑吊牌`;
    el('btn-submit-edit').textContent = '保存';
    el('edit-capture-banner').classList.add('hidden');
    el('edit-capture-footer').classList.add('hidden');

    this.populateEditFormInputs(this.ui.editingDraft);
    el('modal-edit').classList.remove('hidden');
  }

  private populateEditFormInputs(draft: Garment): void {
    el<HTMLInputElement>('f-name').value = draft.name || '';
    el<HTMLInputElement>('f-cat2').value = draft.category_l2 || '';
    el<HTMLInputElement>('f-size').value = draft.size || '';
    el<HTMLInputElement>('f-purchased-at').value = draft.purchased_at || '';
    el<HTMLInputElement>('f-price').value = draft.price != null ? String(draft.price) : '';
    el<HTMLSelectElement>('f-currency').value = draft.currency || 'CNY';
    el<HTMLInputElement>('f-purchase-location').value = draft.purchase_location || '';
    el<HTMLInputElement>('f-brand').value = draft.brand || '';
    el<HTMLTextAreaElement>('f-notes').value = draft.notes || '';
    el<HTMLInputElement>('f-tags').value = (draft.tags || []).join(' ');

    this.renderEditFormPills();
    this.renderEditLocationSelects(draft.location_id);
    this.renderPurchaseLocSuggestions();
    this.updateAiBadgesInEditForm();
  }

  private readEditFormValues(d: Garment) {
    const priceStr = el<HTMLInputElement>('f-price').value.trim();
    const rawTags = el<HTMLInputElement>('f-tags').value.trim();
    const tags = rawTags
      ? rawTags
          .split(/[\s,，]+/)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
          .filter((t) => t.length > 1)
          .slice(0, 8)
      : [];

    let parsedPrice: number | null = null;
    if (priceStr !== '') {
      const num = Number(priceStr);
      parsedPrice = Number.isFinite(num) ? Math.max(0, num) : null;
    }

    return {
      name: el<HTMLInputElement>('f-name').value.trim(),
      category_l1: d.category_l1,
      category_l2: el<HTMLInputElement>('f-cat2').value.trim(),
      size: el<HTMLInputElement>('f-size').value.trim(),
      color_code: d.color_code,
      seasons: d.seasons || [],
      purchased_at: el<HTMLInputElement>('f-purchased-at').value.trim(),
      price: parsedPrice,
      currency: el<HTMLSelectElement>('f-currency').value as CurrencyCode,
      purchase_location: el<HTMLInputElement>('f-purchase-location').value.trim(),
      brand: el<HTMLInputElement>('f-brand').value.trim(),
      location_id: el<HTMLSelectElement>('f-loc-zone').value,
      status: d.status,
      notes: el<HTMLTextAreaElement>('f-notes').value.trim(),
      tags,
      ai_prefilled_fields: d.ai_prefilled_fields || [],
      manual_touched_fields: d.manual_touched_fields || []
    };
  }

  private markFieldTouched(field: PrefillFieldKey): void {
    const d = this.ui.editingDraft;
    if (!d) return;
    d.manual_touched_fields = d.manual_touched_fields || [];
    if (!d.manual_touched_fields.includes(field)) d.manual_touched_fields.push(field);
    d.ai_prefilled_fields = (d.ai_prefilled_fields || []).filter((f) => f !== field);

    const live = this.state.garments.find((g) => g.id === this.ui.editingId);
    if (live) {
      live.manual_touched_fields = live.manual_touched_fields || [];
      if (!live.manual_touched_fields.includes(field)) live.manual_touched_fields.push(field);
    }
    this.updateAiBadgesInEditForm();
  }

  private syncEditFormWithAsyncPrefill(liveGarment: Garment): void {
    const d = this.ui.editingDraft;
    if (!d) return;
    const touched = new Set<PrefillFieldKey>(d.manual_touched_fields || []);
    const nameInput = el<HTMLInputElement>('f-name');
    const cat2Input = el<HTMLInputElement>('f-cat2');
    if (!touched.has('name') && !nameInput.value.trim() && liveGarment.name) {
      d.name = liveGarment.name;
      nameInput.value = d.name;
    }
    if (!touched.has('category_l1') && d.category_l1 === 'other' && liveGarment.category_l1) {
      d.category_l1 = liveGarment.category_l1;
    }
    if (!touched.has('category_l2') && !cat2Input.value.trim() && liveGarment.category_l2) {
      d.category_l2 = liveGarment.category_l2;
      cat2Input.value = d.category_l2;
    }
    if (!touched.has('color_code') && !d.color_code && liveGarment.color_code) {
      d.color_code = liveGarment.color_code;
    }
    if (!touched.has('seasons') && (!d.seasons || d.seasons.length === 0) && liveGarment.seasons) {
      d.seasons = [...liveGarment.seasons];
    }
    d.ai_prefilled_fields = (liveGarment.ai_prefilled_fields || []).filter((f) => !touched.has(f));
    this.renderEditFormPills();
    this.updateAiBadgesInEditForm();
  }

  private updateAiBadgesInEditForm(): void {
    const prefilled = new Set<PrefillFieldKey>((this.ui.editingDraft && this.ui.editingDraft.ai_prefilled_fields) || []);
    const keys: PrefillFieldKey[] = ['name', 'category_l1', 'category_l2', 'color_code', 'seasons'];
    keys.forEach((field) => {
      const badge = document.getElementById(`badge-${field}`);
      if (badge) badge.classList.toggle('hidden', !prefilled.has(field));
    });
  }

  private renderEditFormPills(): void {
    const d = this.ui.editingDraft;
    if (!d) return;
    el('f-cat1-pills').innerHTML = CATEGORIES.filter((c) => c.key !== 'all')
      .map(
        (c) =>
          `<button type="button" class="choice-pill ${d.category_l1 === c.key ? 'active' : ''}" data-edit-cat1="${c.key}">${escapeHtml(c.label)}</button>`
      )
      .join('');

    el('f-color-palette').innerHTML = COLORS.map(
      (c) =>
        `<button type="button" class="color-dot-btn ${d.color_code === c.code ? 'active' : ''}" data-edit-color="${c.code}" title="${c.code}" style="background:${c.hex}"></button>`
    ).join('');

    el('f-season-pills').innerHTML = SEASONS.map(
      (s) => `<button type="button" class="choice-pill ${(d.seasons || []).includes(s) ? 'active' : ''}" data-edit-season="${s}">${s}</button>`
    ).join('');

    el('f-status-pills').innerHTML = STATUS_LIST.map(
      (st) => `<button type="button" class="choice-pill ${d.status === st.key ? 'active' : ''}" data-edit-status="${st.key}">${st.label}</button>`
    ).join('');
  }

  private renderEditLocationSelects(selectedZoneId: string): void {
    const spaceSel = el<HTMLSelectElement>('f-loc-space');
    const zoneSel = el<HTMLSelectElement>('f-loc-zone');
    const selectedZone = this.state.zones.find((z) => z.id === selectedZoneId);
    const activeSpaceId = selectedZone ? selectedZone.spaceId : this.state.spaces[0]?.id || '';

    spaceSel.innerHTML =
      `<option value="">未选择空间</option>` +
      this.state.spaces
        .map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === activeSpaceId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`)
        .join('');

    const fillZones = (spaceId: string, zoneIdToPick: string) => {
      const list = this.state.zones.filter((z) => z.spaceId === spaceId);
      zoneSel.innerHTML =
        `<option value="">未选分区</option>` +
        list
          .map((z) => `<option value="${escapeHtml(z.id)}" ${z.id === zoneIdToPick ? 'selected' : ''}>${escapeHtml(z.name)}</option>`)
          .join('');
    };

    fillZones(activeSpaceId, selectedZoneId);
    spaceSel.onchange = () => {
      const firstZone = this.state.zones.find((z) => z.spaceId === spaceSel.value);
      fillZones(spaceSel.value, firstZone ? firstZone.id : '');
    };
  }

  private renderPurchaseLocSuggestions(): void {
    const seen: string[] = [];
    this.state.garments.forEach((g) => {
      if (g.purchase_location && !seen.includes(g.purchase_location)) seen.push(g.purchase_location);
    });
    el('purchase-loc-suggestions').innerHTML = seen
      .slice(0, 5)
      .map((loc) => `<button type="button" class="suggest-pill" data-suggest-loc="${escapeHtml(loc)}">${escapeHtml(loc)}</button>`)
      .join('');
  }

  private saveEditModal(): void {
    if (this.ui.isNewCaptureEntry) {
      void this.commitNewCaptureFromEntryForm(false);
      return;
    }
    const d = this.ui.editingDraft;
    const target = this.state.garments.find((g) => g.id === this.ui.editingId);
    if (!d || !target) return;

    Object.assign(target, this.readEditFormValues(d));

    this.persist();
    el('modal-edit').classList.add('hidden');
    this.renderClosetViewMode(false);
    if (this.ui.detailId === target.id) this.renderDetailModal();
    this.showToast('已更新吊牌档案');
  }

  // =========================================================================
  // FILTER, QUICK LOCATION, NEW CLOSET, ADD MODULE & API SETTINGS MODALS
  // =========================================================================
  private openFilterModal(): void {
    const f = this.ui.filter;
    const sorts: Array<{ key: SortMode; label: string }> = [
      { key: 'newest', label: '最新录入' },
      { key: 'purchase_desc', label: '购买时间最新' },
      { key: 'price_desc', label: '价格从高到低' },
      { key: 'price_asc', label: '价格从低到高' }
    ];
    el('filter-sort-pills').innerHTML = sorts
      .map((s) => `<button type="button" class="choice-pill ${f.sort === s.key ? 'active' : ''}" data-fsort="${s.key}">${s.label}</button>`)
      .join('');

    el('filter-location-select').innerHTML =
      `<option value="">全部位置</option>` +
      this.state.zones
        .map(
          (z) =>
            `<option value="${escapeHtml(z.id)}" ${f.locationId === z.id ? 'selected' : ''}>${escapeHtml(getLocationLabel(this.state.spaces, this.state.zones, z.id))}</option>`
        )
        .join('');

    el('filter-season-pills').innerHTML =
      `<button type="button" class="choice-pill ${f.season === '' ? 'active' : ''}" data-fseason="">不限</button>` +
      SEASONS.map((s) => `<button type="button" class="choice-pill ${f.season === s ? 'active' : ''}" data-fseason="${s}">${s}</button>`).join('');

    el('filter-color-palette').innerHTML = COLORS.map(
      (c) => `<button type="button" class="color-dot-btn ${f.color === c.code ? 'active' : ''}" data-fcolor="${c.code}" title="${c.code}" style="background:${c.hex}"></button>`
    ).join('');

    const stOpts: Array<{ key: FilterCriteria['status']; label: string }> = [
      { key: 'active_only', label: '在柜/护理(默认)' },
      { key: 'all', label: '全部含已归档' },
      { key: 'cleaning', label: '仅清洗中' },
      { key: 'archived', label: '仅已归档' }
    ];
    el('filter-status-pills').innerHTML = stOpts
      .map((s) => `<button type="button" class="choice-pill ${f.status === s.key ? 'active' : ''}" data-fstatus="${s.key}">${s.label}</button>`)
      .join('');

    const imgOpts: Array<{ key: FilterCriteria['imgType']; label: string }> = [
      { key: 'all', label: '全部图片' },
      { key: 'ai_only', label: '仅棚拍图' },
      { key: 'raw_only', label: '仅实拍原图' }
    ];
    el('filter-imgtype-pills').innerHTML = imgOpts
      .map((o) => `<button type="button" class="choice-pill ${f.imgType === o.key ? 'active' : ''}" data-fimg="${o.key}">${o.label}</button>`)
      .join('');

    el('modal-filter').classList.remove('hidden');
  }

  private openQuickLocModal(garmentId: string): void {
    this.ui.quickLocGarmentId = garmentId;
    const g = this.state.garments.find((item) => item.id === garmentId);
    if (!g) return;
    el('quick-loc-list').innerHTML =
      `<button type="button" class="quick-loc-item ${!g.location_id ? 'active' : ''}" data-pick-zone=""><span>未分配位置</span><span>${!g.location_id ? '✓' : ''}</span></button>` +
      this.state.zones
        .map(
          (z) =>
            `<button type="button" class="quick-loc-item ${g.location_id === z.id ? 'active' : ''}" data-pick-zone="${escapeHtml(z.id)}"><span>${escapeHtml(getLocationLabel(this.state.spaces, this.state.zones, z.id))}</span><span>${g.location_id === z.id ? '✓' : ''}</span></button>`
        )
        .join('');
    el('modal-quick-location').classList.remove('hidden');
  }

  private async createQuickLocationViaPrompt(onDone: (zoneId: string) => void): Promise<void> {
    const res = await this.appDualPrompt(
      '新建衣橱位置',
      '一级空间名称',
      '如：主卧大衣柜、次卧衣帽架',
      '二级分区名称',
      '如：右格第2层、底部抽屉'
    );
    if (!res) return;
    const [spaceName, zoneName] = res;
    let space = this.state.spaces.find((s) => s.name === spaceName);
    if (!space) {
      space = { id: `sp_${Date.now()}`, name: spaceName, columns: 2 };
      this.state.spaces.push(space);
    }
    const existing = this.state.zones.filter((z) => z.spaceId === space!.id && (z.colIndex || 0) === 0).length;
    const newZone = {
      id: `zn_${Date.now()}_${Math.floor(Math.random() * 100)}`,
      spaceId: space.id,
      name: zoneName,
      moduleType: 'shelf' as ClosetModuleType,
      colIndex: 0,
      rowOrder: existing
    };
    this.state.zones.push(newZone);
    this.persist();
    onDone(newZone.id);
  }

  private openNewClosetModal(): void {
    el<HTMLInputElement>('new-closet-name').value = '';
    this.ui.newClosetTpl = 'double_door';
    this.renderClosetTemplates();
    el('modal-new-closet').classList.remove('hidden');
  }

  private renderClosetTemplates(): void {
    el('closet-template-grid').innerHTML = CLOSET_TEMPLATES.map(
      (t) => `
      <button type="button" class="tpl-card ${this.ui.newClosetTpl === t.key ? 'active' : ''}" data-tpl-key="${t.key}">
        <div class="tpl-title">${escapeHtml(t.title)}</div>
        <div class="tpl-desc">${escapeHtml(t.desc)}</div>
      </button>`
    ).join('');
  }

  private openAddModuleModal(colIndex: number): void {
    this.ui.addModColIndex = colIndex;
    this.ui.addModType = 'shelf';
    el('add-module-title').textContent = `向第 ${colIndex + 1} 列添加模块`;
    el<HTMLInputElement>('add-module-name').value = '叠放隔板';
    this.renderAddModuleTypeGrid();
    el('modal-add-module').classList.remove('hidden');
  }

  private renderAddModuleTypeGrid(): void {
    el('add-module-type-grid').innerHTML = MODULE_TYPES.map(
      (m) => `
      <button type="button" class="mod-type-card ${this.ui.addModType === m.key ? 'active' : ''}" data-mod-type="${m.key}">
        ${buildModuleIcon(m.key)}
        <span>${escapeHtml(m.label)}</span>
      </button>`
    ).join('');
  }

  private openApiSettingsModal(): void {
    const s = this.state.settings;
    el<HTMLInputElement>('api-cutout-url').value = s.cutoutEndpoint || '';
    el<HTMLInputElement>('api-cutout-key').value = s.cutoutApiKey || '';
    el<HTMLInputElement>('api-vision-url').value = s.visionEndpoint || '';
    el<HTMLInputElement>('api-vision-key').value = s.visionApiKey || '';
    this.syncApiModalEngineBanner();
    el('modal-api-settings').classList.remove('hidden');
  }

  private syncApiModalEngineBanner(): void {
    const hasCloud = Boolean(
      el<HTMLInputElement>('api-cutout-url').value.trim() || el<HTMLInputElement>('api-vision-url').value.trim()
    );
    const pill = document.getElementById('api-engine-status-pill');
    if (pill) {
      pill.textContent = hasCloud ? '当前：云端高精度接口已配置' : '当前：离线零幻觉本地引擎';
    }
    const dot = document.getElementById('api-engine-status-dot');
    if (dot) dot.classList.toggle('is-cloud', hasCloud);
  }

  private switchTab(tab: 'closet' | 'profile'): void {
    this.ui.tab = tab;
    el('view-closet').classList.toggle('active', tab === 'closet');
    el('view-profile').classList.toggle('active', tab === 'profile');
    el('nav-closet').classList.toggle('active', tab === 'closet');
    el('nav-profile').classList.toggle('active', tab === 'profile');

    if (tab === 'closet') {
      this.renderClosetViewMode(false);
    } else {
      el('wardrobe-door-stage').classList.add('hidden');
      this.renderProfileStats();
    }
  }

  // =========================================================================
  // EVENT BINDINGS
  // =========================================================================
  private bindEvents(): void {
    // Stage 1: Closed Wardrobe Doors
    el('btn-open-closet-doors').addEventListener('click', () => this.openWardrobeDoors());

    // Stage 2: Space-Linked Category Hub
    el('btn-close-wardrobe-doors').addEventListener('click', () => this.closeWardrobeDoors());
    el('btn-back-categories').addEventListener('click', () => {
      this.ui.searchOpen = false;
      el('search-bar-wrap').classList.add('hidden');
      this.ui.closetViewMode = 'categories';
      this.renderClosetViewMode(false);
    });
    el('cat-hub-space-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-hub-space]');
      if (!btn?.dataset.hubSpace) return;
      void triggerHaptic('light');
      this.ui.bpSpaceId = btn.dataset.hubSpace;
      this.renderCategoryHub(false);
    });
    el('btn-cat-hub-all-spaces').addEventListener('click', () => {
      this.ui.category = 'all';
      this.ui.filter.spaceId = '';
      this.ui.filter.locationId = '';
      this.ui.filter.status = 'active_only';
      this.ui.closetViewMode = 'gallery';
      this.renderClosetViewMode(false);
    });
    el('btn-cat-hub-diy').addEventListener('click', () => {
      this.ui.closetViewMode = 'blueprint';
      this.ui.bpEditMode = true;
      this.renderClosetViewMode(false);
    });
    el('category-cards-grid').addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-hub-quick-capture]')) {
        this.openCaptureModal();
        return;
      }
      if (target.closest('[data-enter-space-archived]')) {
        this.ui.category = 'all';
        this.ui.filter.spaceId = this.ui.bpSpaceId;
        this.ui.filter.locationId = '';
        this.ui.filter.status = 'archived';
        this.ui.closetViewMode = 'gallery';
        this.renderClosetViewMode(false);
        return;
      }
      const card = target.closest<HTMLElement>('[data-enter-category]');
      if (!card?.dataset.enterCategory) return;
      void triggerHaptic('light');
      this.ui.category = card.dataset.enterCategory as CategoryKey;
      this.ui.filter.spaceId = this.ui.bpSpaceId;
      this.ui.filter.locationId = '';
      this.ui.filter.status = 'active_only';
      this.ui.closetViewMode = 'gallery';
      this.renderClosetViewMode(false);
    });

    el('gallery-scope-bar').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-toggle-scope]');
      if (!btn) return;
      this.ui.filter.spaceId = btn.dataset.toggleScope === 'all' ? '' : this.ui.bpSpaceId;
      this.renderClosetViewMode(false);
    });

    // Bottom Navigation
    el('nav-closet').addEventListener('click', () => {
      if (this.ui.tab === 'closet' && (this.ui.closetViewMode === 'gallery' || this.ui.closetViewMode === 'blueprint')) {
        this.ui.closetViewMode = 'categories';
      } else if (this.ui.closetViewMode === 'doors') {
        this.ui.closetViewMode = 'categories';
      }
      this.switchTab('closet');
    });
    el('nav-profile').addEventListener('click', () => this.switchTab('profile'));
    el('nav-capture').addEventListener('click', () => this.openCaptureModal());
    el('btn-empty-capture').addEventListener('click', () => this.openCaptureModal());

    // Top Bar Controls
    el('btn-toggle-search').addEventListener('click', () => {
      if (this.ui.closetViewMode !== 'gallery') {
        this.ui.category = 'all';
        this.ui.filter.spaceId = '';
        this.ui.closetViewMode = 'gallery';
        this.renderClosetViewMode(false);
      }
      this.ui.searchOpen = !this.ui.searchOpen;
      el('search-bar-wrap').classList.toggle('hidden', !this.ui.searchOpen);
      if (this.ui.searchOpen) el<HTMLInputElement>('search-input').focus();
    });
    el<HTMLInputElement>('search-input').addEventListener('input', (e) => {
      this.ui.search = (e.target as HTMLInputElement).value;
      el('btn-clear-search').classList.toggle('hidden', !this.ui.search);
      this.renderClosetGrid();
    });
    el('btn-clear-search').addEventListener('click', () => {
      this.ui.search = '';
      el<HTMLInputElement>('search-input').value = '';
      el('btn-clear-search').classList.add('hidden');
      this.renderClosetGrid();
    });
    el('btn-toggle-grid').addEventListener('click', () => {
      this.ui.closetViewMode = 'gallery';
      this.ui.gridCols = this.ui.gridCols === 2 ? 3 : 2;
      this.renderClosetViewMode(false);
    });
    el('btn-toggle-blueprint').addEventListener('click', () => {
      this.ui.closetViewMode = this.ui.closetViewMode === 'blueprint' ? 'categories' : 'blueprint';
      this.renderClosetViewMode(false);
    });
    el('btn-open-filter').addEventListener('click', () => this.openFilterModal());

    // Gallery & Filter Strip
    el('category-strip').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
      if (!btn?.dataset.cat) return;
      this.ui.category = btn.dataset.cat as CategoryKey;
      this.renderClosetViewMode(false);
    });
    el('active-filters').addEventListener('click', (e) => {
      const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-clear-filter]');
      if (!chip?.dataset.clearFilter) return;
      const key = chip.dataset.clearFilter;
      if (key === 'status') this.ui.filter.status = 'active_only';
      else if (key === 'imgType') this.ui.filter.imgType = 'all';
      else if (key === 'sort') this.ui.filter.sort = 'newest';
      else if (key === 'locationId') this.ui.filter.locationId = '';
      else if (key === 'season') this.ui.filter.season = '';
      else if (key === 'color') this.ui.filter.color = '';
      this.renderClosetViewMode(false);
    });
    el('garment-grid').addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-open-detail]');
      if (card?.dataset.openDetail) this.openDetailModal(card.dataset.openDetail);
    });

    // Blueprint DIY
    el('bp-space-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-bp-space]');
      if (!btn?.dataset.bpSpace) return;
      this.ui.bpSpaceId = btn.dataset.bpSpace;
      this.ui.locateTarget = null;
      this.renderBlueprintView();
    });
    el('btn-bp-edit-toggle').addEventListener('click', () => {
      this.ui.bpEditMode = !this.ui.bpEditMode;
      if (this.ui.bpEditMode) this.ui.locateTarget = null;
      this.renderBlueprintView();
    });
    el('bp-col-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-cols]');
      if (!btn?.dataset.cols) return;
      const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);
      if (!space) return;
      const newCols = Number(btn.dataset.cols);
      space.columns = newCols;
      this.state.zones.forEach((z) => {
        if (z.spaceId === space.id && (z.colIndex || 0) >= newCols) z.colIndex = newCols - 1;
      });
      this.persist();
      this.renderBlueprintView();
    });
    el('btn-bp-rename-space').addEventListener('click', async () => {
      const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);
      if (!space) return;
      const next = await this.appPrompt('修改衣柜名称', '衣柜名称', space.name, '输入新名称');
      if (next) {
        space.name = next;
        this.persist();
        this.renderBlueprintView();
        this.showToast('已更新衣柜名称');
      }
    });
    el('btn-bp-delete-space').addEventListener('click', async () => {
      if (this.state.spaces.length <= 1) {
        this.showToast('至少保留 1 个衣柜空间');
        return;
      }
      const space = this.state.spaces.find((s) => s.id === this.ui.bpSpaceId);
      if (!space) return;
      const ok = await this.appConfirm(
        '删除衣柜空间',
        `确认删除「${space.name}」吗？其中的衣物将转为未分配位置，不会删除衣物档案。`,
        '确认删除',
        true
      );
      if (!ok) return;
      const zIds = getZoneIdsForSpace(this.state.zones, space.id);
      this.state.garments.forEach((g) => {
        if (zIds.has(g.location_id)) g.location_id = '';
      });
      this.state.zones = this.state.zones.filter((z) => z.spaceId !== space.id);
      this.state.spaces = this.state.spaces.filter((s) => s.id !== space.id);
      this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
      this.persist();
      this.renderBlueprintView();
      this.showToast('已删除该衣柜空间');
    });
    el('bp-cabinet-grid').addEventListener('click', async (e) => {
      const t = e.target as HTMLElement;
      const addBtn = t.closest<HTMLElement>('[data-add-mod-col]');
      if (addBtn) {
        this.openAddModuleModal(Number(addBtn.dataset.addModCol));
        return;
      }
      const upBtn = t.closest<HTMLElement>('[data-mod-up]');
      const downBtn = t.closest<HTMLElement>('[data-mod-down]');
      if (upBtn || downBtn) {
        const zid = (upBtn || downBtn)!.dataset.modUp || (upBtn || downBtn)!.dataset.modDown;
        const target = this.state.zones.find((z) => z.id === zid);
        if (!target) return;
        const siblings = this.state.zones
          .filter((z) => z.spaceId === target.spaceId && (z.colIndex || 0) === (target.colIndex || 0))
          .sort((a, b) => (a.rowOrder || 0) - (b.rowOrder || 0));
        const idx = siblings.findIndex((z) => z.id === zid);
        const swapIdx = upBtn ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < siblings.length) {
          [siblings[idx], siblings[swapIdx]] = [siblings[swapIdx], siblings[idx]];
          siblings.forEach((z, i) => { z.rowOrder = i; });
          this.persist();
          this.renderBlueprintView();
        }
        return;
      }
      const renameBtn = t.closest<HTMLElement>('[data-mod-rename]');
      if (renameBtn?.dataset.modRename) {
        const z = this.state.zones.find((item) => item.id === renameBtn.dataset.modRename);
        if (!z) return;
        const next = await this.appPrompt('修改分区名称', '分区名称', z.name, '输入新名称');
        if (next) {
          z.name = next;
          this.persist();
          this.renderBlueprintView();
          this.showToast('已更新分区名称');
        }
        return;
      }
      const delBtn = t.closest<HTMLElement>('[data-mod-del]');
      if (delBtn?.dataset.modDel) {
        const zid = delBtn.dataset.modDel;
        const ok = await this.appConfirm(
          '删除衣柜分区',
          '确认删除此衣柜分区吗？该区内的衣物将转为未分配位置，不会丢失单品档案。',
          '确认删除',
          true
        );
        if (!ok) return;
        this.state.zones = this.state.zones.filter((z) => z.id !== zid);
        this.state.garments.forEach((g) => {
          if (g.location_id === zid) g.location_id = '';
        });
        this.persist();
        this.renderBlueprintView();
        this.showToast('已删除分区');
        return;
      }
      if (!this.ui.bpEditMode) {
        const mod = t.closest<HTMLElement>('[data-bp-zone]');
        if (mod?.dataset.bpZone) {
          this.ui.category = 'all';
          this.ui.filter.spaceId = '';
          this.ui.filter.locationId = mod.dataset.bpZone;
          this.ui.closetViewMode = 'gallery';
          this.renderClosetViewMode(false);
          this.showToast(`已筛选：${getLocationLabel(this.state.spaces, this.state.zones, mod.dataset.bpZone)}`);
        }
      }
    });

    // New Closet & Add Module Modals
    el('btn-bp-new-space').addEventListener('click', () => this.openNewClosetModal());
    el('btn-close-new-closet').addEventListener('click', () => el('modal-new-closet').classList.add('hidden'));
    el('closet-template-grid').addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-tpl-key]');
      if (!card?.dataset.tplKey) return;
      this.ui.newClosetTpl = card.dataset.tplKey;
      this.renderClosetTemplates();
    });
    el('btn-create-closet').addEventListener('click', () => {
      const name = el<HTMLInputElement>('new-closet-name').value.trim();
      if (!name) {
        this.showToast('请输入衣柜名称');
        return;
      }
      const tpl = CLOSET_TEMPLATES.find((t) => t.key === this.ui.newClosetTpl) || CLOSET_TEMPLATES[0];
      const spId = `sp_${Date.now()}`;
      this.state.spaces.push({ id: spId, name, columns: tpl.columns });
      const colCounters: Record<number, number> = {};
      tpl.modules.forEach((m, idx) => {
        const ci = m.colIndex || 0;
        const rOrder = colCounters[ci] || 0;
        colCounters[ci] = rOrder + 1;
        this.state.zones.push({
          id: `zn_${Date.now()}_${idx}`,
          spaceId: spId,
          name: m.name,
          moduleType: m.moduleType,
          colIndex: ci,
          rowOrder: rOrder
        });
      });
      this.ui.bpSpaceId = spId;
      this.persist();
      el('modal-new-closet').classList.add('hidden');
      this.renderBlueprintView();
      this.showToast(`已新建衣柜「${name}」`);
    });

    el('btn-close-add-module').addEventListener('click', () => el('modal-add-module').classList.add('hidden'));
    el('add-module-type-grid').addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-mod-type]');
      if (!card?.dataset.modType) return;
      this.ui.addModType = card.dataset.modType as ClosetModuleType;
      const meta = MODULE_TYPES.find((m) => m.key === this.ui.addModType);
      if (meta) el<HTMLInputElement>('add-module-name').value = meta.label;
      this.renderAddModuleTypeGrid();
    });
    el('btn-confirm-add-module').addEventListener('click', () => {
      const name = el<HTMLInputElement>('add-module-name').value.trim() || '新分区';
      const existingCount = this.state.zones.filter(
        (z) => z.spaceId === this.ui.bpSpaceId && (z.colIndex || 0) === this.ui.addModColIndex
      ).length;
      this.state.zones.push({
        id: `zn_${Date.now()}`,
        spaceId: this.ui.bpSpaceId,
        name,
        moduleType: this.ui.addModType,
        colIndex: this.ui.addModColIndex,
        rowOrder: existingCount
      });
      this.persist();
      el('modal-add-module').classList.add('hidden');
      this.renderBlueprintView();
      this.showToast(`已添加「${name}」`);
    });

    // Profile, Backup, Advanced Settings, API Settings & Visual Style Studio
    const advancedModal = document.getElementById('modal-advanced-settings');
    const closeAdvancedModal = () => advancedModal?.classList.add('hidden');
    document.getElementById('btn-open-advanced-settings')?.addEventListener('click', () => {
      advancedModal?.classList.remove('hidden');
    });
    document.getElementById('btn-close-advanced-settings')?.addEventListener('click', closeAdvancedModal);
    advancedModal?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'modal-advanced-settings') closeAdvancedModal();
    });

    el('btn-reset-demo').addEventListener('click', async () => {
      closeAdvancedModal();
      const ok = await this.appConfirm(
        '重置本地数据',
        '将恢复为初始买手店示例衣橱、衣柜格局与建筑冷白主题（本地导入照片也会清除），确认继续？',
        '确认重置',
        true
      );
      if (!ok) return;
      this.state = await this.repo.resetAll();
      this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
      this.ui.filter = {
        sort: 'newest',
        spaceId: '',
        locationId: '',
        season: '',
        color: '',
        status: 'active_only',
        imgType: 'all'
      };
      this.applyActiveTheme();
      this.renderProfileStats();
      this.showToast('已重置为初始数据');
    });

    // Hero KPI Slots & Category Telemetry Jumps
    document.getElementById('btn-hero-active')?.addEventListener('click', () => {
      this.ui.category = 'all';
      this.ui.filter.spaceId = '';
      this.ui.filter.locationId = '';
      this.ui.filter.status = 'active_only';
      this.ui.closetViewMode = 'gallery';
      this.switchTab('closet');
    });
    document.getElementById('btn-hero-archived')?.addEventListener('click', () => {
      this.ui.category = 'all';
      this.ui.filter.spaceId = '';
      this.ui.filter.locationId = '';
      this.ui.filter.status = 'archived';
      this.ui.closetViewMode = 'gallery';
      this.switchTab('closet');
    });
    document.getElementById('btn-hero-spaces')?.addEventListener('click', () => {
      this.ui.closetViewMode = 'blueprint';
      this.ui.bpEditMode = false;
      this.switchTab('closet');
    });
    el('stat-category-bars').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-jump-cat]');
      if (!btn?.dataset.jumpCat) return;
      this.ui.category = btn.dataset.jumpCat as CategoryKey;
      this.ui.filter.spaceId = '';
      this.ui.filter.locationId = '';
      this.ui.filter.status = 'active_only';
      this.ui.closetViewMode = 'gallery';
      this.switchTab('closet');
    });
    document.getElementById('btn-view-blueprint-browse')?.addEventListener('click', () => {
      this.ui.closetViewMode = 'blueprint';
      this.ui.bpEditMode = false;
      this.switchTab('closet');
    });

    el('stat-location-list').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-jump-loc]');
      if (!btn?.dataset.jumpLoc) return;
      this.ui.category = 'all';
      this.ui.filter.spaceId = '';
      this.ui.filter.locationId = btn.dataset.jumpLoc;
      this.ui.filter.status = 'active_only';
      this.ui.closetViewMode = 'gallery';
      this.switchTab('closet');
    });

    el('btn-open-locations').addEventListener('click', () => {
      this.ui.closetViewMode = 'blueprint';
      this.ui.bpEditMode = true;
      this.switchTab('closet');
    });

    el('btn-open-style-studio').addEventListener('click', () => this.openStyleStudio(null));
    el('visual-style-list').addEventListener('click', async (e) => {
      const t = e.target as HTMLElement;
      const applyBtn = t.closest<HTMLElement>('[data-apply-style]');
      if (applyBtn?.dataset.applyStyle) {
        this.state.activeStyleId = applyBtn.dataset.applyStyle;
        this.persist();
        this.applyActiveTheme();
        this.renderVisualStylesList();
        void triggerHaptic('light');
        this.showToast('已切换衣橱视觉样式');
        return;
      }
      const editBtn = t.closest<HTMLElement>('[data-edit-style]');
      if (editBtn?.dataset.editStyle) {
        this.openStyleStudio(editBtn.dataset.editStyle);
        return;
      }
      const delBtn = t.closest<HTMLElement>('[data-del-style]');
      if (delBtn?.dataset.delStyle) {
        const sid = delBtn.dataset.delStyle;
        const ok = await this.appConfirm('删除自定义样式', '确认删除此自定义视觉样式吗？删除后无法恢复。', '删除', true);
        if (!ok) return;
        this.state.visualStyles = this.state.visualStyles.filter((s) => s.id !== sid);
        if (this.state.activeStyleId === sid) {
          this.state.activeStyleId = BUILTIN_VISUAL_STYLES[0].id;
          this.applyActiveTheme();
        }
        this.persist();
        this.renderVisualStylesList();
        this.showToast('已删除自定义样式');
      }
    });

    // Backup Export / Import
    el('btn-export-backup').addEventListener('click', async () => {
      try {
        const payload = await this.repo.exportBackup(this.state);
        const filename = `armoir-backup-${new Date().toISOString().slice(0, 10)}.json`;
        await exportJsonFile(filename, JSON.stringify(payload));
        this.showToast('已导出 ARMOIR 完整本机备份');
      } catch {
        this.showToast('备份导出失败，请稍后重试');
      }
    });
    el<HTMLInputElement>('backup-file-input').addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      const ok = await this.appConfirm(
        '导入备份恢复',
        '导入备份将覆盖当前设备上的衣物档案、照片与衣柜格局，确认继续？',
        '确认恢复',
        true
      );
      if (!ok) return;
      try {
        const text = await file.text();
        this.state = await this.repo.importBackup(text);
        this.ui.bpSpaceId = this.state.spaces[0]?.id || '';
        this.applyActiveTheme();
        this.renderProfileStats();
        this.showToast(`已成功恢复 ${this.state.garments.length} 件衣物档案`);
      } catch (err) {
        this.showToast(err instanceof Error ? err.message : '导入失败：备份文件损坏');
      }
    });

    // Studio API Settings Modal
    el('btn-open-api-settings').addEventListener('click', () => {
      closeAdvancedModal();
      this.openApiSettingsModal();
    });
    el('btn-close-api-settings').addEventListener('click', () => el('modal-api-settings').classList.add('hidden'));
    el('modal-api-settings').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'modal-api-settings') el('modal-api-settings').classList.add('hidden');
    });
    el('api-cutout-url').addEventListener('input', () => this.syncApiModalEngineBanner());
    el('api-vision-url').addEventListener('input', () => this.syncApiModalEngineBanner());
    el('btn-save-api-settings').addEventListener('click', () => {
      this.state.settings.cutoutEndpoint = el<HTMLInputElement>('api-cutout-url').value.trim();
      this.state.settings.cutoutApiKey = el<HTMLInputElement>('api-cutout-key').value.trim();
      this.state.settings.visionEndpoint = el<HTMLInputElement>('api-vision-url').value.trim();
      this.state.settings.visionApiKey = el<HTMLInputElement>('api-vision-key').value.trim();
      this.persist();
      this.updateBentoConsoleMeta();
      el('modal-api-settings').classList.add('hidden');
      this.showToast('已保存棚拍与识图接口配置');
    });

    // Style Studio Controls
    el('btn-close-style-studio').addEventListener('click', () => el('modal-style-studio').classList.add('hidden'));
    el('btn-save-style').addEventListener('click', () => this.saveStyleStudio());
    el('st-paper-presets').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-st-paper]');
      if (!btn?.dataset.stPaper || !this.ui.styleDraft) return;
      this.ui.styleDraft.bg_paper = btn.dataset.stPaper;
      el<HTMLInputElement>('st-bg-paper').value = this.ui.styleDraft.bg_paper;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el<HTMLInputElement>('st-bg-paper').addEventListener('input', (e) => {
      if (!this.ui.styleDraft) return;
      this.ui.styleDraft.bg_paper = (e.target as HTMLInputElement).value;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el('st-card-presets').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-st-card]');
      if (!btn?.dataset.stCard || !this.ui.styleDraft) return;
      this.ui.styleDraft.bg_card = btn.dataset.stCard;
      el<HTMLInputElement>('st-bg-card').value = this.ui.styleDraft.bg_card;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el<HTMLInputElement>('st-bg-card').addEventListener('input', (e) => {
      if (!this.ui.styleDraft) return;
      this.ui.styleDraft.bg_card = (e.target as HTMLInputElement).value;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el('st-accent-presets').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-st-accent]');
      if (!btn?.dataset.stAccent || !this.ui.styleDraft) return;
      this.ui.styleDraft.accent_color = btn.dataset.stAccent;
      el<HTMLInputElement>('st-accent').value = this.ui.styleDraft.accent_color;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el<HTMLInputElement>('st-accent').addEventListener('input', (e) => {
      if (!this.ui.styleDraft) return;
      this.ui.styleDraft.accent_color = (e.target as HTMLInputElement).value;
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el('st-border-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-st-border]');
      if (!btn?.dataset.stBorder || !this.ui.styleDraft) return;
      this.ui.styleDraft.border_style = btn.dataset.stBorder as VisualStyle['border_style'];
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    el('st-radius-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-st-radius]');
      if (!btn?.dataset.stRadius || !this.ui.styleDraft) return;
      this.ui.styleDraft.card_radius = Number(btn.dataset.stRadius);
      this.renderStyleStudioControls();
      this.renderStyleLivePreview();
    });
    ['st-show-seq', 'st-show-price', 'st-show-loc'].forEach((id) => {
      el<HTMLInputElement>(id).addEventListener('change', () => {
        if (!this.ui.styleDraft) return;
        this.ui.styleDraft.show_seq = el<HTMLInputElement>('st-show-seq').checked;
        this.ui.styleDraft.show_price = el<HTMLInputElement>('st-show-price').checked;
        this.ui.styleDraft.show_location = el<HTMLInputElement>('st-show-loc').checked;
        this.renderStyleLivePreview();
      });
    });

    // Capture Modal (Photo first -> jumps straight into Entry Form)
    el('btn-close-capture').addEventListener('click', () => el('modal-capture').classList.add('hidden'));
    el('btn-native-camera').addEventListener('click', () => void this.triggerRealCamera());
    el('btn-shutter').addEventListener('click', () => void this.triggerRealCamera());
    el('btn-pick-album').addEventListener('click', () => void this.triggerRealAlbumPicker());
    el('btn-demo-shot').addEventListener('click', () => this.handleDemoSampleCapture());
    el('sample-shot-pills').addEventListener('click', (e) => {
      const pill = (e.target as HTMLElement).closest<HTMLElement>('[data-sample-id]');
      if (!pill?.dataset.sampleId) return;
      this.ui.selectedSampleId = pill.dataset.sampleId;
      this.renderCameraSamples();
    });
    el<HTMLInputElement>('album-file-input').addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      void this.handleWebFileInputs(input.files);
      input.value = '';
    });
    el<HTMLInputElement>('camera-file-input').addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      void this.handleWebFileInputs(input.files);
      input.value = '';
    });
    el<HTMLInputElement>('edit-toggle-studio').addEventListener('change', (e) => {
      this.ui.captureAiEnabled = (e.target as HTMLInputElement).checked;
      el('edit-studio-style-pills').classList.toggle('hidden', !this.ui.captureAiEnabled);
    });
    el('edit-studio-style-pills').addEventListener('click', (e) => {
      const pill = (e.target as HTMLElement).closest<HTMLElement>('[data-style]');
      if (!pill?.dataset.style) return;
      this.ui.captureAiStyle = pill.dataset.style as StudioStyleMode;
      this.state.settings.defaultStudioMode = this.ui.captureAiStyle;
      this.persist();
      document.querySelectorAll<HTMLButtonElement>('#edit-studio-style-pills .style-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.style === this.ui.captureAiStyle);
      });
    });
    el('btn-save-new-primary').addEventListener('click', () => void this.commitNewCaptureFromEntryForm(false));
    el('btn-save-and-shoot-next').addEventListener('click', () => void this.commitNewCaptureFromEntryForm(true));

    // Detail Modal
    el('btn-close-detail').addEventListener('click', () => this.closeDetailModal());
    el('btn-detail-edit').addEventListener('click', () => {
      if (this.ui.detailId) this.openEditModal(this.ui.detailId);
    });
    el('detail-view-switch').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mode]');
      if (!btn || btn.disabled || !btn.dataset.mode) return;
      this.ui.detailViewMode = btn.dataset.mode as 'ai' | 'compare' | 'original';
      this.renderDetailCanvas();
    });
    el('btn-purge-original').addEventListener('click', async () => {
      const g = this.state.garments.find((item) => item.id === this.ui.detailId);
      if (!g) return;
      const ok = await this.appConfirm(
        '销毁实拍原图',
        '确认已满意当前棚拍效果图并彻底删除杂乱实拍原图吗？删除后将不可恢复原图。',
        '彻底删除',
        true
      );
      if (!ok) return;
      await this.repo.deleteImage(g.originalImageId);
      g.originalImageId = null;
      g.hasOriginal = false;
      g.cover_mode = 'ai_studio';
      this.persist();
      this.ui.detailViewMode = 'ai';
      this.renderDetailModal();
      this.showToast('已彻底销毁实拍原图');
    });

    // Edit Modal (prevent native form submit reload on mobile soft-keyboard Done/Enter)
    el('edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveEditModal();
    });
    el('btn-cancel-edit').addEventListener('click', () => {
      if (this.ui.isNewCaptureEntry) {
        this.captureDraftToken++;
        this.ui.isNewCaptureEntry = false;
        this.ui.editingDraft = null;
        el('modal-edit').classList.add('hidden');
        this.openCaptureModal();
      } else {
        el('modal-edit').classList.add('hidden');
      }
    });
    el('btn-submit-edit').addEventListener('click', () => this.saveEditModal());
    el('f-name').addEventListener('input', () => this.markFieldTouched('name'));
    el('f-cat2').addEventListener('input', () => this.markFieldTouched('category_l2'));
    el('f-cat1-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-cat1]');
      if (!btn?.dataset.editCat1 || !this.ui.editingDraft) return;
      this.ui.editingDraft.category_l1 = btn.dataset.editCat1 as Exclude<CategoryKey, 'all'>;
      this.markFieldTouched('category_l1');
      this.renderEditFormPills();
    });
    el('f-color-palette').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-color]');
      if (!btn?.dataset.editColor || !this.ui.editingDraft) return;
      this.ui.editingDraft.color_code = btn.dataset.editColor;
      this.markFieldTouched('color_code');
      this.renderEditFormPills();
    });
    el('f-season-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-season]');
      if (!btn?.dataset.editSeason || !this.ui.editingDraft) return;
      const s = btn.dataset.editSeason;
      const cur = this.ui.editingDraft.seasons || [];
      this.ui.editingDraft.seasons = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s];
      this.markFieldTouched('seasons');
      this.renderEditFormPills();
    });
    el('f-status-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-status]');
      if (!btn?.dataset.editStatus || !this.ui.editingDraft) return;
      this.ui.editingDraft.status = btn.dataset.editStatus as GarmentStatus;
      this.renderEditFormPills();
    });
    el('purchase-loc-suggestions').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-suggest-loc]');
      if (btn?.dataset.suggestLoc) el<HTMLInputElement>('f-purchase-location').value = btn.dataset.suggestLoc;
    });
    el('btn-inline-add-loc').addEventListener('click', () => {
      void this.createQuickLocationViaPrompt((newZoneId) => {
        this.renderEditLocationSelects(newZoneId);
        this.showToast('已新建并选中衣橱位置');
      });
    });

    // Filter Modal
    el('modal-filter').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'modal-filter') el('modal-filter').classList.add('hidden');
    });
    el('btn-reset-filter').addEventListener('click', () => {
      this.ui.filter = {
        sort: 'newest',
        spaceId: '',
        locationId: '',
        season: '',
        color: '',
        status: 'active_only',
        imgType: 'all'
      };
      this.openFilterModal();
    });
    el('btn-apply-filter').addEventListener('click', () => {
      this.ui.filter.locationId = el<HTMLSelectElement>('filter-location-select').value;
      if (this.ui.filter.locationId) this.ui.filter.spaceId = '';
      el('modal-filter').classList.add('hidden');
      this.ui.closetViewMode = 'gallery';
      this.renderClosetViewMode(false);
    });
    el('filter-sort-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-fsort]');
      if (!btn?.dataset.fsort) return;
      this.ui.filter.sort = btn.dataset.fsort as SortMode;
      this.openFilterModal();
    });
    el('filter-season-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-fseason]');
      if (!btn || btn.dataset.fseason === undefined) return;
      this.ui.filter.season = btn.dataset.fseason;
      this.openFilterModal();
    });
    el('filter-color-palette').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-fcolor]');
      if (!btn?.dataset.fcolor) return;
      this.ui.filter.color = this.ui.filter.color === btn.dataset.fcolor ? '' : btn.dataset.fcolor;
      this.openFilterModal();
    });
    el('filter-status-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-fstatus]');
      if (!btn?.dataset.fstatus) return;
      this.ui.filter.status = btn.dataset.fstatus as FilterCriteria['status'];
      this.openFilterModal();
    });
    el('filter-imgtype-pills').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-fimg]');
      if (!btn?.dataset.fimg) return;
      this.ui.filter.imgType = btn.dataset.fimg as FilterCriteria['imgType'];
      this.openFilterModal();
    });

    // Quick Location Picker
    el('btn-close-quick-loc').addEventListener('click', () => el('modal-quick-location').classList.add('hidden'));
    el('quick-loc-list').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-pick-zone]');
      if (!btn || btn.dataset.pickZone === undefined) return;
      const g = this.state.garments.find((item) => item.id === this.ui.quickLocGarmentId);
      if (!g) return;
      g.location_id = btn.dataset.pickZone;
      this.persist();
      el('modal-quick-location').classList.add('hidden');
      this.renderDetailModal();
      this.renderClosetViewMode(false);
      this.showToast('已更新衣橱位置');
    });
    el('btn-quick-add-loc').addEventListener('click', () => {
      void this.createQuickLocationViaPrompt((newZoneId) => {
        const g = this.state.garments.find((item) => item.id === this.ui.quickLocGarmentId);
        if (g) {
          g.location_id = newZoneId;
          this.persist();
        }
        el('modal-quick-location').classList.add('hidden');
        this.renderDetailModal();
        this.renderClosetViewMode(false);
        this.showToast('已新建并变更位置');
      });
    });
  }
}
