import { LLMProviderError } from "../errors.js";
import { parseSSE } from "../sse.js";
import type {
  AssistantToolCallMessage,
  LLMProvider,
  LLMRequest,
  LLMStreamEvent,
  Message,
  ToolDefinition,
  ToolResultMessage,
} from "../types.js";

export interface OpenAIConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  organization?: string;
  fetch?: typeof fetch;
}

export function openai(config: OpenAIConfig): LLMProvider {
  const baseUrl = config.baseUrl ?? "https://api.openai.com/v1";
  const fetchImpl = config.fetch ?? globalThis.fetch;

  return {
    id: "openai",
    async *stream(req: LLMRequest): AsyncIterable<LLMStreamEvent> {
      const body = {
        model: config.model,
        messages: req.messages.map(toOpenAIMessage),
        ...(req.tools.length > 0 && {
          tools: req.tools.map(toOpenAITool),
          tool_choice: "auto",
        }),
        stream: true,
      };

      const headers: Record<string, string> = {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      };
      if (config.organization) headers["openai-organization"] = config.organization;

      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          ...(req.signal && { signal: req.signal }),
        });
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        throw new LLMProviderError("openai", `Network error: ${e.message}`, undefined, "Check your internet connection and that baseUrl is reachable.");
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new LLMProviderError(
          "openai",
          `HTTP ${response.status}: ${text || response.statusText}`,
          response.status,
          response.status === 401 ? "Check your OPENAI_API_KEY." : undefined,
        );
      }
      if (!response.body) {
        throw new LLMProviderError("openai", "Response had no body to stream.");
      }

      const seenToolIds = new Set<string>();

      for await (const data of parseSSE(response.body)) {
        if (data === "[DONE]") {
          yield { type: "done", finishReason: "stop" };
          return;
        }

        let parsed: OpenAIStreamChunk;
        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }

        const choice = parsed.choices?.[0];
        if (!choice) continue;

        const delta = choice.delta;
        if (delta?.content) {
          yield { type: "text", delta: delta.content };
        }

        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            const id = tc.id ?? `auto-${tc.index}`;
            if (tc.id && !seenToolIds.has(id)) {
              seenToolIds.add(id);
              yield { type: "tool_call_start", id, name: tc.function?.name ?? "" };
            }
            if (tc.function?.arguments) {
              yield { type: "tool_call_args_delta", id, delta: tc.function.arguments };
            }
          }
        }

        if (choice.finish_reason) {
          for (const id of seenToolIds) yield { type: "tool_call_end", id };
          yield {
            type: "done",
            finishReason: mapFinishReason(choice.finish_reason),
          };
          return;
        }
      }
    },
  };
}

function toOpenAITool(tool: ToolDefinition): unknown {
  return {
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  };
}

function toOpenAIMessage(msg: Message): unknown {
  if (msg.role === "tool") {
    const t = msg as ToolResultMessage;
    return {
      role: "tool",
      tool_call_id: t.toolCallId,
      content: typeof t.result === "string" ? t.result : JSON.stringify(t.result),
    };
  }
  if (msg.role === "assistant" && "toolCalls" in msg) {
    const a = msg as AssistantToolCallMessage;
    return {
      role: "assistant",
      content: a.content || null,
      tool_calls: a.toolCalls.map((tc) => ({
        id: tc.id,
        type: "function",
        function: {
          name: tc.name,
          arguments: typeof tc.args === "string" ? tc.args : JSON.stringify(tc.args),
        },
      })),
    };
  }
  return { role: msg.role, content: msg.content };
}

function mapFinishReason(reason: string): "stop" | "tool_calls" | "length" | "error" {
  if (reason === "tool_calls") return "tool_calls";
  if (reason === "length") return "length";
  if (reason === "stop") return "stop";
  return "error";
}

interface OpenAIStreamChunk {
  choices?: Array<{
    delta?: {
      content?: string;
      tool_calls?: Array<{
        index: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
    finish_reason?: string;
  }>;
}
