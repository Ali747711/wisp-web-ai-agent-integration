import type { Message, StorageAdapter } from "./types.js";

export function inMemoryStorage(): StorageAdapter {
  const map = new Map<string, Message[]>();
  return {
    async load(sessionId) {
      return map.get(sessionId) ?? null;
    },
    async save(sessionId, messages) {
      map.set(sessionId, messages);
    },
    async clear(sessionId) {
      map.delete(sessionId);
    },
  };
}

interface BrowserStorageOptions {
  /** Prefix for keys, to namespace away from app data. Default: "wisp:". */
  prefix?: string;
}

function browserStorageAdapter(
  getStorage: () => Storage | null,
  opts: BrowserStorageOptions = {},
): StorageAdapter {
  const prefix = opts.prefix ?? "wisp:";
  const key = (id: string) => `${prefix}${id}`;

  return {
    async load(sessionId) {
      const s = getStorage();
      if (!s) return null;
      try {
        const raw = s.getItem(key(sessionId));
        if (!raw) return null;
        return JSON.parse(raw) as Message[];
      } catch {
        return null;
      }
    },
    async save(sessionId, messages) {
      const s = getStorage();
      if (!s) return;
      try {
        s.setItem(key(sessionId), JSON.stringify(messages));
      } catch {
        // QuotaExceededError, private mode, etc. Silent — chat still works in memory.
      }
    },
    async clear(sessionId) {
      const s = getStorage();
      if (!s) return;
      try {
        s.removeItem(key(sessionId));
      } catch {
        // ignore
      }
    },
  };
}

export function localStorageStorage(opts: BrowserStorageOptions = {}): StorageAdapter {
  return browserStorageAdapter(
    () => (typeof window !== "undefined" ? window.localStorage : null),
    opts,
  );
}

export function sessionStorageStorage(opts: BrowserStorageOptions = {}): StorageAdapter {
  return browserStorageAdapter(
    () => (typeof window !== "undefined" ? window.sessionStorage : null),
    opts,
  );
}
