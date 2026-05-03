import { zodToJsonSchema } from "zod-to-json-schema";
import type { ZodSchema } from "zod";
import type { Command, DefineCommandConfig, ToolDefinition } from "./types.js";
import { CommandNotFoundError, CommandValidationError } from "./errors.js";

export type SchemaTarget = "openApi3" | "jsonSchema7";

export function defineCommand<TParams extends ZodSchema, TResult>(
  config: DefineCommandConfig<TParams, TResult>,
): Command {
  if (!config.name) {
    throw new Error("defineCommand: `name` is required.");
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.name)) {
    throw new Error(
      `defineCommand: name "${config.name}" must match /^[a-zA-Z_][a-zA-Z0-9_]*$/. Most LLM providers reject tool names with hyphens or spaces.`,
    );
  }
  return {
    name: config.name,
    description: config.description,
    params: config.params,
    ...(config.slash && { slash: config.slash }),
    handler: config.handler as Command["handler"],
  };
}

export function commandToTool(cmd: Command, target: SchemaTarget = "openApi3"): ToolDefinition {
  const schema = zodToJsonSchema(cmd.params, {
    $refStrategy: "none",
    target,
  }) as Record<string, unknown>;

  return {
    name: cmd.name,
    description: cmd.description,
    parameters: schema,
  };
}

export class CommandRegistry {
  private readonly byName = new Map<string, Command>();
  private readonly bySlash = new Map<string, Command>();

  constructor(commands: readonly Command[] = []) {
    for (const cmd of commands) this.register(cmd);
  }

  register(cmd: Command): void {
    if (this.byName.has(cmd.name)) {
      throw new Error(`CommandRegistry: duplicate command name "${cmd.name}".`);
    }
    this.byName.set(cmd.name, cmd);
    if (cmd.slash) {
      const slash = cmd.slash.startsWith("/") ? cmd.slash : `/${cmd.slash}`;
      if (this.bySlash.has(slash)) {
        throw new Error(`CommandRegistry: duplicate slash "${slash}".`);
      }
      this.bySlash.set(slash, cmd);
    }
  }

  get(name: string): Command | undefined {
    return this.byName.get(name);
  }

  getBySlash(slash: string): Command | undefined {
    const key = slash.startsWith("/") ? slash : `/${slash}`;
    return this.bySlash.get(key);
  }

  list(): Command[] {
    return [...this.byName.values()];
  }

  toolDefinitions(target: SchemaTarget = "openApi3"): ToolDefinition[] {
    return this.list().map((cmd) => commandToTool(cmd, target));
  }

  async execute(name: string, rawArgs: unknown, ctx: Record<string, unknown>): Promise<unknown> {
    const cmd = this.get(name);
    if (!cmd) {
      throw new CommandNotFoundError(name, [...this.byName.keys()]);
    }
    const parsed = cmd.params.safeParse(rawArgs);
    if (!parsed.success) {
      throw new CommandValidationError(name, parsed.error.issues);
    }
    return cmd.handler(parsed.data, ctx);
  }
}
