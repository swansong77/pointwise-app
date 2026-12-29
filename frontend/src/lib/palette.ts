/**
 * The app's colors, once for light and once for dark. Tailwind's classes point at CSS variables (tailwind.config.ts), so a screen written
 * with `bg-white text-slate-900` follows the theme by itself: no `dark:` classes. In dark, the steps keep their job: 50 to 200 are quiet
 * backgrounds and lines, 600 to 950 are text that must be readable on them (test/palette.test.ts checks the contrast).
 */
export type Shades = Record<string, string>;
export type Palette = Record<string, Shades | string>;

export const LIGHT = {
  surface: '#ffffff',
  /** the selected one in a row of choices: it stands above its track */
  raised: '#ffffff',
  slate: { 50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 300: '#cbd5e1', 400: '#94a3b8', 500: '#64748b', 600: '#475569', 700: '#334155', 800: '#1e293b', 900: '#0f172a', 950: '#020617' },
  brand: { 50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#1e1b4b' },
  red: { 50: '#fef2f2', 100: '#fee2e2', 200: '#fecaca', 300: '#fca5a5', 400: '#f87171', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c', 800: '#991b1b', 900: '#7f1d1d', 950: '#450a0a' },
  amber: { 50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f', 950: '#451a03' },
  emerald: { 50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b', 950: '#022c22' },
  green: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#22c55e', 600: '#16a34a', 700: '#15803d', 800: '#166534', 900: '#14532d', 950: '#052e16' },
  sky: { 50: '#f0f9ff', 100: '#e0f2fe', 200: '#bae6fd', 300: '#7dd3fc', 400: '#38bdf8', 500: '#0ea5e9', 600: '#0284c7', 700: '#0369a1', 800: '#075985', 900: '#0c4a6e', 950: '#082f49' },
  orange: { 50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 300: '#fdba74', 400: '#fb923c', 500: '#f97316', 600: '#ea580c', 700: '#c2410c', 800: '#9a3412', 900: '#7c2d12', 950: '#431407' },
  yellow: { 50: '#fefce8', 100: '#fef9c3', 200: '#fef08a', 300: '#fde047', 400: '#facc15', 500: '#eab308', 600: '#ca8a04', 700: '#a16207', 800: '#854d0e', 900: '#713f12', 950: '#422006' },
} satisfies Palette;

export const DARK: typeof LIGHT = {
  surface: '#162033',
  raised: '#3b4d6b',
  slate: { 50: '#0d1524', 100: '#223049', 200: '#2f3f5a', 300: '#475873', 400: '#8193ad', 500: '#9fb0c7', 600: '#b3c1d4', 700: '#c8d3e1', 800: '#dfe6ef', 900: '#f3f6fa', 950: '#ffffff' },
  brand: { 50: '#1f2750', 100: '#2a3468', 200: '#3b4788', 300: '#5663b3', 400: '#7480d8', 500: '#818cf8', 600: '#a5b4fc', 700: '#b7c3fd', 800: '#c7d2fe', 900: '#e0e7ff' },
  red: { 50: '#371c25', 100: '#4a232c', 200: '#71323d', 300: '#9b4550', 400: '#e06c75', 500: '#f87171', 600: '#fb8a8a', 700: '#fca5a5', 800: '#fdbaba', 900: '#fecaca', 950: '#fee2e2' },
  amber: { 50: '#33291a', 100: '#46371b', 200: '#66501f', 300: '#8d6d24', 400: '#d19a2a', 500: '#f0b13a', 600: '#f7bd4a', 700: '#fbc95c', 800: '#fcd675', 900: '#fde392', 950: '#fef0c0' },
  emerald: { 50: '#14322f', 100: '#184139', 200: '#215e4f', 300: '#2f8168', 400: '#34b98a', 500: '#34d399', 600: '#4cdba7', 700: '#6ee7b7', 800: '#8cedc7', 900: '#a7f3d0', 950: '#d1fae5' },
  green: { 50: '#16332a', 100: '#1b4232', 200: '#246045', 300: '#33835a', 400: '#3fbf73', 500: '#4ade80', 600: '#63e492', 700: '#86efac', 800: '#a0f3bd', 900: '#bbf7d0', 950: '#dcfce7' },
  sky: { 50: '#152f45', 100: '#1b3d59', 200: '#26567c', 300: '#3676a7', 400: '#45a6dd', 500: '#38bdf8', 600: '#5bc8fa', 700: '#7dd3fc', 800: '#9bdcfd', 900: '#bae6fd', 950: '#e0f2fe' },
  orange: { 50: '#35241d', 100: '#4a2f20', 200: '#6d4227', 300: '#965a31', 400: '#d98142', 500: '#fb923c', 600: '#fca45b', 700: '#fdba74', 800: '#fdc992', 900: '#fed7aa', 950: '#ffedd5' },
  yellow: { 50: '#312d1a', 100: '#443d1a', 200: '#64581d', 300: '#8a7922', 400: '#c9ae29', 500: '#facc15', 600: '#fbd638', 700: '#fde047', 800: '#fde868', 900: '#fef08a', 950: '#fef9c3' },
};

/** Fills that carry white text or stand on their own (buttons, bars, the dimming behind a dialog): the same in both themes. */
export const SOLID = {
  slate: { 900: '#020617' },
  brand: { 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca' },
  red: { 400: '#f87171', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c' },
  amber: { 500: '#f59e0b' },
  emerald: { 500: '#10b981', 700: '#047857', 800: '#065f46' },
  sky: { 500: '#0ea5e9' },
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

/** The palette as CSS variables: `--c-slate-600: 71 85 105`. */
export function cssVariables(p: Palette): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, v] of Object.entries(p)) {
    if (typeof v === 'string') out[`--c-${name}`] = channels(v);
    else for (const [step, hex] of Object.entries(v)) out[`--c-${name}-${step}`] = channels(hex);
  }
  return out;
}

/** What Tailwind's color classes point at. */
export function colorRefs(p: Palette): Record<string, Shades | string> {
  const ref = (n: string) => `rgb(var(--c-${n}) / <alpha-value>)`;
  return Object.fromEntries(Object.entries(p).map(([name, v]) => [name, typeof v === 'string' ? ref(name) : Object.fromEntries(Object.keys(v).map((step) => [step, ref(`${name}-${step}`)]))]));
}
