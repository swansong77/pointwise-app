import { describe, expect, it } from 'vitest';
import { DARK, LIGHT, SOLID } from '../src/lib/palette';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe.each([['light', LIGHT], ['dark', DARK]] as const)('%s palette', (_, p) => {
  it('text is readable on the page, on panels and on quiet fills (WCAG AA, 4.5 to 1)', () => {
    for (const step of ['600', '700', '800', '900'] as const) for (const bg of [p.surface, p.slate['50'], p.slate['100']]) expect(contrast(p.slate[step], bg), `slate-${step} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.slate['500'], p.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('each tone is readable on its own quiet fills and on a panel', () => {
    for (const tone of ['brand', 'red', 'amber', 'emerald', 'green', 'sky', 'orange', 'yellow'] as const)
      for (const step of ['800', '900'] as const) for (const bg of [p[tone]['50'], p[tone]['100'], p.surface]) expect(contrast(p[tone][step], bg), `${tone}-${step} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    for (const tone of ['brand', 'red', 'emerald'] as const) expect(contrast(p[tone]['700'], p.surface), `${tone}-700`).toBeGreaterThanOrEqual(4.5);
  });
});

it('white text is readable on every solid button, whatever the theme', () => {
  for (const bg of [SOLID.brand[600], SOLID.brand[700], SOLID.red[600], SOLID.red[700], SOLID.emerald[700], SOLID.emerald[800]]) expect(contrast('#ffffff', bg), bg).toBeGreaterThanOrEqual(4.5);
});
