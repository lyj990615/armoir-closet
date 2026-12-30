import { escapeHtml } from '../services/filterEngine';
import { triggerHaptic } from '../services/nativeBridge';

export interface HelpEntry {
  kicker?: string;
  title: string;
  body: string;
  bullets?: string[];
  tip?: string;
  badge?: string;
}

export type HelpButtonVariant = 'default' | 'subtle' | 'hero' | 'inline';

/**
 * Complete 23-entry human-friendly `(?)` Help-Circle Dictionary for ARMOIR 简橱.
 * Zero technical jargon; every control explanation lives cleanly inside these tactile popovers.
 */
export const HELP_DICTIONARY: Record<string, HelpEntry> = {
  console_local: {
    kicker: '隐私与存储',
    badge: '本机离线',
    title: '全部数据只存在你的手机里',
    body: '所有衣物档案、吊牌记录与高清照片均保存在本机独立空间，不上传任何云端服务器，断网也能秒开。',
    tip: '换手机或清理浏览器缓存前，记得点「导出备份」保存一份哦。'
  },
  storage_usage: {
    kicker: '存储占用',
    title: '本机图片占用空间',
    body: '这里显示当前保存在设备里的实拍原图与棚拍图总张数及估算体积，不含系统自带的示例矢量图。',
    tip: '在单品详情页点「满意并删原图」，可随时给手机腾出空间。'
  },
  asset_total: {
    kicker: '资产统计',
    title: '总投入是怎么算出来的？',
    body: '自动汇总所有活跃单品（在柜、清洗、外借中）的购入价格；若含外币，会自动按参考汇率折算为人民币（显示 ≈¥）。',
    tip: '已归档封存的换季衣物不会重复计入当前在柜估值。'
  },
  color_dna: {
    kicker: '审美洞察',
    title: '衣橱色相基因带',
    body: '根据你在柜单品的主色比例自动织成一条色带，帮你一眼看清自己最偏爱的穿衣色系，买新衣服时更好搭。',
    tip: '录入单品时会自动识别主色，也可在编辑吊牌里手动微调。'
  },
  kpi_active: {
    kicker: '状态说明',
    title: '什么算「在柜单品」？',
    body: '指你正在日常使用的全部活跃衣物，包含在柜中、送去清洗中以及暂时外借给朋友的单品。',
    tip: '轻点这个数字卡片，可直接进入衣橱查看全部活跃单品。'
  },
  kpi_archived: {
    kicker: '状态说明',
    title: '「已归档」是什么意思？',
    body: '用来收纳换季封箱、暂时不穿但想留存纪念的衣物，默认从日常画廊隐藏，让衣橱保持清爽。',
    tip: '轻点这个数字卡片，可随时翻看所有已归档的旧藏品。'
  },
  bento_blueprint: {
    kicker: '核心功能',
    title: '衣柜格局 DIY',
    body: '像搭积木一样自由设置衣柜列数，拼装挂衣杆、叠放板、抽屉和鞋架，1:1 还原家中真实衣柜结构。',
    tip: '改完格局后，首页推开衣橱门看到的磨砂内景也会同步变样。'
  },
  bento_style: {
    kicker: '核心功能',
    title: '视觉样式工坊',
    body: '自由调制专属衣橱画风：从背景画布、卡片底色、强调色到边框圆角和吊牌信息，实时预览所见即所得。',
    tip: '选深色画布时，文字和手机状态栏会自动切为护眼暗房配色。'
  },
  bento_studio_api: {
    kicker: '图像引擎',
    badge: '零幻觉',
    title: '零幻觉棚拍与识图引擎',
    body: '不填任何配置就能直接用：默认开启 100% 离线引擎，自动去杂乱底色与校白平衡，且绝不胡乱篡改衣服原本的印花版型。',
    tip: '进阶用户也可在此接入云端发丝级抠图或自动识图接口。'
  },
  bento_backup: {
    kicker: '数据安全',
    title: '完整备份导出与导入',
    body: '「导出」会把全部衣物档案、衣柜格局、自建主题和照片打包成 1 个备份文件；「导入」可一键将整座衣橱搬到新手机。',
    tip: '导入备份会覆盖当前设备上的现有数据，操作前会有二次确认。'
  },
  category_chart: {
    kicker: '衣橱洞察',
    title: '品类占比图谱',
    body: '直观呈现外套、上装、下装、鞋包等各大品类的件数与占比，帮你发现哪类衣服买多了、哪类还缺基础款。',
    tip: '点击下方任意品类进度条，可直接跳转筛选该品类单品。'
  },
  style_gallery: {
    kicker: '主题皮肤',
    title: '画风一键切换',
    body: '每张迷你卡片都真实预览了对应主题的画廊质感，轻点即可秒切全软件皮肤；自建主题还能随时二次编辑或删除。',
    tip: '系统内置 4 套策展画风，也可点右上角「+ 定制」无限扩展。'
  },
  spatial_index: {
    kicker: '快速定位',
    title: '按真实衣柜分区找衣服',
    body: '按衣柜空间分组列出每个收纳区域和当前件数，点任意小标签就能立刻查看那一格里放了哪些衣服。',
    tip: '找不到衣服时，也可以在单品详情页点「找到它」高亮定位。'
  },
  reset_demo: {
    kicker: '高危操作',
    badge: '不可撤销',
    title: '重置本机数据会怎样？',
    body: '会清空你自行录入的全部衣物、照片和自建格局，将软件恢复到刚安装时的买手店初始示例状态。',
    tip: '操作无法撤销；若想保留当前衣橱，请先点上方「导出备份」。'
  },
  studio_canvas: {
    kicker: '配色项',
    title: '画布底色',
    body: '整个软件页面的底层背景纸色；当你挑中深色时，系统会自动把字体翻白并切换为暗房状态栏。',
    tip: '推荐纯白、米白暖纸或深炭黑，更能衬托衣服本身颜色。'
  },
  studio_card: {
    kicker: '配色项',
    title: '单品卡底色',
    body: '画廊里每件衣服背后的展台衬底色，与画布保持轻微明暗差，能营造买手店展柜的立体层次感。',
    tip: '抠图去背后的衣服会直接悬浮在这层衬底之上。'
  },
  studio_accent: {
    kicker: '配色项',
    title: '主强调色',
    body: '用于高亮关键按钮、选中态、衣柜定位光环和重点数字的标志色，决定你衣橱的整体气场。',
    tip: '经典搭配如冷白配深靛蓝、暖纸配赤陶橘、水泥灰配墨绿。'
  },
  studio_shape: {
    kicker: '质感细节',
    title: '卡片边框与圆角',
    body: '决定单品陈列卡的轮廓气质：0px 锐利直角像建筑画册，圆角更柔和，胶片虚线特别适合暗房风。',
    tip: '修改时上方预览画廊会实时同步变化。'
  },
  studio_fields: {
    kicker: '极简开关',
    title: '画廊卡片展示字段',
    body: '控制画廊单品图下方要不要露出编号、价格和衣柜位置；全部关闭即可获得极致的纯图画册模式。',
    tip: '关闭后信息不会丢失，点进单品吊牌依然能完整查看。'
  },
  api_engine_mode: {
    kicker: '引擎说明',
    title: '本地离线 vs 云端接口',
    body: '全部留空即可 100% 离线免费运行，自动去背与调白平衡；若常在杂乱卧室拍照，可选填云端接口获得发丝级边缘抠图。',
    tip: '无论离线还是云端，都遵循零幻觉原则，绝不篡改实物细节。'
  },
  api_cutout: {
    kicker: '选填接口',
    title: '云端精准抠图接口',
    body: '可填入 Remove.bg 官方地址或自建 BiRefNet 等开源抠图代理 URL，专门处理复杂杂乱背景下的精细衣领与绒毛边缘。',
    tip: '留空时自动退回本地引擎，不影响正常拍照入库。'
  },
  api_vision: {
    kicker: '选填接口',
    title: '轻量化自动识图接口',
    body: '拍照入库后自动请求该接口（返回品类、主色、季节与建议名称），帮你省去手打名称的麻烦。',
    tip: '严格遵循不覆盖原则：绝不会改写你已手动填好的任何字段。'
  },
  api_key_privacy: {
    kicker: '密钥安全',
    badge: '仅存本机',
    title: '访问密钥（API Key）安全吗？',
    body: '密钥只保存在你的手机本机，仅在请求你填写的接口地址时随请求头发出，绝不上传至任何第三方服务。',
    tip: '若接口为免鉴权的私有局域网代理，密钥栏可直接留空。'
  }
};

