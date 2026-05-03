import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { inMemoryStorage, localStorageStorage, sessionStorageStorage } from "../storage.js";
import type { Message } from "../types.js";

const sample: Message[] = [
  { role: "user", content: "hi" },
  { role: "assistant", content: "hello" },
];

describe("inMemoryStorage", () => {
  it("round-trips messages by sessionId and isolates between sessions", async () => {
    const s = inMemoryStorage();
    expect(await s.load("a")).toBeNull();
    await s.save("a", sample);
    await s.save("b", [{ role: "user", content: "x" }]);
    expect(await s.load("a")).toEqual(sample);
    expect(await s.load("b")).toEqual([{ role: "user", content: "x" }]);
    await s.clear("a");
    expect(await s.load("a")).toBeNull();
    expect(await s.load("b")).toEqual([{ role: "user", content: "x" }]);
  });
});

describe("browser storage adapters", () => {
  beforeEach(() => {
    type Store = { data: Map<string, string>; getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
    const make = (): Store => {
      const data = new Map<string, string>();
      return {
        data,
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
      };
    };
    (globalThis as { window?: { localStorage: Store; sessionStorage: Store } }).window = {
      localStorage: make(),
      sessionStorage: make(),
    };
  });

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("localStorageStorage round-trips and respects custom prefix", async () => {
    const s = localStorageStorage({ prefix: "myapp:" });
    await s.save("sess1", sample);
    expect(
      (globalThis as { window: { localStorage: { data: Map<string, string> } } }).window.localStorage.data.get(
        "myapp:sess1",
      ),
    ).toBe(JSON.stringify(sample));
    expect(await s.load("sess1")).toEqual(sample);
    await s.clear("sess1");
    expect(await s.load("sess1")).toBeNull();
  });

  it("sessionStorageStorage uses window.sessionStorage", async () => {
    const s = sessionStorageStorage();
    await s.save("x", sample);
    expect(
      (globalThis as { window: { sessionStorage: { data: Map<string, string> } } }).window.sessionStorage.data.has(
        "wisp:x",
      ),
    ).toBe(true);
    expect(await s.load("x")).toEqual(sample);
  });

  it("returns null and silently no-ops when window is undefined (SSR)", async () => {
    delete (globalThis as { window?: unknown }).window;
    const s = localStorageStorage();
    await s.save("ssr", sample);
    expect(await s.load("ssr")).toBeNull();
    await s.clear("ssr"); // must not throw
  });

  it("returns null when stored value is corrupted JSON", async () => {
    (globalThis as { window: { localStorage: { setItem(k: string, v: string): void } } }).window.localStorage.setItem(
      "wisp:bad",
      "not json{",
    );
    const s = localStorageStorage();
    expect(await s.load("bad")).toBeNull();
  });
});
