import type { Snapshot } from '@/lib/data';

const LEGACY_KEY = 'manar-offline-snapshot';
const DB_NAME = 'manar-offline';
const STORE = 'snapshots';
const LOCAL_LIMIT = 256 * 1024;
const IDB_LIMIT = 3 * 1024 * 1024;
const LEGACY_ARCHIVE = 'manar-offline-snapshot:legacy';
const keyFor = (authKey: string) => `manar-offline-snapshot:v2:${encodeURIComponent(authKey)}`;

function sanitize(value: unknown, limit: number): unknown {
  if (typeof value === 'string') return /^data:/i.test(value) && value.length > limit ? '' : value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(item => sanitize(item, limit)).filter((item, index) => item !== '' || typeof value[index] !== 'string' || !/^data:/i.test(value[index]));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitize(item, limit)]));
  return value;
}

export function compactSnapshot(snapshot: Snapshot, maxBytes = IDB_LIMIT): Snapshot | null {
  let result = sanitize(snapshot, 16 * 1024) as Snapshot;
  if (JSON.stringify(result).length > maxBytes) result = sanitize(result, 0) as Snapshot;
  return JSON.stringify(result).length <= maxBytes ? result : null;
}

function valid(value: unknown, authKey: string): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const snap = value as Partial<Snapshot>;
  if (snap.dbError || !Array.isArray(snap.teams) || !Array.isArray(snap.posts)) return false;
  return authKey !== 'anon' || !snap.me;
}

function database(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function indexed(action: 'get' | 'put', key: string, value?: string): Promise<string | boolean | null> {
  const db = await database();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, action === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore(STORE);
      const request = action === 'get' ? store.get(key) : store.put(value, key);
      let result: string | boolean | null = null;
      request.onsuccess = () => { result = action === 'get' ? (typeof request.result === 'string' ? request.result : null) : true; };
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
    } catch { db.close(); resolve(null); }
  });
}

function localGet(key: string): string | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(key); } catch { return null; }
}
function localPut(key: string, value: string): boolean {
  try { if (typeof localStorage === 'undefined') return false; localStorage.setItem(key, value); return true; } catch { return false; }
}
function parse(value: string | null, authKey: string): Snapshot | null {
  if (!value) return null;
  try { const snapshot: unknown = JSON.parse(value); return valid(snapshot, authKey) ? snapshot : null; } catch { return null; }
}

export async function readSnapshotCache(authKey: string): Promise<Snapshot | null> {
  if (typeof window === 'undefined') return null;
  const key = keyFor(authKey);
  const stored = await indexed('get', key);
  const parsed = parse(typeof stored === 'string' ? stored : null, authKey) || parse(localGet(key), authKey);
  if (parsed || authKey !== 'anon') return parsed;
  return parse(localGet(LEGACY_KEY), 'anon');
}

export async function writeSnapshotCache(authKey: string, snapshot: Snapshot): Promise<void> {
  if (typeof window === 'undefined' || !valid(snapshot, authKey)) return;
  const compact = compactSnapshot(snapshot);
  if (!compact) return;
  const key = keyFor(authKey);
  const data = JSON.stringify(compact);
  const saved = await indexed('put', key, data);
  if (saved) {
    try {
      const legacy = localGet(LEGACY_KEY);
      if (legacy) {
        const parsedLegacy = JSON.parse(legacy) as Partial<Snapshot>;
        if (Array.isArray(parsedLegacy?.teams) && Array.isArray(parsedLegacy?.posts) && await indexed('put', LEGACY_ARCHIVE, legacy)) localStorage.removeItem(LEGACY_KEY);
      }
    } catch { /* never remove legacy data unless it was archived successfully */ }
    return;
  }
  if (data.length <= LOCAL_LIMIT) localPut(key, data);
}
