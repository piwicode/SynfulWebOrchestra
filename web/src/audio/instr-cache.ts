// IndexedDB + HTTP lazy loader for SynfulOrchestra .isr instrument files

const DB_NAME = 'synful-isr-cache';
const STORE_NAME = 'instruments';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function idbGet(name: string): Promise<ArrayBuffer | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(name);
    req.onsuccess = () => resolve((req.result as ArrayBuffer) || null);
    req.onerror = () => resolve(null);
  });
}

async function idbPut(name: string, buf: ArrayBuffer): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(buf, name);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export type FetchProgressCallback = (name: string, loaded: number, total: number, fromCache: boolean) => void;

const inflight = new Map<string, Promise<ArrayBuffer>>();

export async function fetchInstrumentBuffer(
  name: string,
  onProgress?: FetchProgressCallback
): Promise<ArrayBuffer> {
  const key = name.replace(/\.isr$/i, '');
  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const cached = await idbGet(key);
    if (cached && cached.byteLength > 0) {
      onProgress?.(key, cached.byteLength, cached.byteLength, true);
      return cached;
    }

    const res = await fetch(new URL(`instruments/${encodeURIComponent(key)}.isr`, document.baseURI));
    if (!res.ok) {
      throw new Error(`Failed to fetch instrument ${key}.isr (${res.status})`);
    }
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body) {
      const buf = await res.arrayBuffer();
      onProgress?.(key, buf.byteLength, buf.byteLength, false);
      await idbPut(key, buf);
      return buf;
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.(key, loaded, total || loaded, false);
    }

    const out = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    const buf = out.buffer;
    await idbPut(key, buf);
    return buf;
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}
