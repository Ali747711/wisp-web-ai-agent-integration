import {
  type AgentEvent,
  type CommandContext,
  type Message,
  deserializeAgentEvent,
  parseSSE,
} from "@wisp/core";

export interface TransportOptions {
  endpoint: string;
  messages: Message[];
  context?: CommandContext;
  signal?: AbortSignal;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
}

export async function* streamAgent(opts: TransportOptions): AsyncGenerator<AgentEvent, void, void> {
  const fetchImpl = opts.fetch ?? globalThis.fetch;

  const response = await fetchImpl(opts.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", ...opts.headers },
    body: JSON.stringify({ messages: opts.messages, context: opts.context ?? {} }),
    ...(opts.signal && { signal: opts.signal }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText);
    throw new Error(`Agent endpoint returned ${response.status}: ${text}`);
  }
  if (!response.body) throw new Error("Agent endpoint returned no body to stream.");

  for await (const data of parseSSE(response.body)) {
    yield deserializeAgentEvent(data);
  }
}
