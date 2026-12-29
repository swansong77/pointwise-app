/** Light, dark, or whatever the device is set to. It is kept in a cookie, so the server draws the first page in the right colors. */
export type Theme = 'light' | 'dark' | 'system';
export const THEMES: ReadonlyArray<readonly [Theme, string]> = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'Match device'],
];
export const THEME_COOKIE = 'pw-theme';

export const parseTheme = (v: string | null | undefined): Theme => (v === 'dark' || v === 'system' ? v : 'light');
