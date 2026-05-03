import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAgent } from "../agent.js";
import { defineCommand } from "../command.js";
import { anthropic } from "../providers/anthropic.js";
import type { AgentEvent } from "../types.js";

function sseResponse(events: object[]): Response {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

async function collect(gen: AsyncGenerator<AgentEvent>): Promise<AgentEvent[]> {
  const out: AgentEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}

describe("anthropic provider", () => {
  it("streams text and finishes with done(stop)", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "message_start", message: {} },
        { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hi " } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "there" } },
        { type: "content_block_stop", index: 0 },
        { type: "message_delta", delta: { stop_reason: "end_turn" } },
        { type: "message_stop" },
      ]),
    );

    const llm = anthropic({ apiKey: "k", model: "claude-sonnet-4-5", fetch: fakeFetch });
    const agent = createAgent({ llm, commands: [] });

    const events = await collect(agent.run({ messages: [{ role: "user", content: "hi" }] }));
    const text = events
      .filter((e) => e.type === "message" && e.message.role === "assistant" && !("toolCalls" in e.message))
      .map((e) => (e.type === "message" ? (e.message as { content: string }).content : ""))
      .join("");

    expect(text).toBe("Hi there");
    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });

    const callArgs = fakeFetch.mock.calls[0]!;
    expect(callArgs[0]).toBe("https://api.anthropic.com/v1/messages");
    expect(callArgs[1].headers["x-api-key"]).toBe("k");
    expect(callArgs[1].headers["anthropic-version"]).toBe("2023-06-01");
  });

  it("normalizes a tool_use block to our LLMStreamEvent protocol and round-trips", async () => {
    const handler = vi.fn(async ({ city }: { city: string }) => ({ tempC: 22, city }));
    const getWeather = defineCommand({
      name: "getWeather",
      description: "Get current weather",
      params: z.object({ city: z.string() }),
      handler,
    });

    let call = 0;
    const fakeFetch = vi.fn().mockImplementation(() => {
      call += 1;
      if (call === 1) {
        return Promise.resolve(
          sseResponse([
            { type: "message_start", message: {} },
            {
              type: "content_block_start",
              index: 0,
              content_block: { type: "tool_use", id: "toolu_1", name: "getWeather", input: {} },
            },
            {
              type: "content_block_delta",
              index: 0,
              delta: { type: "input_json_delta", partial_json: '{"city":"Paris"}' },
            },
            { type: "content_block_stop", index: 0 },
            { type: "message_delta", delta: { stop_reason: "tool_use" } },
            { type: "message_stop" },
          ]),
        );
      }
      return Promise.resolve(
        sseResponse([
          { type: "message_start", message: {} },
          { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
          { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "It is 22°C in Paris." } },
          { type: "content_block_stop", index: 0 },
          { type: "message_delta", delta: { stop_reason: "end_turn" } },
          { type: "message_stop" },
        ]),
      );
    });

    const llm = anthropic({ apiKey: "k", model: "claude-sonnet-4-5", fetch: fakeFetch });
    const agent = createAgent({ llm, commands: [getWeather] });

    const events = await collect(
      agent.run({ messages: [{ role: "user", content: "weather in paris" }] }),
    );

    expect(handler).toHaveBeenCalledWith({ city: "Paris" }, {});
    const toolCall = events.find((e) => e.type === "tool_call");
    expect(toolCall).toMatchObject({ type: "tool_call", call: { name: "getWeather", id: "toolu_1" } });

    expect(fakeFetch).toHaveBeenCalledTimes(2);

    const secondBody = JSON.parse(fakeFetch.mock.calls[1]![1].body);
    const lastMsg = secondBody.messages[secondBody.messages.length - 1];
    expect(lastMsg.role).toBe("user");
    expect(lastMsg.content[0]).toMatchObject({ type: "tool_result", tool_use_id: "toolu_1" });

    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });
  });

  it("hoists system messages out of the messages array onto the top-level system field", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "message_start", message: {} },
        { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "ok" } },
        { type: "content_block_stop", index: 0 },
        { type: "message_delta", delta: { stop_reason: "end_turn" } },
        { type: "message_stop" },
      ]),
    );

    const llm = anthropic({ apiKey: "k", model: "claude-sonnet-4-5", fetch: fakeFetch });
    const agent = createAgent({ llm, commands: [], systemPrompt: "You are terse." });
    await collect(agent.run({ messages: [{ role: "user", content: "hi" }] }));

    const body = JSON.parse(fakeFetch.mock.calls[0]![1].body);
    expect(body.system).toBe("You are terse.");
    expect(body.messages.every((m: { role: string }) => m.role !== "system")).toBe(true);
  });

  it("uses jsonSchema7 schema flavor for tool definitions", async () => {
    const cmd = defineCommand({
      name: "search",
      description: "search",
      params: z.object({ q: z.string().describe("query") }),
      handler: async () => [],
    });

    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "message_start", message: {} },
        { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
        { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "ok" } },
        { type: "content_block_stop", index: 0 },
        { type: "message_delta", delta: { stop_reason: "end_turn" } },
        { type: "message_stop" },
      ]),
    );

    const llm = anthropic({ apiKey: "k", model: "claude-sonnet-4-5", fetch: fakeFetch });
    expect(llm.schemaFlavor).toBe("jsonSchema7");

    const agent = createAgent({ llm, commands: [cmd] });
    await collect(agent.run({ messages: [{ role: "user", content: "x" }] }));

    const body = JSON.parse(fakeFetch.mock.calls[0]![1].body);
    expect(body.tools[0]).toMatchObject({
      name: "search",
      description: "search",
      input_schema: {
        type: "object",
        properties: { q: { type: "string", description: "query" } },
      },
    });
    expect(body.tools[0].input_schema.$schema).toBeDefined();
  });
});
