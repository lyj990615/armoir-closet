import { describe, expect, it } from 'vitest';
import { computeWhiteBalanceGains, matchPaletteColor } from '../src/services/studioProcessor';

describe('studioProcessor — zero-hallucination color & lighting math', () => {
  it('matches standard garment RGB values accurately to ARMOIR 12-color palette', () => {
    expect(matchPaletteColor(26, 25, 24)).toBe('黑');
    expect(matchPaletteColor(246, 245, 242)).toBe('白');
    expect(matchPaletteColor(225, 216, 198)).toBe('米杏');
    expect(matchPaletteColor(198, 82, 44)).toBe('赤陶');
    expect(matchPaletteColor(72, 98, 78)).toBe('苔绿');
    expect(matchPaletteColor(52, 80, 114)).toBe('靛蓝');
    expect(matchPaletteColor(125, 45, 52)).toBe('酒红');
  });

  it('detects high-variance patterned fabrics as 花色', () => {
    expect(matchPaletteColor(130, 120, 110, 82)).toBe('花色');
  });

  it('computes safe clamped gray-world white balance gains without over-shifting', () => {
    // Warm indoor yellow lighting cast (R high, B low)
    const [rGain, gGain, bGain] = computeWhiteBalanceGains(210, 185, 130);
    expect(rGain).toBeLessThan(1);
    expect(bGain).toBeGreaterThan(1);
    // Clamped within gentle safe bounds so dyes never clip
    expect(rGain).toBeGreaterThanOrEqual(0.84);
    expect(gGain).toBeGreaterThanOrEqual(0.84);
    expect(gGain).toBeLessThanOrEqual(1.22);
    expect(bGain).toBeLessThanOrEqual(1.22);

    // Neutral light yields ~1.0 gains
    const [nr, ng, nb] = computeWhiteBalanceGains(160, 160, 160);
    expect(nr).toBeCloseTo(1, 3);
    expect(ng).toBeCloseTo(1, 3);
    expect(nb).toBeCloseTo(1, 3);
  });
});
