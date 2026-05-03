import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { CommandContext, Message } from "@wisp/core";
import { useAgentContext } from "./provider.js";
import { streamAgent } from "./transport.js";
import type { AgentChatState } from "./store.js";

function useStore<T>(selector: (s: AgentChatState) => T): T {
  const { store } = useAgentContext();
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  );
}

export interface UseChatReturn {
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
  error: Error | null;
  send: (input: string | Message) => Promise<void>;
  clear: () => void;
  abort: () => void;
}

export function useChat(): UseChatReturn {
  const { store, endpoint, fetch: fetchImpl, headers, onError } = useAgentContext();
  const abortRef = useRef<AbortController | null>(null);

  const messages = useStore((s) => s.messages);
  const streamingText = useStore((s) => s.streamingText);
  const isStreaming = useStore((s) => s.isStreaming);
  const error = useStore((s) => s.error);

  const send = useCallback(
    async (input: string | Message) => {
      const userMsg: Message =
        typeof input === "string" ? { role: "user", content: input } : input;

      const state = store.getState();
      state.appendMessage(userMsg);
      state.setError(null);
      state.setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const stream = streamAgent({
          endpoint,
          messages: [...state.messages, userMsg],
          context: state.context,
          signal: controller.signal,
          fetch: fetchImpl,
          ...(headers && { headers }),
        });
        for await (const event of stream) {
          store.getState().applyEvent(event);
        }
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        if (e.name !== "AbortError") {
          store.getState().setError(e);
          onError?.(e);
        }
      } finally {
        store.getState().setStreaming(false);
        abortRef.current = null;
      }
    },
    [store, endpoint, fetchImpl, headers, onError],
  );

  const clear = useCallback(() => store.getState().clear(), [store]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    store.getState().setStreaming(false);
  }, [store]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return { messages, streamingText, isStreaming, error, send, clear, abort };
}

export interface UseAgentReturn {
  context: CommandContext;
  setContext: (updater: CommandContext | ((prev: CommandContext) => CommandContext)) => void;
  patchContext: (partial: CommandContext) => void;
  abort: () => void;
}

export function useAgent(): UseAgentReturn {
  const { store } = useAgentContext();
  const context = useStore((s) => s.context);

  const setContext = useCallback(
    (updater: CommandContext | ((prev: CommandContext) => CommandContext)) =>
      store.getState().setContext(updater),
    [store],
  );

  const patchContext = useCallback(
    (partial: CommandContext) => store.getState().patchContext(partial),
    [store],
  );

  const abort = useCallback(() => store.getState().setStreaming(false), [store]);

  return { context, setContext, patchContext, abort };
}

export interface UseCommandReturn {
  invoke: (args?: Record<string, unknown>) => Promise<void>;
}

/**
 * Trigger a slash command directly (without sending raw user text).
 * The agent endpoint receives a `user` message of `/<name> <json-args>`,
 * which the route can short-circuit to the command handler.
 */
export function useCommand(name: string): UseCommandReturn {
  const { store, endpoint, fetch: fetchImpl, headers, onError } = useAgentContext();

  const invoke = useCallback(
    async (args: Record<string, unknown> = {}) => {
      const text = `/${name} ${JSON.stringify(args)}`.trim();
      const userMsg: Message = { role: "user", content: text };

      const state = store.getState();
      state.appendMessage(userMsg);
      state.setError(null);
      state.setStreaming(true);

      try {
        const stream = streamAgent({
          endpoint,
          messages: [...state.messages, userMsg],
          context: state.context,
          fetch: fetchImpl,
          ...(headers && { headers }),
        });
        for await (const event of stream) {
          store.getState().applyEvent(event);
        }
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        store.getState().setError(e);
        onError?.(e);
      } finally {
        store.getState().setStreaming(false);
      }
    },
    [name, store, endpoint, fetchImpl, headers, onError],
  );

  return { invoke };
}
