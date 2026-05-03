import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  type StorageAdapter,
  inMemoryStorage,
  localStorageStorage,
  sessionStorageStorage,
} from "@wisp/core";
import { createAgentStore, type AgentStore } from "./store.js";

export type StoragePreset = "memory" | "session" | "localStorage";

export interface AgentProviderProps {
  endpoint?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  onError?: (err: Error) => void;
  /**
   * Where to persist the chat thread. `"memory"` (default) survives in-tab navigation
   * via Zustand but resets on reload. `"session"` and `"localStorage"` persist across
   * reloads. Pass a custom `StorageAdapter` to plug in your own storage.
   */
  storage?: StoragePreset | StorageAdapter;
  /** Identifies the conversation thread for the storage adapter. Default: `"default"`. */
  sessionId?: string;
  children: ReactNode;
}

export interface AgentContextValue {
  endpoint: string;
  store: AgentStore;
  fetch: typeof fetch;
  headers?: Record<string, string>;
  onError?: (err: Error) => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

function resolveStorage(s: StoragePreset | StorageAdapter | undefined): StorageAdapter {
  if (!s || s === "memory") return inMemoryStorage();
  if (s === "session") return sessionStorageStorage();
  if (s === "localStorage") return localStorageStorage();
  return s;
}

export function AgentProvider(props: AgentProviderProps) {
  const storeRef = useRef<AgentStore | null>(null);
  if (!storeRef.current) storeRef.current = createAgentStore();

  const sessionId = props.sessionId ?? "default";
  const storageRef = useRef<StorageAdapter | null>(null);
  if (!storageRef.current) storageRef.current = resolveStorage(props.storage);

  // Hydrate from storage on mount.
  useEffect(() => {
    let cancelled = false;
    void storageRef.current!.load(sessionId).then((messages) => {
      if (!cancelled && messages && messages.length > 0) {
        storeRef.current!.getState().setMessages(messages);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // Persist on every change to messages (skip the initial empty state to avoid
  // clobbering a load-in-flight).
  useEffect(() => {
    const store = storeRef.current!;
    const storage = storageRef.current!;
    let lastSerialized = JSON.stringify(store.getState().messages);
    return store.subscribe((state) => {
      const serialized = JSON.stringify(state.messages);
      if (serialized === lastSerialized) return;
      lastSerialized = serialized;
      void storage.save(sessionId, state.messages);
    });
  }, [sessionId]);

  const value = useMemo<AgentContextValue>(
    () => ({
      endpoint: props.endpoint ?? "/api/agent",
      store: storeRef.current!,
      fetch: props.fetch ?? globalThis.fetch,
      ...(props.headers && { headers: props.headers }),
      ...(props.onError && { onError: props.onError }),
    }),
    [props.endpoint, props.fetch, props.headers, props.onError],
  );

  return <AgentContext.Provider value={value}>{props.children}</AgentContext.Provider>;
}

export function useAgentContext(): AgentContextValue {
  const ctx = useContext(AgentContext);
  if (!ctx) {
    throw new Error(
      "useAgent / useChat called outside of an <AgentProvider>. Wrap your app once near the root.",
    );
  }
  return ctx;
}
