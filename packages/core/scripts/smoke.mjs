// Phase 1 smoke test: prove the agent loop runs end-to-end with a fake LLM.
// Run with: node scripts/smoke.mjs (from packages/core/)
import { z } from "zod";
import { createAgent, defineCommand } from "../dist/index.js";

const fakeLLM = (() => {
  let step = 0;
  const script = [
    [
      { type: "text", delta: "Let me create that for you. " },
      { type: "tool_call_start", id: "call_1", name: "createTask" },
      { type: "tool_call_args_delta", id: "call_1", delta: '{"title":"Buy milk","dueDate":"2026-04-30"}' },
      { type: "tool_call_end", id: "call_1" },
      { type: "done", finishReason: "tool_calls" },
    ],
    [
      { type: "text", delta: "Done — created task " },
      { type: "text", delta: "id_42 (Buy milk, due 2026-04-30)." },
      { type: "done", finishReason: "stop" },
    ],
  ];
  return {
    id: "fake",
    async *stream() {
      const events = script[step++];
      for (const e of events) yield e;
    },
  };
})();

const createTask = defineCommand({
  name: "createTask",
  description: "Create a new task",
  params: z.object({ title: z.string(), dueDate: z.string().optional() }),
  handler: async ({ title, dueDate }, ctx) => {
    console.log(`  [handler] called with ctx.userId=${ctx.userId}, args=`, { title, dueDate });
    return { id: "id_42", title, dueDate };
  },
});

const agent = createAgent({ llm: fakeLLM, commands: [createTask] });

console.log("--- Phase 1 smoke test: running agent.run() ---\n");

let assistantText = "";
for await (const event of agent.run({
  messages: [{ role: "user", content: "Add a task to buy milk tomorrow" }],
  context: { userId: "user_1" },
})) {
  switch (event.type) {
    case "tool_call":
      console.log(`[tool_call] ${event.call.name}(${JSON.stringify(event.call.args)})`);
      break;
    case "tool_result":
      console.log(`[tool_result] →`, event.result.result);
      break;
    case "message":
      if (event.message.role === "assistant" && !("toolCalls" in event.message)) {
        assistantText += event.message.content;
      }
      break;
    case "done":
      console.log(`\n[done] reason=${event.reason}`);
      break;
    case "error":
      console.error(`[error]`, event.error);
      break;
  }
}

console.log(`\n[final assistant text] "${assistantText}"`);
console.log("\n--- smoke test passed ---");