export function registerHelpEntries(entries: Record<string, HelpEntry>): void {
  Object.assign(HELP_DICTIONARY, entries);
}

export function buildHelpButton(
  helpKey: string,
  ariaTargetLabel?: string,
  variant: HelpButtonVariant = 'default'
): string {
  const entry = HELP_DICTIONARY[helpKey];
  const label = ariaTargetLabel || entry?.title || '查看功能说明';
  const variantClass = variant === 'default' ? '' : ` help-circle--${variant}`;
  return `<button type="button" class="help-circle-btn${variantClass}" data-help-key="${escapeHtml(helpKey)}" aria-label="${escapeHtml(`查看「${label}」说明`)}" aria-haspopup="dialog" aria-expanded="false"><span aria-hidden="true">?</span></button>`;
}

interface PopoverRuntime {
  overlay: HTMLElement;
  card: HTMLElement;
  caret: HTMLElement;
  activeTrigger: HTMLElement | null;
  activeKey: string | null;
  container: HTMLElement;
  cleanup: () => void;
}

let runtime: PopoverRuntime | null = null;

function ensureOverlayMounted(container: HTMLElement): {
  overlay: HTMLElement;
  card: HTMLElement;
  caret: HTMLElement;
} {
  let overlay = container.querySelector<HTMLElement>('#armoir-help-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'armoir-help-overlay';
    overlay.className = 'help-popover-overlay hidden';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'help-popover-title');
    overlay.innerHTML = `
      <div class="help-popover-backdrop" data-help-dismiss="true"></div>
      <div class="help-popover-card" id="help-popover-card" tabindex="-1">
        <span class="help-popover-caret" id="help-popover-caret" aria-hidden="true"></span>
        <div class="help-popover-content" id="help-popover-content"></div>
      </div>
    `;
    container.appendChild(overlay);
  }
  const card = overlay.querySelector<HTMLElement>('#help-popover-card')!;
  const caret = overlay.querySelector<HTMLElement>('#help-popover-caret')!;
  return { overlay, card, caret };
}

