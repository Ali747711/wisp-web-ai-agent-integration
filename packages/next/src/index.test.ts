import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  type AgentEvent,
  type LLMProvider,
  type LLMStreamEvent,
  defineCommand,
  parseSSE,
  deserializeAgentEvent,
} from "@wisp/core";
import { createAgentRoute } from "./index.js";

function fakeLLM(scripts: LLMStreamEvent[][]): LLMProvider {
  let step = 0;
  return {
    id: "fake",
    async *stream() {
      const events = scripts[step++] ?? [];
      for (const e of events) yield e;
    },
  };
}

async function consume(res: Response): Promise<AgentEvent[]> {
  if (!res.body) throw new Error("no body");
  const events: AgentEvent[] = [];
  for await (const data of parseSSE(res.body)) {
    events.push(deserializeAgentEvent(data));
  }
  return events;
}

describe("createAgentRoute", () => {
  it("streams a text-only response back as SSE-encoded AgentEvents", async () => {
    const { POST } = createAgentRoute({
      llm: fakeLLM([
        [
          { type: "text", delta: "Hello" },
          { type: "text", delta: " world" },
          { type: "done", finishReason: "stop" },
        ],
      ]),
      commands: [],
    });

    const req = new Request("http://x/api/agent", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");

    const events = await consume(res);
    const text = events
      .filter((e) => e.type === "message" && e.message.role === "assistant" && !("toolCalls" in e.message))
      .map((e) => (e.type === "message" ? (e.message as { content: string }).content : ""))
      .join("");

    expect(text).toBe("Hello world");
    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });
  });

  it("forwards client context merged with server context to handlers", async () => {
    let captured: Record<string, unknown> | null = null;
    const cmd = defineCommand({
      name: "ping",
      description: "ping",
      params: z.object({}),
      handler: async (_args, ctx) => {
        captured = ctx;
        return "pong";
      },
    });

    const { POST } = createAgentRoute({
      llm: fakeLLM([
        [
          { type: "tool_call_start", id: "c1", name: "ping" },
          { type: "tool_call_args_delta", id: "c1", delta: "{}" },
          { type: "tool_call_end", id: "c1" },
          { type: "done", finishReason: "tool_calls" },
        ],
        [
          { type: "text", delta: "ok" },
          { type: "done", finishReason: "stop" },
        ],
      ]),
      commands: [cmd],
      context: async (_req, client) => ({ userId: "server_added", ...client }),
    });

    const req = new Request("http://x/api/agent", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "go" }],
        context: { currentPage: "/dash" },
      }),
    });

    await consume(await POST(req));

    expect(captured).toEqual({ userId: "server_added", currentPage: "/dash" });
  });

  it("returns 400 for invalid body", async () => {
    const { POST } = createAgentRoute({ llm: fakeLLM([[]]), commands: [] });

    const res = await POST(
      new Request("http://x/api/agent", { method: "POST", body: "not json" }),
    );
    expect(res.status).toBe(400);

    const res2 = await POST(
      new Request("http://x/api/agent", { method: "POST", body: JSON.stringify({}) }),
    );
    expect(res2.status).toBe(400);
  });
});
