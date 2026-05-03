import { describe, expect, it, vi } from "vitest";
import { streamAgent } from "./transport.js";
import type { AgentEvent } from "@wisp/core";

function sseResponse(events: object[], status = 200): Response {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  return new Response(body, { status, headers: { "content-type": "text/event-stream" } });
}

async function collect<T>(iter: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const x of iter) out.push(x);
  return out;
}

describe("streamAgent transport", () => {
  it("posts messages and yields decoded AgentEvents from the SSE response", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "text", delta: "hi" },
        { type: "message", message: { role: "assistant", content: "hi" } },
        { type: "done", reason: "stop" },
      ]),
    );

    const events: AgentEvent[] = await collect(
      streamAgent({
        endpoint: "/api/agent",
        messages: [{ role: "user", content: "hello" }],
        context: { userId: "u1" },
        fetch: fakeFetch,
      }),
    );

    expect(events).toHaveLength(3);
    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });

    const [, init] = fakeFetch.mock.calls[0]!;
    const body = JSON.parse(init.body);
    expect(body).toEqual({
      messages: [{ role: "user", content: "hello" }],
      context: { userId: "u1" },
    });
    expect(init.headers["content-type"]).toBe("application/json");
  });

  it("rehydrates an Error instance from the error event", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "error",
          error: { name: "WispError", message: "boom", code: "OOPS" },
        },
        { type: "done", reason: "error" },
      ]),
    );

    const events = await collect(
      streamAgent({ endpoint: "/api/agent", messages: [], fetch: fakeFetch }),
    );

    const errEvent = events.find((e) => e.type === "error");
    expect(errEvent).toBeDefined();
    if (errEvent?.type === "error") {
      expect(errEvent.error).toBeInstanceOf(Error);
      expect(errEvent.error.message).toBe("boom");
      expect(errEvent.error.name).toBe("WispError");
      expect((errEvent.error as Error & { code?: string }).code).toBe("OOPS");
    }
  });

  it("throws on non-2xx response with the body text included", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      new Response("rate limited", { status: 429, statusText: "Too Many Requests" }),
    );

    await expect(
      collect(streamAgent({ endpoint: "/api/agent", messages: [], fetch: fakeFetch })),
    ).rejects.toThrow(/429/);
  });
});
