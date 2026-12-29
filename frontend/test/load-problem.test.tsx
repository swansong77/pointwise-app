import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoadProblem } from '../src/components/load-problem';
import { ApiError } from '../src/lib/api';

function Page({ load, says }: { load: () => Promise<string>; says?: boolean }) {
  const q = useQuery({ queryKey: ['x'], queryFn: load });
  return <p>{q.data ?? (says && q.isError ? <span role="alert">Its own message</span> : 'nothing')}</p>;
}
const show = (load: () => Promise<string>, says?: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <main>
        <LoadProblem />
        <Page load={load} says={says} />
      </main>
    </QueryClientProvider>,
  );
const settle = () => new Promise((r) => setTimeout(r, 300));

describe('LoadProblem', () => {
  it('speaks up when a page stays silent, and disappears once a new try works', async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new ApiError(500, 'down')).mockResolvedValue('your cards');
    show(load);
    expect(await screen.findByTestId('load-problem')).toHaveTextContent('couldn’t be loaded');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('your cards')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('load-problem')).toBeNull());
  });
  it('leaves a page alone that has its own message', async () => {
    show(() => Promise.reject(new ApiError(500, 'down')), true);
    expect(await screen.findByText('Its own message')).toBeInTheDocument();
    await settle();
    expect(screen.queryByTestId('load-problem')).toBeNull();
  });
  it('says nothing about an answer the page expects, such as a Pro feature', async () => {
    show(() => Promise.reject(new ApiError(403, 'Pro')));
    await settle();
    expect(screen.queryByTestId('load-problem')).toBeNull();
  });
});
