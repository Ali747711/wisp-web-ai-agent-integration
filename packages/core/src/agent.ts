import { CommandRegistry } from "./command.js";
import { MaxStepsExceededError, WispError } from "./errors.js";
import type {
  AgentConfig,
  AgentEvent,
  AgentRunInput,
  AssistantToolCallMessage,
  Message,
  ToolCall,
  ToolResultMessage,
} from "./types.js";

const DEFAULT_MAX_STEPS = 10;

export class Agent {
  readonly llm: AgentConfig["llm"];
  readonly registry: CommandRegistry;
  readonly systemPrompt?: string;
  readonly maxSteps: number;

  constructor(config: AgentConfig) {
    this.llm = config.llm;
    this.registry = new CommandRegistry(config.commands);
    if (config.systemPrompt) this.systemPrompt = config.systemPrompt;
    this.maxSteps = config.maxSteps ?? DEFAULT_MAX_STEPS;
  }

  async *run(input: AgentRunInput): AsyncGenerator<AgentEvent, void, void> {
    const maxSteps = input.maxSteps ?? this.maxSteps;
    const ctx = input.context ?? {};
    const history: Message[] = this.systemPrompt
      ? [{ role: "system", content: this.systemPrompt }, ...input.messages]
      : [...input.messages];

    const tools = this.registry.toolDefinitions(this.llm.schemaFlavor ?? "openApi3");

    for (let step = 0; step < maxSteps; step++) {
      const stepResult = await this.#runStep(history, tools, input.signal);

      if (stepResult.assistantMessage) {
        history.push(stepResult.assistantMessage);
        yield { type: "message", message: stepResult.assistantMessage };
      }

      if (stepResult.toolCalls.length === 0) {
        yield { type: "done", reason: "stop" };
        return;
      }

      for (const call of stepResult.toolCalls) {
        yield { type: "tool_call", call };
        const resultMsg = await this.#executeTool(call, ctx);
        history.push(resultMsg);
        yield { type: "tool_result", result: resultMsg };
        yield { type: "message", message: resultMsg };
      }
    }

    const err = new MaxStepsExceededError(maxSteps);
    yield { type: "error", error: err };
    yield { type: "done", reason: "max_steps" };
  }

  async #runStep(
    messages: Message[],
    tools: ReturnType<CommandRegistry["toolDefinitions"]>,
    signal?: AbortSignal,
  ): Promise<{ assistantMessage: Message | null; toolCalls: ToolCall[] }> {
    const stream = this.llm.stream({ messages, tools, ...(signal && { signal }) });

    let textBuffer = "";
    const toolCallMap = new Map<string, { name: string; argsBuffer: string }>();
    const orderedIds: string[] = [];

    for await (const event of stream) {
      switch (event.type) {
        case "text":
          textBuffer += event.delta;
          break;
        case "tool_call_start":
          toolCallMap.set(event.id, { name: event.name, argsBuffer: "" });
          orderedIds.push(event.id);
          break;
        case "tool_call_args_delta": {
          const entry = toolCallMap.get(event.id);
          if (entry) entry.argsBuffer += event.delta;
          break;
        }
        case "tool_call_end":
          break;
        case "error":
          throw event.error;
        case "done":
          break;
      }
    }

    const toolCalls: ToolCall[] = orderedIds.map((id) => {
      const entry = toolCallMap.get(id);
      if (!entry) throw new WispError("INTERNAL", `Tool call id ${id} missing from buffer.`);
      const args = entry.argsBuffer.trim() ? safeJsonParse(entry.argsBuffer) : {};
      return { id, name: entry.name, args };
    });

    if (toolCalls.length === 0) {
      const msg: Message = { role: "assistant", content: textBuffer };
      return { assistantMessage: msg, toolCalls: [] };
    }

    const msg: AssistantToolCallMessage = {
      role: "assistant",
      content: textBuffer,
      toolCalls,
    };
    return { assistantMessage: msg, toolCalls };
  }

  async #executeTool(call: ToolCall, ctx: Record<string, unknown>): Promise<ToolResultMessage> {
    try {
      const result = await this.registry.execute(call.name, call.args, ctx);
      return {
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        result,
      };
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      return {
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        result: { error: error.message, code: err instanceof WispError ? err.code : "UNKNOWN" },
        isError: true,
      };
    }
  }
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return { __raw: raw, __parseError: true };
  }
}

export function createAgent(config: AgentConfig): Agent {
  return new Agent(config);
}
