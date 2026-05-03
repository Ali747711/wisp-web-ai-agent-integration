import { LLMProviderError } from "../errors.js";
import { parseSSE } from "../sse.js";
import type {
  AssistantToolCallMessage,
  LLMProvider,
  LLMRequest,
  LLMStreamEvent,
  Message,
  SchemaFlavor,
  ToolDefinition,
  ToolResultMessage,
} from "../types.js";

export interface AnthropicConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  apiVersion?: string;
  maxTokens?: number;
  fetch?: typeof fetch;
}

const DEFAULT_MAX_TOKENS = 4096;

export function anthropic(config: AnthropicConfig): LLMProvider {
  const baseUrl = config.baseUrl ?? "https://api.anthropic.com/v1";
  const apiVersion = config.apiVersion ?? "2023-06-01";
  const maxTokens = config.maxTokens ?? DEFAULT_MAX_TOKENS;
  const fetchImpl = config.fetch ?? globalThis.fetch;
  const schemaFlavor: SchemaFlavor = "jsonSchema7";

  return {
    id: "anthropic",
    schemaFlavor,
    async *stream(req: LLMRequest): AsyncIterable<LLMStreamEvent> {
      const { system, messages } = splitSystem(req.messages);

      const body: Record<string, unknown> = {
        model: config.model,
        max_tokens: maxTokens,
        messages: messages.map(toAnthropicMessage),
        stream: true,
      };
      if (system) body.system = system;
      if (req.tools.length > 0) body.tools = req.tools.map(toAnthropicTool);

      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl}/messages`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": config.apiKey,
            "anthropic-version": apiVersion,
          },
          body: JSON.stringify(body),
          ...(req.signal && { signal: req.signal }),
        });
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        throw new LLMProviderError(
          "anthropic",
          `Network error: ${e.message}`,
          undefined,
          "Check your internet connection and that baseUrl is reachable.",
        );
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new LLMProviderError(
          "anthropic",
          `HTTP ${response.status}: ${text || response.statusText}`,
          response.status,
          response.status === 401
            ? "Check your ANTHROPIC_API_KEY."
            : response.status === 400
              ? "Likely a malformed request. Check the model name and that tool schemas are valid JSON Schema 7."
              : undefined,
        );
      }
      if (!response.body) {
        throw new LLMProviderError("anthropic", "Response had no body to stream.");
      }

      const blockToToolId = new Map<number, string>();
      let stopReason: string | null = null;

      for await (const data of parseSSE(response.body)) {
        let evt: AnthropicEvent;
        try {
          evt = JSON.parse(data);
        } catch {
          continue;
        }

        switch (evt.type) {
          case "content_block_start": {
            if (evt.content_block?.type === "tool_use") {
              const id = evt.content_block.id;
              const name = evt.content_block.name ?? "";
              if (id !== undefined) {
                blockToToolId.set(evt.index, id);
                yield { type: "tool_call_start", id, name };
              }
            }
            break;
          }
          case "content_block_delta": {
            const delta = evt.delta;
            if (!delta) break;
            if (delta.type === "text_delta" && typeof delta.text === "string") {
              yield { type: "text", delta: delta.text };
            } else if (delta.type === "input_json_delta" && typeof delta.partial_json === "string") {
              const id = blockToToolId.get(evt.index);
              if (id) yield { type: "tool_call_args_delta", id, delta: delta.partial_json };
            }
            break;
          }
          case "content_block_stop": {
            const id = blockToToolId.get(evt.index);
            if (id) yield { type: "tool_call_end", id };
            break;
          }
          case "message_delta": {
            if (evt.delta?.stop_reason) stopReason = evt.delta.stop_reason;
            break;
          }
          case "message_stop": {
            yield { type: "done", finishReason: mapStopReason(stopReason) };
            return;
          }
          case "error": {
            const message = evt.error?.message ?? "Anthropic stream error";
            throw new LLMProviderError("anthropic", message);
          }
          default:
            break;
        }
      }

      yield { type: "done", finishReason: mapStopReason(stopReason) };
    },
  };
}

function splitSystem(messages: Message[]): { system: string | undefined; messages: Message[] } {
  const systemParts: string[] = [];
  const rest: Message[] = [];
  for (const m of messages) {
    if (m.role === "system") {
      systemParts.push(m.content);
    } else {
      rest.push(m);
    }
  }
  const system = systemParts.join("\n\n");
  return { system: system || undefined, messages: rest };
}

function toAnthropicTool(tool: ToolDefinition): unknown {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  };
}

function toAnthropicMessage(msg: Message): unknown {
  if (msg.role === "tool") {
    const t = msg as ToolResultMessage;
    return {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: t.toolCallId,
          content: typeof t.result === "string" ? t.result : JSON.stringify(t.result),
          ...(t.isError && { is_error: true }),
        },
      ],
    };
  }
  if (msg.role === "assistant" && "toolCalls" in msg) {
    const a = msg as AssistantToolCallMessage;
    const blocks: unknown[] = [];
    if (a.content) blocks.push({ type: "text", text: a.content });
    for (const tc of a.toolCalls) {
      blocks.push({
        type: "tool_use",
        id: tc.id,
        name: tc.name,
        input: typeof tc.args === "string" ? safeJsonParse(tc.args) : tc.args,
      });
    }
    return { role: "assistant", content: blocks };
  }
  return { role: msg.role, content: msg.content };
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function mapStopReason(reason: string | null): "stop" | "tool_calls" | "length" | "error" {
  if (reason === "tool_use") return "tool_calls";
  if (reason === "max_tokens") return "length";
  if (reason === "end_turn" || reason === "stop_sequence") return "stop";
  return "stop";
}

interface AnthropicEvent {
  type: string;
  index: number;
  content_block?: { type?: string; id?: string; name?: string };
  delta?: {
    type?: string;
    text?: string;
    partial_json?: string;
    stop_reason?: string;
  };
  error?: { message?: string };
}
