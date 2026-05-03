import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAgent } from "../agent.js";
import { defineCommand } from "../command.js";
import { fakeProvider } from "./fake-provider.js";
import type { AgentEvent } from "../types.js";

async function collect(gen: AsyncGenerator<AgentEvent>): Promise<AgentEvent[]> {
  const out: AgentEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}

describe("Agent — happy path", () => {
  it("streams text-only response and ends with done(stop)", async () => {
    const llm = fakeProvider([
      [
        { type: "text", delta: "Hello" },
        { type: "text", delta: " world" },
        { type: "done", finishReason: "stop" },
      ],
    ]);
    const agent = createAgent({ llm, commands: [] });

    const events = await collect(agent.run({ messages: [{ role: "user", content: "hi" }] }));

    const text = events
      .filter((e) => e.type === "message" && e.message.role === "assistant" && !("toolCalls" in e.message))
      .map((e) => (e.type === "message" ? (e.message as { content: string }).content : ""))
      .join("");

    expect(text).toBe("Hello world");
    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });
  });

  it("executes a tool call and feeds result back to the LLM", async () => {
    const handler = vi.fn(async ({ title }: { title: string }) => ({ id: "t1", title }));
    const createTask = defineCommand({
      name: "createTask",
      description: "Create a task",
      params: z.object({ title: z.string() }),
      handler,
    });

    const llm = fakeProvider([
      [
        { type: "tool_call_start", id: "call_1", name: "createTask" },
        { type: "tool_call_args_delta", id: "call_1", delta: '{"title":"Buy milk"}' },
        { type: "tool_call_end", id: "call_1" },
        { type: "done", finishReason: "tool_calls" },
      ],
      [
        { type: "text", delta: "Done. Created task t1." },
        { type: "done", finishReason: "stop" },
      ],
    ]);

    const agent = createAgent({ llm, commands: [createTask] });
    const events = await collect(
      agent.run({
        messages: [{ role: "user", content: "create task buy milk" }],
        context: { userId: "u1" },
      }),
    );

    expect(handler).toHaveBeenCalledWith({ title: "Buy milk" }, { userId: "u1" });

    const toolCall = events.find((e) => e.type === "tool_call");
    expect(toolCall).toMatchObject({ type: "tool_call", call: { name: "createTask" } });

    const toolResult = events.find((e) => e.type === "tool_result");
    expect(toolResult).toMatchObject({
      type: "tool_result",
      result: { name: "createTask", result: { id: "t1", title: "Buy milk" } },
    });

    expect(llm.calls).toHaveLength(2);
    const secondCallMessages = llm.calls[1]!.messages;
    expect(secondCallMessages.some((m) => m.role === "tool")).toBe(true);
  });
});

describe("Agent — failure modes", () => {
  it("surfaces a validation error as a tool result, not a thrown exception", async () => {
    const cmd = defineCommand({
      name: "needsNumber",
      description: "Wants a number",
      params: z.object({ n: z.number() }),
      handler: async ({ n }) => n * 2,
    });

    const llm = fakeProvider([
      [
        { type: "tool_call_start", id: "c1", name: "needsNumber" },
        { type: "tool_call_args_delta", id: "c1", delta: '{"n":"not a number"}' },
        { type: "tool_call_end", id: "c1" },
        { type: "done", finishReason: "tool_calls" },
      ],
      [
        { type: "text", delta: "Sorry, error." },
        { type: "done", finishReason: "stop" },
      ],
    ]);

    const agent = createAgent({ llm, commands: [cmd] });
    const events = await collect(agent.run({ messages: [{ role: "user", content: "go" }] }));

    const toolResult = events.find((e) => e.type === "tool_result");
    expect(toolResult).toBeDefined();
    expect(toolResult!.type).toBe("tool_result");
    if (toolResult!.type === "tool_result") {
      expect(toolResult!.result.isError).toBe(true);
      expect(toolResult!.result.result).toMatchObject({ code: "COMMAND_VALIDATION_FAILED" });
    }

    expect(events.at(-1)).toEqual({ type: "done", reason: "stop" });
  });

  it("emits MaxStepsExceededError when the model never stops calling tools", async () => {
    const cmd = defineCommand({
      name: "loop",
      description: "loops",
      params: z.object({}),
      handler: async () => "ok",
    });

    const looper: ReturnType<typeof fakeProvider> = fakeProvider(
      Array.from({ length: 10 }, (_, i) => [
        { type: "tool_call_start", id: `c${i}`, name: "loop" },
        { type: "tool_call_args_delta", id: `c${i}`, delta: "{}" },
        { type: "tool_call_end", id: `c${i}` },
        { type: "done", finishReason: "tool_calls" },
      ]),
    );

    const agent = createAgent({ llm: looper, commands: [cmd], maxSteps: 3 });
    const events = await collect(agent.run({ messages: [{ role: "user", content: "x" }] }));

    const error = events.find((e) => e.type === "error");
    expect(error).toBeDefined();
    if (error?.type === "error") {
      expect(error.error.name).toBe("MaxStepsExceededError");
    }
    expect(events.at(-1)).toEqual({ type: "done", reason: "max_steps" });
  });
});
