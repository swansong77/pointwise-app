'use client';

import { useSyncExternalStore } from 'react';
import { parseTheme, THEME_COOKIE, type Theme } from '@/lib/theme';

const CHANGED = 'pw-theme-changed';

/** Applies the choice at once and remembers it on this device for a year. */
export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${THEME_COOKIE}=${t}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(CHANGED));
}

const subscribe = (f: () => void) => {
  window.addEventListener(CHANGED, f);
  return () => window.removeEventListener(CHANGED, f);
};

/** The choice in force; every control that shows it stays in step. Null while the page is drawn on the server. */
export const useTheme = (): Theme | null => useSyncExternalStore(subscribe, () => parseTheme(document.documentElement.dataset.theme), () => null);
