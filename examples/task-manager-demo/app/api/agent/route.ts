import { anthropic, openai } from "@wisp/core";
import { createAgentRoute } from "@wisp/next";
import { commands } from "@/lib/agent-commands";

const provider = process.env.ANTHROPIC_API_KEY
  ? anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.WISP_MODEL ?? "claude-sonnet-4-5",
    })
  : openai({
      apiKey: process.env.OPENAI_API_KEY ?? "",
      model: process.env.WISP_MODEL ?? "gpt-4o-mini",
    });

export const { POST } = createAgentRoute({
  llm: provider,
  commands,
  systemPrompt:
    "You are a friendly task-manager assistant. Use the provided tools to manage the user's tasks. Be concise — confirm what you did in one sentence. When listing tasks, format them as a short bulleted list.",
});

// Force Node.js runtime: SSE + AbortController behave most reliably here.
export const runtime = "nodejs";
