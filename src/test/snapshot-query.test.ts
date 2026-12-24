import { QueryClient, QueryObserver, focusManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { emptySnapshot, SNAPSHOT_CONNECTION_ERROR } from '@/lib/snapshot-state';

vi.mock('@/lib/app.functions', () => ({ fetchSnapshot: vi.fn() }));

import { fetchSnapshot } from '@/lib/app.functions';
import { readSnapshotCache, writeSnapshotCache } from '@/lib/snapshot-cache';
import { snapshotQuery } from '@/lib/snapshot-query';

const fetch = vi.mocked(fetchSnapshot);
const clients: QueryClient[] = [];
const client = () => { const value = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(value); return value; };
const snapshot = (id: number | null = null, team = 'المنار'): Snapshot => ({
  ...emptySnapshot(), dbError: null, fromCache: false,
  me: id === null ? null : { id } as Snapshot['me'],
  teams: [{ id: 1, name: team }] as Snapshot['teams'],
});

beforeEach(() => { vi.stubGlobal('indexedDB', undefined); localStorage.clear(); fetch.mockReset(); });
afterEach(() => { clients.splice(0).forEach(value => value.clear()); localStorage.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); focusManager.setFocused(undefined); });

describe('snapshot recovery', () => {
  it('returns a renderable error instead of throwing to the global retry page', async () => {
    fetch.mockRejectedValue(new Error('network unavailable'));
    const result = await client().fetchQuery(snapshotQuery('anon'));
    expect(result).toMatchObject({ dbError: SNAPSHOT_CONNECTION_ERROR, fromCache: false, teams: [], posts: [] });
  });

  it('preserves last good in-memory data while retrying and clears the flag when recovered', async () => {
    const queryClient = client();
    queryClient.setQueryData(['snapshot', 'anon'], snapshot());
    fetch.mockResolvedValueOnce(emptySnapshot());
    const failed = await queryClient.fetchQuery({ ...snapshotQuery('anon'), staleTime: 0 });
    expect(failed).toMatchObject({ dbError: SNAPSHOT_CONNECTION_ERROR, fromCache: true, teams: [{ name: 'المنار' }] });
    fetch.mockResolvedValueOnce(snapshot(null, 'المنار الجديد'));
    const recovered = await queryClient.fetchQuery(snapshotQuery('anon'));
    expect(recovered).toMatchObject({ dbError: null, fromCache: false, teams: [{ name: 'المنار الجديد' }] });
  });

  it('uses persisted data only for its account and never replaces it with an error', async () => {
    await writeSnapshotCache('account-a', snapshot(7, 'حساب أ'));
    await writeSnapshotCache('account-b', snapshot(8, 'حساب ب'));
    fetch.mockRejectedValue(new Error('offline'));
    const accountA = await client().fetchQuery(snapshotQuery('account-a'));
    expect(accountA).toMatchObject({ fromCache: true, me: { id: 7 }, teams: [{ name: 'حساب أ' }] });
    const anonymous = await client().fetchQuery(snapshotQuery('anon'));
    expect(anonymous).toMatchObject({ fromCache: false, teams: [] });
    expect((await readSnapshotCache('account-a'))?.dbError).toBeNull();
  });

  it('does not expose a signed-in response to an anonymous query', async () => {
    fetch.mockResolvedValue(snapshot(7));
    const result = await client().fetchQuery(snapshotQuery('anon'));
    expect(result).toMatchObject({ fromCache: false, me: null, teams: [] });
  });

  it('automatically retries failed data while the page is active', async () => {
    vi.useFakeTimers();
    focusManager.setFocused(true);
    const queryClient = client();
    fetch.mockResolvedValueOnce(emptySnapshot()).mockResolvedValueOnce(snapshot());
    const observer = new QueryObserver(queryClient, snapshotQuery('anon'));
    const unsubscribe = observer.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.getCurrentResult().data?.dbError).toBe(SNAPSHOT_CONNECTION_ERROR);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(observer.getCurrentResult().data?.dbError).toBeNull();
    unsubscribe();
  });
});
