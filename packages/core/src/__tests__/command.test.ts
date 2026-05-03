import { describe, expect, it } from "vitest";
import { z } from "zod";
import { defineCommand, CommandRegistry, commandToTool } from "../command.js";

describe("defineCommand", () => {
  it("requires a name", () => {
    expect(() =>
      defineCommand({
        name: "",
        description: "x",
        params: z.object({}),
        handler: async () => null,
      }),
    ).toThrow(/name.*required/);
  });

  it("rejects names with hyphens or spaces", () => {
    expect(() =>
      defineCommand({
        name: "create-task",
        description: "x",
        params: z.object({}),
        handler: async () => null,
      }),
    ).toThrow(/must match/);
  });

  it("returns the config as-is for valid input", () => {
    const cmd = defineCommand({
      name: "ok",
      description: "ok",
      params: z.object({ a: z.string() }),
      handler: async () => "done",
    });
    expect(cmd.name).toBe("ok");
  });
});

describe("CommandRegistry", () => {
  it("rejects duplicate names", () => {
    const a = defineCommand({ name: "x", description: "x", params: z.object({}), handler: async () => null });
    expect(() => new CommandRegistry([a, a])).toThrow(/duplicate command name/);
  });

  it("normalizes slash commands with and without leading slash", () => {
    const cmd = defineCommand({
      name: "tasks",
      description: "list tasks",
      slash: "tasks",
      params: z.object({}),
      handler: async () => [],
    });
    const registry = new CommandRegistry([cmd]);
    expect(registry.getBySlash("/tasks")).toBe(cmd);
    expect(registry.getBySlash("tasks")).toBe(cmd);
  });
});

describe("commandToTool", () => {
  it("converts a Zod schema to JSON Schema for the LLM", () => {
    const cmd = defineCommand({
      name: "search",
      description: "search docs",
      params: z.object({ query: z.string().describe("the search term") }),
      handler: async () => [],
    });
    const tool = commandToTool(cmd);
    expect(tool.name).toBe("search");
    expect(tool.parameters).toMatchObject({
      type: "object",
      properties: { query: { type: "string", description: "the search term" } },
    });
  });
});
