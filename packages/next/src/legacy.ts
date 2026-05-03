import {
  type Command,
  type CommandContext,
  type LLMProvider,
  type Message,
  createAgent,
  serializeAgentEvent,
} from "@wisp/core";

/**
 * Minimal subset of the Next.js Pages Router request/response we need.
 * Avoids a hard dependency on `next` types.
 */
export interface PagesApiRequest {
  method?: string;
  body: unknown;
  on(event: "close" | "aborted" | "end", listener: () => void): unknown;
}

export interface PagesApiResponse {
  status(code: number): PagesApiResponse;
  setHeader(name: string, value: string): void;
  write(chunk: string): boolean;
  end(body?: string): void;
  flushHeaders?(): void;
}

export interface CreateAgentRouteLegacyConfig {
  llm: LLMProvider;
  commands: Command[];
  systemPrompt?: string;
  maxSteps?: number;
  context?: (req: PagesApiRequest, clientContext: CommandContext) => Promise<CommandContext> | CommandContext;
}

export interface AgentRequestBody {
  messages: Message[];
  context?: CommandContext;
}

/**
 * Pages Router handler. Mount as `pages/api/agent.ts`:
 *
 *   export default createAgentRouteLegacy({ llm, commands });
 */
export function createAgentRouteLegacy(
  config: CreateAgentRouteLegacyConfig,
): (req: PagesApiRequest, res: PagesApiResponse) => Promise<void> {
  const agent = createAgent({
    llm: config.llm,
    commands: config.commands,
    ...(config.systemPrompt !== undefined && { systemPrompt: config.systemPrompt }),
    ...(config.maxSteps !== undefined && { maxSteps: config.maxSteps }),
  });

  return async (req, res) => {
    if (req.method && req.method !== "POST") {
      res.status(405).setHeader("allow", "POST");
      res.end(JSON.stringify({ error: { code: "METHOD_NOT_ALLOWED", message: "Use POST." } }));
      return;
    }

    let body: AgentRequestBody;
    try {
      body = typeof req.body === "string" ? (JSON.parse(req.body) as AgentRequestBody) : (req.body as AgentRequestBody);
    } catch {
      res.status(400).setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { code: "INVALID_BODY", message: "Body must be JSON." } }));
      return;
    }

    if (!body || !Array.isArray(body.messages)) {
      res.status(400).setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({ error: { code: "INVALID_BODY", message: "Body must include `messages`." } }),
      );
      return;
    }

    const clientContext = body.context ?? {};
    const ctx = config.context ? await config.context(req, clientContext) : clientContext;

    res.status(200);
    res.setHeader("content-type", "text/event-stream; charset=utf-8");
    res.setHeader("cache-control", "no-cache, no-transform");
    res.setHeader("connection", "keep-alive");
    res.setHeader("x-accel-buffering", "no");
    res.flushHeaders?.();

    const controller = new AbortController();
    req.on("close", () => controller.abort());

    try {
      for await (const event of agent.run({
        messages: body.messages,
        context: ctx,
        signal: controller.signal,
      })) {
        res.write(`data: ${serializeAgentEvent(event)}\n\n`);
      }
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      res.write(`data: ${serializeAgentEvent({ type: "error", error: e })}\n\n`);
      res.write(`data: ${serializeAgentEvent({ type: "done", reason: "error" })}\n\n`);
    } finally {
      res.end();
    }
  };
}
