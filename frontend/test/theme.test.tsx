import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeChoice } from '../src/components/theme-choice';
import { parseTheme } from '../src/lib/theme';

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.cookie = 'pw-theme=; Path=/; Max-Age=0';
});

describe('light, dark or match the device', () => {
  it('is light until someone chooses, and ignores anything it does not know', () => {
    expect([undefined, null, '', 'dark', 'system', 'light', '"><script>'].map(parseTheme)).toEqual(['light', 'light', 'light', 'dark', 'system', 'light', 'light']);
  });
  it('applies at once, is remembered in a cookie, and every control shows the same choice', () => {
    render(<><ThemeChoice /><ThemeChoice compact /></>);
    const dark = screen.getAllByRole('button', { name: 'Dark' });
    expect(screen.getAllByRole('button', { name: 'Light' })[0]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(dark[0]);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.cookie).toContain('pw-theme=dark');
    for (const b of dark) expect(b).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getAllByRole('button', { name: 'Match device' })[1]);
    expect(document.documentElement.dataset.theme).toBe('system');
  });
});
