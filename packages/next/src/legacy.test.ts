import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  type AgentEvent,
  type LLMProvider,
  type LLMStreamEvent,
  defineCommand,
  deserializeAgentEvent,
} from "@wisp/core";
import { createAgentRouteLegacy, type PagesApiRequest, type PagesApiResponse } from "./legacy.js";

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

interface FakeRes extends PagesApiResponse {
  statusCode: number;
  headers: Record<string, string>;
  chunks: string[];
  ended: boolean;
}

function mockReqRes(body: unknown, method = "POST"): { req: PagesApiRequest; res: FakeRes } {
  const closeListeners: Array<() => void> = [];
  const req: PagesApiRequest = {
    method,
    body,
    on: (event, listener) => {
      if (event === "close") closeListeners.push(listener);
      return req;
    },
  };
  const res: FakeRes = {
    statusCode: 200,
    headers: {},
    chunks: [],
    ended: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    write(chunk) {
      this.chunks.push(chunk);
      return true;
    },
    end(b) {
      if (b) this.chunks.push(b);
      this.ended = true;
    },
    flushHeaders() {},
  };
  return { req, res };
}

function eventsFromChunks(chunks: string[]): AgentEvent[] {
  const out: AgentEvent[] = [];
  for (const chunk of chunks) {
    for (const part of chunk.split("\n\n")) {
      if (!part.startsWith("data:")) continue;
      const data = part.slice(5).trim();
      if (data) out.push(deserializeAgentEvent(data));
    }
  }
  return out;
}

describe("createAgentRouteLegacy (Pages Router)", () => {
  it("rejects non-POST with 405", async () => {
    const handler = createAgentRouteLegacy({ llm: fakeLLM([[]]), commands: [] });
    const { req, res } = mockReqRes({}, "GET");
    await handler(req, res);
    expect(res.statusCode).toBe(405);
    expect(res.headers["allow"]).toBe("POST");
  });

  it("rejects missing messages with 400", async () => {
    const handler = createAgentRouteLegacy({ llm: fakeLLM([[]]), commands: [] });
    const { req, res } = mockReqRes({});
    await handler(req, res);
    expect(res.statusCode).toBe(400);
  });

  it("streams AgentEvents as SSE chunks for a tool round-trip", async () => {
    const cmd = defineCommand({
      name: "ping",
      description: "ping",
      params: z.object({}),
      handler: async () => "pong",
    });

    const handler = createAgentRouteLegacy({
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
    });

    const { req, res } = mockReqRes({ messages: [{ role: "user", content: "ping" }] });
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/event-stream");
    expect(res.ended).toBe(true);

    const events = eventsFromChunks(res.chunks);
    expect(events.find((e) => e.type === "tool_call")).toBeDefined();
    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });
  });

  it("accepts a stringified body (raw body parser path)", async () => {
    const handler = createAgentRouteLegacy({
      llm: fakeLLM([
        [
          { type: "text", delta: "hi" },
          { type: "done", finishReason: "stop" },
        ],
      ]),
      commands: [],
    });

    const { req, res } = mockReqRes(
      JSON.stringify({ messages: [{ role: "user", content: "hi" }] }),
    );
    await handler(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.ended).toBe(true);
  });

  it("forwards merged context to handlers", async () => {
    let captured: Record<string, unknown> | null = null;
    const cmd = defineCommand({
      name: "snapshot",
      description: "snapshot",
      params: z.object({}),
      handler: async (_args, ctx) => {
        captured = ctx;
        return null;
      },
    });

    const handler = createAgentRouteLegacy({
      llm: fakeLLM([
        [
          { type: "tool_call_start", id: "c1", name: "snapshot" },
          { type: "tool_call_args_delta", id: "c1", delta: "{}" },
          { type: "tool_call_end", id: "c1" },
          { type: "done", finishReason: "tool_calls" },
        ],
        [
          { type: "text", delta: "done" },
          { type: "done", finishReason: "stop" },
        ],
      ]),
      commands: [cmd],
      context: async (_req, client) => ({ userId: "srv", ...client }),
    });

    const { req, res } = mockReqRes({
      messages: [{ role: "user", content: "x" }],
      context: { page: "/dash" },
    });
    await handler(req, res);

    expect(captured).toEqual({ userId: "srv", page: "/dash" });
  });
});
