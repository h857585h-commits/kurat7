import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { MAX_MEDIA_BYTES, mediaUploadDetails, mediaUrlIsLegacy, normalizeMediaReference, parseMediaReference } from '@/lib/media';
import { signMediaReference, verifyMediaToken } from '@/lib/media.server';
import { compactSnapshot, readSnapshotCache, writeSnapshotCache } from '@/lib/snapshot-cache';
import { backupRows } from '@/lib/backup.server';

const uuid = '12345678-1234-1234-1234-123456789abc';
const publicPath = `/api/media/public/12/${uuid}.webp`;
const privatePath = `/api/media/private/12/chat-44/${uuid}.webm`;
const snapshot = (me: number | null = null) => ({ teams: [], posts: [], me: me === null ? null : { id: me }, dbError: null } as unknown as Snapshot);

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); localStorage.clear(); });

describe('persistent media references', () => {
  it('parses public and private paths and strips preview tokens without exposing ownership', () => {
    expect(parseMediaReference(publicPath)).toMatchObject({ scope: 'public', ownerId: 12, objectPath: `12/${uuid}.webp` });
    expect(parseMediaReference(`${privatePath}?v=12&e=123&s=abc`)).toMatchObject({ scope: 'private', ownerId: 12, conversationId: 44 });
    expect(normalizeMediaReference(`${privatePath}?v=12&e=123&s=abc`, 12)).toBe(privatePath);
    expect(() => normalizeMediaReference(privatePath, 13)).toThrow('مستخدم آخر');
    expect(parseMediaReference('/api/media/private/12/../../secret')).toBeNull();
    expect(parseMediaReference('/api/media/public/0/file.webp')).toBeNull();
  });

  it('validates uploads and recognizes legacy media including codec parameters', () => {
    expect(mediaUploadDetails('image', 'image/jpg', 'photo.jpg', 100)).toEqual({ type: 'image/jpeg', extension: 'jpg' });
    expect(mediaUploadDetails('audio', 'audio/webm;codecs=opus', 'voice.webm', 100)).toEqual({ type: 'audio/webm', extension: 'webm' });
    expect(mediaUploadDetails('file', 'application/octet-stream', 'report.pdf', 100)).toEqual({ type: 'application/pdf', extension: 'pdf' });
    expect(() => mediaUploadDetails('file', 'text/html', 'index.html', 100)).toThrow();
    expect(() => mediaUploadDetails('video', 'video/mp4', 'large.mp4', MAX_MEDIA_BYTES + 1)).toThrow();
    expect(mediaUrlIsLegacy('data:audio/webm;codecs=opus;base64,AAAA', 'audio')).toBe(true);
    expect(mediaUrlIsLegacy('data:text/html;base64,AAAA', 'file')).toBe(false);
  });

  it('issues expiring viewer-bound tokens and rejects tampering', () => {
    vi.stubEnv('MEDIA_SIGNING_SECRET', 'unit-test-secret');
    const signed = signMediaReference(privatePath, 12);
    const url = new URL(signed, 'https://example.test');
    expect(verifyMediaToken(privatePath, url.searchParams.get('s'), url.searchParams.get('v'), url.searchParams.get('e'))).toBe(12);
    expect(verifyMediaToken(privatePath, url.searchParams.get('s'), '13', url.searchParams.get('e'))).toBe(false);
    expect(verifyMediaToken(`${privatePath}x`, url.searchParams.get('s'), '12', url.searchParams.get('e'))).toBe(false);
    expect(verifyMediaToken(privatePath, url.searchParams.get('s'), '12', '1000000000')).toBe(false);
    expect(signMediaReference(publicPath, 12)).toBe(publicPath);
  });
});

describe('offline snapshot storage', () => {
  it('scopes cached snapshots by account and never reuses a private legacy cache anonymously', async () => {
    vi.stubGlobal('indexedDB', undefined);
    localStorage.setItem('manar-offline-snapshot', JSON.stringify(snapshot(9)));
    expect(await readSnapshotCache('anon')).toBeNull();
    await writeSnapshotCache('account-a', snapshot(1));
    await writeSnapshotCache('account-b', snapshot(2));
    expect((await readSnapshotCache('account-a'))?.me?.id).toBe(1);
    expect((await readSnapshotCache('account-b'))?.me?.id).toBe(2);
    expect(await readSnapshotCache('anon')).toBeNull();
    await writeSnapshotCache('anon', snapshot());
    expect(await readSnapshotCache('anon')).toMatchObject({ me: null });
  });

  it('does not overwrite a valid cache with database errors or let quota errors escape', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await writeSnapshotCache('account-a', snapshot(1));
    await writeSnapshotCache('account-a', { ...snapshot(1), dbError: 'unavailable' });
    expect((await readSnapshotCache('account-a'))?.dbError).toBeNull();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota', 'QuotaExceededError'); });
    await expect(writeSnapshotCache('account-b', snapshot(2))).resolves.toBeUndefined();
    setItem.mockRestore();
  });

  it('compacts large legacy media without altering dates or normal URLs', () => {
    const data = { ...snapshot(), posts: [{ mediaUrl: 'data:image/png;base64,' + 'A'.repeat(30000), mediaUrls: ['data:image/png;base64,' + 'A'.repeat(30000), publicPath], createdAt: new Date('2026-01-02T00:00:00Z') }] } as unknown as Snapshot;
    const result = compactSnapshot(data)!;
    expect(result.posts[0].mediaUrl).toBe('');
    expect(result.posts[0].mediaUrls).toEqual([publicPath]);
    expect((result.posts[0] as unknown as { createdAt: string }).createdAt).toBe('2026-01-02T00:00:00.000Z');
  });
});

describe('backup preservation', () => {
  it('keeps legacy team media and strips authentication secrets from imports', () => {
    const data = backupRows({ app: 'fuhud-football', teams: [{ id: 1, name: 'Team', logo: 'data:image/png;base64,AAAA' }], users: [{ id: 2, email: 'a@example.test', passwordHash: 'secret', authId: uuid, createdAt: '2026-01-02T00:00:00Z' }], events: [{ id: 3 }] });
    expect(data.teams[0].logo).toBe('data:image/png;base64,AAAA');
    expect(data.users[0]).not.toHaveProperty('passwordHash');
    expect(data.users[0]).not.toHaveProperty('authId');
    expect(data.users[0].createdAt).toEqual(new Date('2026-01-02T00:00:00Z'));
    expect(data.matchEvents).toEqual([{ id: 3 }]);
  });

  it('rejects invalid IDs and backup formats before writing', () => {
    expect(() => backupRows({ app: 'wrong', teams: [] })).toThrow();
    expect(() => backupRows({ app: 'manar-football', teams: [{ id: -1 }] })).toThrow();
  });
});
