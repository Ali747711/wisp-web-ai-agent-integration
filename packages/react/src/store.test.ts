import { describe, expect, it } from "vitest";
import { createAgentStore } from "./store.js";

describe("agent store", () => {
  it("buffers text deltas in streamingText and flushes on final assistant message", () => {
    const store = createAgentStore();
    const s = store.getState();

    s.setStreaming(true);
    s.applyEvent({ type: "text", delta: "Hel" });
    s.applyEvent({ type: "text", delta: "lo" });
    expect(store.getState().streamingText).toBe("Hello");

    s.applyEvent({ type: "message", message: { role: "assistant", content: "Hello" } });
    expect(store.getState().streamingText).toBe("");
    expect(store.getState().messages).toEqual([{ role: "assistant", content: "Hello" }]);

    s.applyEvent({ type: "done", reason: "stop" });
    expect(store.getState().isStreaming).toBe(false);
  });

  it("tracks pending tool calls and clears them when the tool result message arrives", () => {
    const store = createAgentStore();
    const s = store.getState();

    s.applyEvent({ type: "tool_call", call: { id: "c1", name: "ping", args: {} } });
    expect(store.getState().pendingToolCalls).toHaveLength(1);

    s.applyEvent({
      type: "message",
      message: { role: "tool", toolCallId: "c1", name: "ping", result: "pong" },
    });
    expect(store.getState().pendingToolCalls).toHaveLength(0);
    expect(store.getState().messages.at(-1)).toMatchObject({ role: "tool", result: "pong" });
  });

  it("captures errors and exits streaming state", () => {
    const store = createAgentStore();
    const s = store.getState();

    s.setStreaming(true);
    const err = new Error("boom");
    s.applyEvent({ type: "error", error: err });

    expect(store.getState().error).toBe(err);
    expect(store.getState().isStreaming).toBe(false);
  });

  it("setContext supports both replacement and updater function", () => {
    const store = createAgentStore({ context: { userId: "u1" } });
    store.getState().setContext({ userId: "u2" });
    expect(store.getState().context).toEqual({ userId: "u2" });

    store.getState().setContext((prev) => ({ ...prev, page: "/dash" }));
    expect(store.getState().context).toEqual({ userId: "u2", page: "/dash" });

    store.getState().patchContext({ userId: "u3" });
    expect(store.getState().context).toEqual({ userId: "u3", page: "/dash" });
  });

  it("clear() wipes messages, error, and any in-flight buffers but keeps context", () => {
    const store = createAgentStore({ context: { userId: "u1" } });
    const s = store.getState();
    s.appendMessage({ role: "user", content: "hi" });
    s.setError(new Error("x"));
    s.applyEvent({ type: "text", delta: "buf" });

    s.clear();
    expect(store.getState().messages).toEqual([]);
    expect(store.getState().error).toBeNull();
    expect(store.getState().streamingText).toBe("");
    expect(store.getState().context).toEqual({ userId: "u1" });
  });
});
