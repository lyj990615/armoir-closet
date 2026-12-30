import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WardrobeRepository } from '../src/data/db';
import { ArmoirMobileApp } from '../src/ui/appController';

describe('ArmoirMobileApp — End-to-End Mobile UI Flow Audit', () => {
  let repo: WardrobeRepository;

  beforeEach(async () => {
    const htmlPath = path.resolve(__dirname, '../index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    document.body.innerHTML = bodyMatch ? bodyMatch[1] : '';
    document.body.className = '';
    // Mock scrollIntoView for jsdom
    Element.prototype.scrollIntoView = vi.fn();

    repo = new WardrobeRepository();
    await repo.resetAll();
    const app = new ArmoirMobileApp(repo);
    await app.mount();
  });

  it('renders clean closed doors with pure Armoir wordmark, no bottom space bar, and Cool White theme', () => {
    expect(document.getElementById('door-space-pills')).toBeNull();
    expect(document.querySelector('.door-brand-wrap .armoir-wordmark')).not.toBeNull();
    expect(document.getElementById('door-wardrobe-meta')?.textContent).toBe('07 ITEMS');
    expect(document.documentElement.style.getPropertyValue('--bg-paper')).toBe('#FFFFFF');
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#23436B');
    expect(document.documentElement.style.getPropertyValue('--accent-rgb')).toBe('35, 67, 107');
  });

  it('opens doors into space-linked Category Hub without "全部单品" card and balances odd grids', () => {
    vi.useFakeTimers();
    document.getElementById('btn-open-closet-doors')!.click();
    vi.advanceTimersByTime(800);
    vi.useRealTimers();

    const hub = document.getElementById('closet-categories-view')!;
    expect(hub.classList.contains('hidden')).toBe(false);

    // Master closet (sp_1) has outerwear, top, bottom -> 3 category cards + 1 quick-add = 4 cards
    const cards = Array.from(document.querySelectorAll('#category-cards-grid .cat-hub-card'));
    expect(cards.length).toBe(4);
    expect(cards.some((c) => c.textContent?.includes('全部单品'))).toBe(false);
    expect(cards[3].hasAttribute('data-hub-quick-capture')).toBe(true);

    // Switch to Entryway (sp_2): shoes & bag -> 2 category cards (even, no orphan)
    const entryPill = document.querySelector<HTMLButtonElement>('[data-hub-space="sp_2"]')!;
    entryPill.click();
    const entryCards = Array.from(document.querySelectorAll('#category-cards-grid .cat-hub-card'));
    expect(entryCards.length).toBe(2);
    expect(entryCards.map((c) => c.getAttribute('data-enter-category'))).toEqual(['shoes', 'bag']);
  });

  it('filters gallery by clicked closet category, toggles to all closets, and spotlights garment via 找到它', () => {
    vi.useFakeTimers();
    document.getElementById('btn-open-closet-doors')!.click();
    vi.advanceTimersByTime(800);
    vi.useRealTimers();

    // Enter Outerwear inside sp_1
    document.querySelector<HTMLButtonElement>('[data-enter-category="outerwear"]')!.click();
    expect(document.getElementById('closet-gallery-wrap')!.classList.contains('hidden')).toBe(false);
    expect(document.querySelectorAll('#garment-grid .garment-card').length).toBe(2);
    expect(document.getElementById('gallery-scope-bar')!.textContent).toContain('当前衣柜 · 主卧大衣柜');

    // Toggle to all closets
    document.querySelector<HTMLButtonElement>('[data-toggle-scope="all"]')!.click();
    expect(document.getElementById('gallery-scope-bar')!.textContent).toContain('全部衣柜空间');

    // Open garment detail -> defaults to clean 'ai' studio exhibition mode (no split compare slider)
    document.querySelector<HTMLButtonElement>('[data-open-detail="g_1"]')!.click();
    expect(document.getElementById('modal-detail')!.classList.contains('hidden')).toBe(false);
    expect(document.querySelector('#detail-view-switch [data-mode="ai"]')?.classList.contains('active')).toBe(true);
    expect(document.getElementById('compare-handle')).toBeNull();

    // User can switch smoothly to Before/After split 'compare' and back to 'original' or 'ai'
    document.querySelector<HTMLButtonElement>('#detail-view-switch [data-mode="compare"]')!.click();
    expect(document.querySelector('#detail-view-switch [data-mode="compare"]')?.classList.contains('active')).toBe(true);
    expect(document.getElementById('compare-handle')).not.toBeNull();
    expect(document.getElementById('compare-after-layer')).not.toBeNull();

    document.querySelector<HTMLButtonElement>('#detail-view-switch [data-mode="original"]')!.click();
    expect(document.querySelector('#detail-view-switch [data-mode="original"]')?.classList.contains('active')).toBe(true);
    expect(document.querySelector('#detail-canvas-box .raw-layer')).not.toBeNull();
    expect(document.getElementById('compare-handle')).toBeNull();

    document.querySelector<HTMLButtonElement>('#detail-view-switch [data-mode="ai"]')!.click();
    expect(document.querySelector('#detail-view-switch [data-mode="ai"]')?.classList.contains('active')).toBe(true);
    expect(document.getElementById('compare-handle')).toBeNull();

    // Click "找到它" -> spotlights garment in blueprint
    document.getElementById('btn-detail-locate')!.click();
    expect(document.getElementById('modal-detail')!.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('closet-blueprint-view')!.classList.contains('hidden')).toBe(false);
    expect(document.querySelector('.bp-module.located-target')?.getAttribute('data-bp-zone')).toBe('zn_1');
  });

  it('switches themes dynamically and uses in-app dialog instead of native window.confirm', () => {
    document.getElementById('nav-profile')!.click();
    document.querySelector<HTMLButtonElement>('[data-apply-style="vs_film_darkroom"]')!.click();

    expect(document.getElementById('app-shell')!.classList.contains('is-dark-theme')).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--bg-paper')).toBe('#12161B');

    // Reset button opens in-app editorial dialog (never native window.confirm)
    document.getElementById('btn-reset-demo')!.click();
    expect(document.getElementById('modal-dialog')!.classList.contains('hidden')).toBe(false);
    document.getElementById('btn-dialog-cancel')!.click();
    expect(document.getElementById('modal-dialog')!.classList.contains('hidden')).toBe(true);
  });

  it('prevents page reload on edit-form submit and flags unassigned items in Category Hub', async () => {
    // Open doors and enter gallery -> detail -> edit form
    vi.useFakeTimers();
    document.getElementById('btn-open-closet-doors')!.click();
    vi.advanceTimersByTime(800);
    vi.useRealTimers();

    document.querySelector<HTMLButtonElement>('[data-enter-category="outerwear"]')!.click();
    document.querySelector<HTMLButtonElement>('[data-open-detail="g_1"]')!.click();
    document.getElementById('btn-detail-edit')!.click();

    // Clear garment location and submit edit form via Enter key event
    (document.getElementById('f-loc-zone') as HTMLSelectElement).value = '';
    const form = document.getElementById('edit-form') as HTMLFormElement;
    const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(submitEvent);

    expect(submitEvent.defaultPrevented).toBe(true);
    expect(document.getElementById('modal-edit')!.classList.contains('hidden')).toBe(true);

    // Return to Category Hub -> all-spaces link now flags 1 unassigned item
    document.getElementById('btn-close-detail')!.click();
    document.getElementById('btn-back-categories')!.click();
    expect(document.getElementById('btn-cat-hub-all-spaces')?.textContent).toContain('含 1 件未分配');
  });

  it('captures photo first and jumps directly to the entry form without creating orphan items on retake', async () => {
    const initialCount = (await repo.loadState()).garments.length;

    // 1) Tap bottom Capture button -> Camera opens
    document.getElementById('nav-capture')!.click();
    expect(document.getElementById('modal-capture')!.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('modal-edit')!.classList.contains('hidden')).toBe(true);

    // 2) Take photo (demo shot) -> Camera closes and jumps straight to Entry Form (#modal-edit)
    vi.useFakeTimers();
    document.getElementById('btn-demo-shot')!.click();
    vi.advanceTimersByTime(200);
    vi.useRealTimers();

    expect(document.getElementById('modal-capture')!.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('modal-edit')!.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('edit-modal-title')?.textContent).toBe('录入单品信息');
    expect(document.getElementById('edit-capture-banner')!.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('btn-cancel-edit')?.textContent).toBe('← 重拍');

    // 3) Click "← 重拍" -> returns to camera with ZERO orphan garments created
    document.getElementById('btn-cancel-edit')!.click();
    expect(document.getElementById('modal-edit')!.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('modal-capture')!.classList.contains('hidden')).toBe(false);
    expect((await repo.loadState()).garments.length).toBe(initialCount);

    // 4) Shoot again -> edit name & price -> save directly into closet gallery
    vi.useFakeTimers();
    document.getElementById('btn-demo-shot')!.click();
    vi.advanceTimersByTime(200);
    vi.useRealTimers();

    const nameInput = document.getElementById('f-name') as HTMLInputElement;
    nameInput.value = '新拍手工羊绒大衣';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    (document.getElementById('f-price') as HTMLInputElement).value = '2480';

    document.getElementById('btn-save-new-primary')!.click();
    await new Promise((r) => setTimeout(r, 40));

    expect(document.getElementById('modal-edit')!.classList.contains('hidden')).toBe(true);
    const savedState = await repo.loadState();
    expect(savedState.garments.length).toBe(initialCount + 1);
    expect(savedState.garments[0].name).toBe('新拍手工羊绒大衣');
    expect(savedState.garments[0].price).toBe(2480);
  });
});
