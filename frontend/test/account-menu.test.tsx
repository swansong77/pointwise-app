import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AccountMenu } from '../src/components/account-menu';

describe('AccountMenu', () => {
  it('opens to who is signed in, settings and signing out; Escape closes it and returns to the button', () => {
    const out = vi.fn();
    render(<AccountMenu name="Jordan Rivera" email="jordan@example.com" settingsHref="/settings" onSignOut={out} />);
    const button = screen.getByRole('button', { name: 'Account: Jordan Rivera' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(screen.getByText('jordan@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('account-menu')).toBeNull();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(out).toHaveBeenCalledOnce();
  });
  it('closes when you press somewhere else', () => {
    render(<AccountMenu name="Jordan" settingsHref="/settings" onSignOut={() => undefined} />);
    fireEvent.click(screen.getByTestId('account-button'));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByTestId('account-menu')).toBeNull();
  });
});