function resolveHelpEntry(trigger: HTMLElement): HelpEntry | null {
  const key = trigger.dataset.helpKey;
  if (key && HELP_DICTIONARY[key]) {
    return HELP_DICTIONARY[key];
  }
  const inlineTitle = trigger.dataset.helpTitle;
  const inlineBody = trigger.dataset.helpBody;
  if (inlineTitle || inlineBody) {
    return {
      kicker: trigger.dataset.helpKicker || '功能说明',
      title: inlineTitle || '功能说明',
      body: inlineBody || '',
      tip: trigger.dataset.helpTip || undefined,
      badge: trigger.dataset.helpBadge || undefined
    };
  }
  return null;
}

function renderCardMarkup(entry: HelpEntry): string {
  const kickerHtml = `<span class="help-pop-kicker">${escapeHtml(entry.kicker || '功能说明')}</span>`;

  const badgeHtml = entry.badge
    ? `<span class="help-pop-badge">${escapeHtml(entry.badge)}</span>`
    : '';

  const paragraphs = entry.body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p class="help-pop-body">${escapeHtml(p)}</p>`)
    .join('');

  const bulletsHtml =
    entry.bullets && entry.bullets.length > 0
      ? `<ul class="help-pop-bullets">${entry.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
      : '';

  const tipHtml = entry.tip
    ? `<div class="help-pop-tip"><span class="help-pop-tip-dot" aria-hidden="true"></span><span>${escapeHtml(entry.tip)}</span></div>`
    : '';

  return `
    <div class="help-pop-grabber" aria-hidden="true"></div>
    <div class="help-pop-head">
      <div class="help-pop-kicker-row">
        ${kickerHtml}
        ${badgeHtml}
      </div>
      <button type="button" class="help-pop-close" data-help-dismiss="true" aria-label="关闭说明">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
          <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
        </svg>
      </button>
    </div>
    <h4 class="help-pop-title serif" id="help-popover-title">${escapeHtml(entry.title)}</h4>
    ${paragraphs}
    ${bulletsHtml}
    ${tipHtml}
    <div class="help-pop-foot">
      <button type="button" class="help-pop-ack" data-help-dismiss="true">我知道了</button>
    </div>
  `;
}

function readSafeAreaTopPx(container: HTMLElement): number {
  if (typeof window === 'undefined') return 0;
  const protoStrip = container.querySelector<HTMLElement>('.proto-strip');
  if (protoStrip) {
    const pt = parseFloat(window.getComputedStyle(protoStrip).paddingTop || '0');
    if (Number.isFinite(pt) && pt > 8) return Math.round(pt - 8);
  }
  const envVal = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--safe-top') || '0');
  return Number.isFinite(envVal) && envVal > 0 ? Math.round(envVal) : 0;
}

function readSafeAreaBottomPx(container: HTMLElement): number {
  if (typeof window === 'undefined') return 0;
  const bottomNav = container.querySelector<HTMLElement>('.bottom-nav');
  if (bottomNav) {
    const pb = parseFloat(window.getComputedStyle(bottomNav).paddingBottom || '0');
    if (Number.isFinite(pb) && pb > 0) return Math.round(pb);
  }
  return 0;
}

function positionPopover(rt: PopoverRuntime, trigger: HTMLElement, entry: HelpEntry): void {
  const { container, card, caret } = rt;
  const forceSheet = trigger.dataset.helpMode === 'sheet' || (entry.bullets && entry.bullets.length >= 3);

  const containerRect = container.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  const hasRealLayout = containerRect.width > 0 && containerRect.height > 0 && triggerRect.width > 0;

  card.classList.remove('is-sheet', 'is-floating', 'place-below', 'place-above');
  card.style.top = '';
  card.style.bottom = '';
  card.style.left = '';
  card.style.right = '';
  caret.style.left = '';

  if (forceSheet || !hasRealLayout) {
    card.classList.add('is-sheet');
    return;
  }

  card.classList.add('is-floating');

  const padX = 12;
  const padTop = Math.max(28, readSafeAreaTopPx(container) + 12);
  const padBottom = Math.max(12, readSafeAreaBottomPx(container) + 12);
  const gap = 10;
  const maxW = Math.min(316, containerRect.width - padX * 2);
  card.style.width = `${Math.max(220, maxW)}px`;

  const cardWidth = card.offsetWidth || maxW;
  const cardHeight = card.offsetHeight || 184;

  const triggerCenterX = triggerRect.left - containerRect.left + triggerRect.width / 2;
  const triggerTopRel = triggerRect.top - containerRect.top;
  const triggerBottomRel = triggerRect.bottom - containerRect.top;

  const spaceBelow = containerRect.height - triggerBottomRel - padBottom;
  const spaceAbove = triggerTopRel - padTop;

  if (spaceBelow < cardHeight + gap && spaceAbove < cardHeight + gap) {
    card.classList.remove('is-floating');
    card.classList.add('is-sheet');
    card.style.width = '';
    return;
  }

  let left = triggerCenterX - cardWidth / 2;
  left = Math.max(padX, Math.min(left, containerRect.width - cardWidth - padX));
  card.style.left = `${Math.round(left)}px`;

  const caretOffset = Math.max(18, Math.min(cardWidth - 18, triggerCenterX - left));
  caret.style.left = `${Math.round(caretOffset)}px`;

  if (spaceBelow >= cardHeight + gap || spaceBelow >= spaceAbove) {
    const top = Math.min(triggerBottomRel + gap, containerRect.height - cardHeight - padBottom);
    card.style.top = `${Math.max(padTop, Math.round(top))}px`;
    card.classList.add('place-below');
  } else {
    const top = Math.max(padTop, triggerTopRel - cardHeight - gap);
    card.style.top = `${Math.round(top)}px`;
    card.classList.add('place-above');
  }
}

export function isHelpPopoverOpen(): boolean {
  return Boolean(runtime && !runtime.overlay.classList.contains('hidden'));
}

export function dismissHelpPopover(restoreFocus = false): boolean {
  if (!runtime || runtime.overlay.classList.contains('hidden')) return false;
  const prevTrigger = runtime.activeTrigger;
  runtime.overlay.classList.add('hidden');
  runtime.overlay.classList.remove('is-open');
  if (prevTrigger) {
    prevTrigger.setAttribute('aria-expanded', 'false');
    prevTrigger.classList.remove('is-active');
  }
  runtime.activeTrigger = null;
  runtime.activeKey = null;
  if (restoreFocus && prevTrigger && document.contains(prevTrigger)) {
    prevTrigger.focus();
  }
  return true;
}

export function openHelpPopover(trigger: HTMLElement, explicitKey?: string): boolean {
  if (!runtime) {
    initHelpPopover();
  }
  if (!runtime) return false;

  const key = explicitKey || trigger.dataset.helpKey || trigger.dataset.helpTitle || '';
  if (isHelpPopoverOpen() && runtime.activeTrigger === trigger) {
    dismissHelpPopover(false);
    return false;
  }

  const entry = explicitKey && HELP_DICTIONARY[explicitKey] ? HELP_DICTIONARY[explicitKey] : resolveHelpEntry(trigger);
  if (!entry) return false;

  if (runtime.activeTrigger && runtime.activeTrigger !== trigger) {
    runtime.activeTrigger.setAttribute('aria-expanded', 'false');
    runtime.activeTrigger.classList.remove('is-active');
  }

  const content = runtime.overlay.querySelector<HTMLElement>('#help-popover-content');
  if (content) {
    content.innerHTML = renderCardMarkup(entry);
  }

  runtime.activeTrigger = trigger;
  runtime.activeKey = key;
  trigger.setAttribute('aria-expanded', 'true');
  trigger.classList.add('is-active');

  runtime.overlay.classList.remove('hidden');
  positionPopover(runtime, trigger, entry);

  runtime.overlay.classList.remove('is-open');
  void runtime.overlay.offsetWidth;
  runtime.overlay.classList.add('is-open');

  void triggerHaptic('light');
  return true;
}

export function initHelpPopover(containerEl?: HTMLElement | null): void {
  if (runtime) {
    runtime.cleanup();
    runtime = null;
  }

  const container = containerEl || document.getElementById('app-shell') || document.body;
  const { overlay, card, caret } = ensureOverlayMounted(container);

  const onDocumentClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const dismissTarget = target.closest<HTMLElement>('[data-help-dismiss]');
    if (dismissTarget && overlay.contains(dismissTarget)) {
      e.preventDefault();
      e.stopPropagation();
      dismissHelpPopover(true);
      return;
    }

    const trigger = target.closest<HTMLElement>('[data-help-key], [data-help-body]');
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      openHelpPopover(trigger);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isHelpPopoverOpen()) {
      e.preventDefault();
      e.stopPropagation();
      dismissHelpPopover(true);
    }
  };

  const onResizeOrScroll = () => {
    if (!runtime || !isHelpPopoverOpen() || !runtime.activeTrigger) return;
    const entry = resolveHelpEntry(runtime.activeTrigger);
    if (entry) {
      positionPopover(runtime, runtime.activeTrigger, entry);
    }
  };

  document.addEventListener('click', onDocumentClick, true);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', onResizeOrScroll, { passive: true });

  const onAnyScroll = (e: Event) => {
    if (!isHelpPopoverOpen() || !card.classList.contains('is-floating')) return;
    if (e.target instanceof Node && card.contains(e.target)) return;
    dismissHelpPopover(false);
  };
  container.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });

  runtime = {
    overlay,
    card,
    caret,
    activeTrigger: null,
    activeKey: null,
    container,
    cleanup: () => {
      document.removeEventListener('click', onDocumentClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResizeOrScroll);
      container.removeEventListener('scroll', onAnyScroll, true);
      overlay.classList.add('hidden');
      overlay.classList.remove('is-open');
    }
  };
}
