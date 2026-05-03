import type { z, ZodSchema } from "zod";

type ZInfer<T extends ZodSchema> = z.infer<T>;

export type Role = "system" | "user" | "assistant" | "tool";

export interface TextMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ToolCall {
  id: string;
  name: string;
  args: unknown;
}

export interface AssistantToolCallMessage {
  role: "assistant";
  content: string;
  toolCalls: ToolCall[];
}

export interface ToolResultMessage {
  role: "tool";
  toolCallId: string;
  name: string;
  result: unknown;
  isError?: boolean;
}

export type Message = TextMessage | AssistantToolCallMessage | ToolResultMessage;

export type CommandContext = Record<string, unknown>;

/**
 * The shape of a registered command as the SDK stores it.
 *
 * The handler is typed `(args: any, ...) => unknown` here so heterogeneous
 * commands compose into a single `Command[]` without hitting TypeScript's
 * function-arg contravariance check. Strong arg/return typing is preserved
 * at the call site of `defineCommand` via `DefineCommandConfig`.
 */
export interface Command {
  name: string;
  description: string;
  params: ZodSchema;
  slash?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (args: any, ctx: CommandContext) => Promise<unknown> | unknown;
}

export interface DefineCommandConfig<TParams extends ZodSchema, TResult> {
  name: string;
  description: string;
  params: TParams;
  slash?: string;
  handler: (args: ZInfer<TParams>, ctx: CommandContext) => Promise<TResult> | TResult;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LLMRequest {
  messages: Message[];
  tools: ToolDefinition[];
  signal?: AbortSignal;
}

export type LLMStreamEvent =
  | { type: "text"; delta: string }
  | { type: "tool_call_start"; id: string; name: string }
  | { type: "tool_call_args_delta"; id: string; delta: string }
  | { type: "tool_call_end"; id: string }
  | { type: "done"; finishReason: "stop" | "tool_calls" | "length" | "error" }
  | { type: "error"; error: Error };

export type SchemaFlavor = "openApi3" | "jsonSchema7";

export interface LLMProvider {
  readonly id: string;
  readonly schemaFlavor?: SchemaFlavor;
  stream(req: LLMRequest): AsyncIterable<LLMStreamEvent>;
}

export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "tool_call"; call: ToolCall }
  | { type: "tool_result"; result: ToolResultMessage }
  | { type: "message"; message: Message }
  | { type: "done"; reason: "stop" | "max_steps" | "error" }
  | { type: "error"; error: Error };

export interface AgentRunInput {
  messages: Message[];
  context?: CommandContext;
  signal?: AbortSignal;
  maxSteps?: number;
}

export interface AgentConfig {
  llm: LLMProvider;
  commands: readonly Command[];
  systemPrompt?: string;
  maxSteps?: number;
}

export interface StorageAdapter {
  load(sessionId: string): Promise<Message[] | null>;
  save(sessionId: string, messages: Message[]): Promise<void>;
  clear(sessionId: string): Promise<void>;
}
