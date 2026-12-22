import type { VisualStyle } from '../types/domain';
import { BUILTIN_VISUAL_STYLES } from '../data/constants';
import { syncNativeStatusBar } from '../services/nativeBridge';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#FFFFFF').replace('#', '');
  if (clean.length !== 6) return { r: 255, g: 255, b: 255 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

export function isDarkHex(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.48;
}

export function applyVisualStyle(styleObj?: VisualStyle): void {
  const style = styleObj || BUILTIN_VISUAL_STYLES[0];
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

  if (shell) {
    shell.classList.toggle('is-dark-theme', dark);
    shell.classList.toggle('hide-card-seq', !style.show_seq);
    shell.classList.toggle('hide-card-price', !style.show_price);
    shell.classList.toggle('hide-card-loc', !style.show_location);
  }

  void syncNativeStatusBar(dark, style.bg_paper);
}
