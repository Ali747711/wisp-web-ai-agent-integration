import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import type { Message, StorageAdapter } from "@wisp/core";
import { AgentProvider } from "./provider.js";
import { useChat } from "./hooks.js";

function MessagesDump() {
  const { messages } = useChat();
  return <div data-testid="dump">{messages.map((m, i) => `[${m.role}:${("content" in m && typeof m.content === "string") ? m.content : ""}]`).join("|")}</div>;
}

function makeStorage(initial: Record<string, Message[]> = {}): StorageAdapter & {
  saved: Record<string, Message[]>;
} {
  const saved = { ...initial };
  return {
    saved,
    async load(id) {
      return saved[id] ?? null;
    },
    async save(id, m) {
      saved[id] = m;
    },
    async clear(id) {
      delete saved[id];
    },
  };
}

describe("<AgentProvider> with storage", () => {
  it("hydrates messages from storage on mount when sessionId matches", async () => {
    const storage = makeStorage({
      thread1: [
        { role: "user", content: "earlier" },
        { role: "assistant", content: "earlier reply" },
      ],
    });

    render(
      <AgentProvider endpoint="/api/agent" fetch={vi.fn() as never} storage={storage} sessionId="thread1">
        <MessagesDump />
      </AgentProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dump")).toHaveTextContent("[user:earlier]|[assistant:earlier reply]");
    });
  });

  it("persists each new message to storage as the thread grows", async () => {
    const storage = makeStorage();

    function Inner() {
      const { send } = useChat();
      return (
        <button onClick={() => void send("hello")} data-testid="send">
          send
        </button>
      );
    }

    const fakeFetch = vi.fn().mockResolvedValue(
      new Response(
        [
          `data: ${JSON.stringify({ type: "message", message: { role: "assistant", content: "hi back" } })}\n\n`,
          `data: ${JSON.stringify({ type: "done", reason: "stop" })}\n\n`,
        ].join(""),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      ),
    );

    render(
      <AgentProvider endpoint="/api/agent" fetch={fakeFetch} storage={storage} sessionId="t2">
        <Inner />
        <MessagesDump />
      </AgentProvider>,
    );

    await act(async () => {
      screen.getByTestId("send").click();
    });

    await waitFor(() => {
      expect(storage.saved["t2"]?.length).toBeGreaterThanOrEqual(2);
    });
    expect(storage.saved["t2"]).toEqual([
      { role: "user", content: "hello" },
      { role: "assistant", content: "hi back" },
    ]);
  });

  it("does not hydrate when storage returns null", async () => {
    const storage = makeStorage();
    render(
      <AgentProvider endpoint="/api/agent" fetch={vi.fn() as never} storage={storage} sessionId="empty">
        <MessagesDump />
      </AgentProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId("dump")).toHaveTextContent("");
    });
  });
});
