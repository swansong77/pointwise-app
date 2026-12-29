import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Loading } from '../src/components/ui';

describe('Loading', () => {
  it('waits, and when the data cannot be loaded says so and offers another try', () => {
    const refetch = vi.fn();
    const { rerender } = render(<Loading q={{ isError: false, error: null, refetch }} label="Reviewing your cards" />);
    expect(screen.getByRole('status').textContent).toContain('Reviewing your cards');
    rerender(<Loading q={{ isError: true, error: new Error('The server is busy.'), refetch }} />);
    expect(screen.getByRole('alert').textContent).toContain('The server is busy.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledOnce();
  });
});
