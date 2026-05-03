import {
  type AgentEvent,
  type Command,
  type CommandContext,
  type LLMProvider,
  type Message,
  createAgent,
  serializeAgentEvent,
} from "@wisp/core";

export interface CreateAgentRouteConfig {
  llm: LLMProvider;
  commands: readonly Command[];
  systemPrompt?: string;
  maxSteps?: number;
  /**
   * Build per-request context. Receives the incoming Request and any client-supplied
   * context. The merged result is forwarded to every command handler.
   */
  context?: (req: Request, clientContext: CommandContext) => Promise<CommandContext> | CommandContext;
}

export interface AgentRequestBody {
  messages: Message[];
  context?: CommandContext;
}

/**
 * Creates a Next.js App Router Route Handler set: `{ POST }`.
 * Mount as `app/api/agent/route.ts`:
 *
 *   export const { POST } = createAgentRoute({ llm, commands });
 */
export function createAgentRoute(config: CreateAgentRouteConfig): { POST: (req: Request) => Promise<Response> } {
  const agent = createAgent({
    llm: config.llm,
    commands: config.commands,
    ...(config.systemPrompt !== undefined && { systemPrompt: config.systemPrompt }),
    ...(config.maxSteps !== undefined && { maxSteps: config.maxSteps }),
  });

  return {
    async POST(req: Request): Promise<Response> {
      let body: AgentRequestBody;
      try {
        body = (await req.json()) as AgentRequestBody;
      } catch {
        return jsonError(400, "INVALID_BODY", "Request body must be JSON.");
      }

      if (!Array.isArray(body.messages)) {
        return jsonError(400, "INVALID_BODY", "Body must include `messages: Message[]`.");
      }

      const clientContext = body.context ?? {};
      const ctx = config.context ? await config.context(req, clientContext) : clientContext;

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const encoder = new TextEncoder();
          const send = (event: AgentEvent) => {
            controller.enqueue(encoder.encode(`data: ${serializeAgentEvent(event)}\n\n`));
          };

          try {
            for await (const event of agent.run({
              messages: body.messages,
              context: ctx,
              signal: req.signal,
            })) {
              send(event);
            }
          } catch (err) {
            const e = err instanceof Error ? err : new Error(String(err));
            send({ type: "error", error: e });
            send({ type: "done", reason: "error" });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive",
          "x-accel-buffering": "no",
        },
      });
    },
  };
}

function jsonError(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export type { Command, CommandContext, LLMProvider, Message } from "@wisp/core";
