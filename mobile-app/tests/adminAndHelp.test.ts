import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILTIN_VISUAL_STYLES } from '../src/data/constants';
import { WardrobeRepository } from '../src/data/db';
import { ArmoirMobileApp } from '../src/ui/appController';
import { HELP_DICTIONARY, isHelpPopoverOpen } from '../src/ui/helpPopover';
import { applyVisualStyle, getAccentInk } from '../src/ui/themeEngine';

describe('ARMOIR Admin Control Center & Unified (?) Help-Circle System', () => {
  let repo: WardrobeRepository;

  beforeEach(async () => {
    const htmlPath = path.resolve(__dirname, '../index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    document.body.innerHTML = bodyMatch ? bodyMatch[1] : '';
    document.body.className = '';
    Element.prototype.scrollIntoView = vi.fn();

    repo = new WardrobeRepository();
    await repo.resetAll();
    const app = new ArmoirMobileApp(repo);
    await app.mount();

    // Navigate directly to Admin / Control Center tab
    document.getElementById('nav-profile')!.click();
  });

  it('has zero nested <button> tags and zero prose hint clutter in Admin / Advanced / API modals', () => {
    const scopeIds = ['view-profile', 'modal-style-studio', 'modal-advanced-settings', 'modal-api-settings'];
    for (const id of scopeIds) {
      const root = document.getElementById(id)!;
      expect(root.querySelector('button button')).toBeNull();
      expect(root.querySelector('.panel-hint')).toBeNull();
      expect(root.querySelector('.pro-notice-text')).toBeNull();
    }
  });

  it('validates 100% of DOM data-help-key triggers against HELP_DICTIONARY and opens/closes cleanly', () => {
    const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-help-key]'));
    expect(triggers.length).toBeGreaterThanOrEqual(15);

    const missingKeys: string[] = [];
    for (const btn of triggers) {
      const key = btn.dataset.helpKey!;
      const entry = HELP_DICTIONARY[key];
      if (!entry || !entry.title || !entry.body) {
        missingKeys.push(key);
      }
    }
    expect(missingKeys).toEqual([]);

    // Clicking a help button inside a section opens popover WITHOUT triggering navigation
    const bentoHelpBtn = document.querySelector<HTMLButtonElement>('[data-help-key="bento_blueprint"]')!;
    bentoHelpBtn.click();

    expect(isHelpPopoverOpen()).toBe(true);
    expect(document.getElementById('view-profile')!.classList.contains('active')).toBe(true);
    expect(document.getElementById('help-popover-title')?.textContent).toBe(HELP_DICTIONARY.bento_blueprint.title);
    expect(bentoHelpBtn.getAttribute('aria-expanded')).toBe('true');

    // Escape key dismisses popover cleanly
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(isHelpPopoverOpen()).toBe(false);
    expect(bentoHelpBtn.getAttribute('aria-expanded')).toBe('false');

    // Open another help trigger and dismiss via "我知道了" button
    const assetHelpBtn = document.querySelector<HTMLButtonElement>('[data-help-key="asset_total"]')!;
    assetHelpBtn.click();
    expect(isHelpPopoverOpen()).toBe(true);
    expect(document.getElementById('help-popover-title')?.textContent).toBe(HELP_DICTIONARY.asset_total.title);
    document.querySelector<HTMLButtonElement>('.help-pop-ack')!.click();
    expect(isHelpPopoverOpen()).toBe(false);

    // Open and dismiss via backdrop click
    const dnaHelpBtn = document.querySelector<HTMLButtonElement>('[data-help-key="color_dna"]')!;
    dnaHelpBtn.click();
    expect(isHelpPopoverOpen()).toBe(true);
    document.querySelector<HTMLElement>('.help-popover-backdrop')!.click();
    expect(isHelpPopoverOpen()).toBe(false);
  });

  it('renders Hero Vault exact valuation, Color DNA, and interactive KPI slots', () => {
    expect(document.getElementById('stat-total-value')?.textContent).toContain('¥8,500');
    expect(document.getElementById('stat-active-count')?.textContent).toBe('7');
    expect(document.getElementById('stat-archived-count')?.textContent).toBe('1');
    expect(document.getElementById('stat-avg-price')?.textContent).toContain('均价');
    expect(document.querySelectorAll('#wardrobe-color-dna .vault-dna-seg').length).toBeGreaterThan(0);
    expect(document.getElementById('wardrobe-color-dna-text')?.textContent).toContain('色相基因');

    // Clicking archived KPI slot navigates to archived gallery view showing exactly 1 archived garment
    document.getElementById('btn-hero-archived')!.click();
    expect(document.getElementById('view-closet')!.classList.contains('active')).toBe(true);
    expect(document.getElementById('closet-gallery-wrap')!.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('active-filters')?.textContent).toContain('已归档');
    expect(document.querySelectorAll('#garment-grid .garment-card').length).toBe(1);

    // Return to profile and click spaces slot -> opens blueprint view
    document.getElementById('nav-profile')!.click();
    document.getElementById('btn-hero-spaces')!.click();
    expect(document.getElementById('closet-blueprint-view')!.classList.contains('hidden')).toBe(false);
  });

  it('renders Category Donut + clickable bars and Spatial Grouped Chips', () => {
    expect(document.querySelector('#stat-category-donut svg.cat-donut-svg')).not.toBeNull();
    const catBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('#stat-category-bars [data-jump-cat]'));
    expect(catBtns.length).toBeGreaterThan(0);

    // Click first category bar -> filters gallery to that category
    const firstCatKey = catBtns[0].dataset.jumpCat!;
    catBtns[0].click();
    expect(document.getElementById('view-closet')!.classList.contains('active')).toBe(true);
    expect(document.querySelector(`.cat-tab[data-cat="${firstCatKey}"]`)?.classList.contains('active')).toBe(true);

    // Return to profile and check grouped spatial chips (3 default spaces in seed)
    document.getElementById('nav-profile')!.click();
    const groups = document.querySelectorAll('#stat-location-list .spatial-group');
    expect(groups.length).toBe(3);
    const firstZoneBtn = document.querySelector<HTMLButtonElement>('#stat-location-list [data-jump-loc]')!;
    expect(firstZoneBtn.querySelector('svg')).not.toBeNull();
    firstZoneBtn.click();
    expect(document.getElementById('closet-gallery-wrap')!.classList.contains('hidden')).toBe(false);
  });

  it('renders 2-column Mini-Gallery Theme Wall and syncs live API engine status', () => {
    const themeCards = document.querySelectorAll('#visual-style-list .style-theme-card');
    expect(themeCards.length).toBe(4);
    expect(document.querySelector('#visual-style-list .style-mini-stage')).not.toBeNull();

    // Apply Warm Paper skin -> Bento meta updates dynamically
    document.querySelector<HTMLButtonElement>('[data-apply-style="vs_warm_paper"]')!.click();
    expect(document.getElementById('bento-style-meta')?.textContent).toContain('暖纸吊牌');
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#C8522B');

    // Open Studio API settings -> live banner updates as user types endpoint URL
    document.getElementById('btn-open-api-settings')!.click();
    expect(document.getElementById('api-engine-status-pill')?.textContent).toContain('离线零幻觉本地引擎');

    const urlInput = document.getElementById('api-cutout-url') as HTMLInputElement;
    urlInput.value = 'https://proxy.example.com/cutout';
    urlInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.getElementById('api-engine-status-pill')?.textContent).toContain('云端高精度接口已配置');

    document.getElementById('btn-save-api-settings')!.click();
    expect(document.getElementById('bento-studio-meta')?.textContent).toBe('云端代理已连');
  });

  it('computes high-contrast --accent-ink dynamically for Darkroom (#7FA5D6 -> #0E131B) and Cool White (#23436B -> #FFFFFF)', () => {
    expect(getAccentInk('#7FA5D6')).toBe('#0E131B');
    expect(getAccentInk('#23436B')).toBe('#FFFFFF');

    const darkroom = BUILTIN_VISUAL_STYLES.find((s) => s.id === 'vs_film_darkroom')!;
    applyVisualStyle(darkroom);
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#7FA5D6');
    expect(document.documentElement.style.getPropertyValue('--accent-ink')).toBe('#0E131B');

    const coolWhite = BUILTIN_VISUAL_STYLES.find((s) => s.id === 'vs_cool_white')!;
    applyVisualStyle(coolWhite);
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#23436B');
    expect(document.documentElement.style.getPropertyValue('--accent-ink')).toBe('#FFFFFF');
  });

  it('opens #modal-advanced-settings from top-right gear and dismisses it before showing reset confirm dialog', () => {
    const advModal = document.getElementById('modal-advanced-settings')!;
    const dialogModal = document.getElementById('modal-dialog')!;
    expect(advModal.classList.contains('hidden')).toBe(true);

    // 1) Click gear button -> opens advanced settings drawer
    document.getElementById('btn-open-advanced-settings')!.click();
    expect(advModal.classList.contains('hidden')).toBe(false);

    // 2) Close button dismisses advanced settings drawer
    document.getElementById('btn-close-advanced-settings')!.click();
    expect(advModal.classList.contains('hidden')).toBe(true);

    // 3) Reopen gear -> click reset -> closes advanced settings first, then shows in-app confirm dialog
    document.getElementById('btn-open-advanced-settings')!.click();
    expect(advModal.classList.contains('hidden')).toBe(false);

    document.getElementById('btn-reset-demo')!.click();
    expect(advModal.classList.contains('hidden')).toBe(true);
    expect(dialogModal.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('dialog-title')?.textContent).toBe('重置本地数据');

    document.getElementById('btn-dialog-cancel')!.click();
    expect(dialogModal.classList.contains('hidden')).toBe(true);

    // 4) Reopen gear -> click API settings -> closes advanced settings before opening API modal
    document.getElementById('btn-open-advanced-settings')!.click();
    document.getElementById('btn-open-api-settings')!.click();
    expect(advModal.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('modal-api-settings')!.classList.contains('hidden')).toBe(false);
  });
});
