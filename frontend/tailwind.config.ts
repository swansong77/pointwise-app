import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { colorRefs, cssVariables, DARK, LIGHT, SOLID } from './src/lib/palette';

const { surface, ...colors } = colorRefs(LIGHT);
const dark = { ...cssVariables(DARK), 'color-scheme': 'dark' };

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors,
      // white as a background is a surface and follows the theme; white as text or a line stays white
      backgroundColor: { white: surface, ...SOLID },
      gradientColorStops: { white: surface },
      ringOffsetColor: { DEFAULT: 'rgb(var(--c-surface))' },
      borderColor: { DEFAULT: 'rgb(var(--c-slate-200))' },
    },
  },
  plugins: [
    // light unless the person chose otherwise; the choice is on <html data-theme> (src/lib/theme.ts)
    plugin(({ addBase }) =>
      addBase({
        ':root': { ...cssVariables(LIGHT), 'color-scheme': 'light' },
        ':root[data-theme="dark"]': dark,
        '@media (prefers-color-scheme: dark)': { ':root[data-theme="system"]': dark },
      }),
    ),
  ],
} satisfies Config;
