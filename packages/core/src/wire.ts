import type { AgentEvent } from "./types.js";

/**
 * Wire format: serialize an AgentEvent for SSE transport.
 *
 * Errors are not natively JSON-serializable, so they're flattened to
 * `{ name, message, code? }`. The client reconstructs them as plain Error
 * instances via `deserializeAgentEvent`.
 */
export function serializeAgentEvent(event: AgentEvent): string {
  if (event.type === "error") {
    const err = event.error as Error & { code?: string };
    return JSON.stringify({
      type: "error",
      error: { name: err.name, message: err.message, ...(err.code && { code: err.code }) },
    });
  }
  return JSON.stringify(event);
}

export function deserializeAgentEvent(raw: string): AgentEvent {
  const parsed = JSON.parse(raw) as { type: string; [k: string]: unknown };
  if (parsed.type === "error") {
    const e = parsed.error as { name?: string; message?: string; code?: string };
    const err = new Error(e.message ?? "Unknown agent error") as Error & { code?: string };
    if (e.name) err.name = e.name;
    if (e.code) err.code = e.code;
    return { type: "error", error: err };
  }
  return parsed as unknown as AgentEvent;
}
