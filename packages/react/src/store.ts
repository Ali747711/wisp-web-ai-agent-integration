import { createStore } from "zustand/vanilla";
import type {
  AgentEvent,
  AssistantToolCallMessage,
  CommandContext,
  Message,
  ToolCall,
  ToolResultMessage,
} from "@wisp/core";

export interface AgentChatState {
  messages: Message[];
  isStreaming: boolean;
  error: Error | null;
  context: CommandContext;
  /** Tokens of the in-flight assistant message; flushed into `messages` on done. */
  streamingText: string;
  /** Tool calls observed during the current step. */
  pendingToolCalls: ToolCall[];
}

export interface AgentChatActions {
  setContext(updater: CommandContext | ((prev: CommandContext) => CommandContext)): void;
  patchContext(partial: CommandContext): void;
  appendMessage(msg: Message): void;
  setMessages(messages: Message[]): void;
  clear(): void;
  setStreaming(streaming: boolean): void;
  setError(err: Error | null): void;
  applyEvent(event: AgentEvent): void;
}

export type AgentStore = ReturnType<typeof createAgentStore>;

export function createAgentStore(initial: Partial<AgentChatState> = {}) {
  return createStore<AgentChatState & AgentChatActions>((set, get) => ({
    messages: initial.messages ?? [],
    isStreaming: false,
    error: null,
    context: initial.context ?? {},
    streamingText: "",
    pendingToolCalls: [],

    setContext(updater) {
      set((s) => ({
        context: typeof updater === "function" ? updater(s.context) : updater,
      }));
    },

    patchContext(partial) {
      set((s) => ({ context: { ...s.context, ...partial } }));
    },

    appendMessage(msg) {
      set((s) => ({ messages: [...s.messages, msg] }));
    },

    setMessages(messages) {
      set({ messages });
    },

    clear() {
      set({ messages: [], error: null, streamingText: "", pendingToolCalls: [] });
    },

    setStreaming(streaming) {
      set({ isStreaming: streaming });
    },

    setError(error) {
      set({ error });
    },

    applyEvent(event) {
      switch (event.type) {
        case "text":
          set((s) => ({ streamingText: s.streamingText + event.delta }));
          break;
        case "tool_call":
          set((s) => ({ pendingToolCalls: [...s.pendingToolCalls, event.call] }));
          break;
        case "tool_result":
          // The full tool-result message arrives via `message` event below;
          // tracking this is informational only.
          break;
        case "message": {
          const msg = event.message;
          if (msg.role === "assistant" && !("toolCalls" in msg)) {
            // Final assistant text message — replace any streaming buffer.
            set((s) => ({
              messages: [...s.messages, { role: "assistant", content: msg.content }],
              streamingText: "",
            }));
          } else {
            set((s) => ({ messages: [...s.messages, msg] }));
            if ((msg as AssistantToolCallMessage).toolCalls) {
              set({ streamingText: "" });
            }
            if ((msg as ToolResultMessage).role === "tool") {
              set({ pendingToolCalls: [] });
            }
          }
          break;
        }
        case "done":
          set({ isStreaming: false, streamingText: "", pendingToolCalls: [] });
          break;
        case "error":
          set({ error: event.error, isStreaming: false });
          break;
      }
      void get;
    },
  }));
}
