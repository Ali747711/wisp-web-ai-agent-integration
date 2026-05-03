export class WispError extends Error {
  readonly code: string;
  readonly hint?: string;

  constructor(code: string, message: string, hint?: string) {
    super(hint ? `${message}\n\nHint: ${hint}` : message);
    this.name = "WispError";
    this.code = code;
    if (hint) this.hint = hint;
  }
}

export class CommandValidationError extends WispError {
  readonly commandName: string;
  readonly issues: unknown;

  constructor(commandName: string, issues: unknown) {
    super(
      "COMMAND_VALIDATION_FAILED",
      `Command "${commandName}" was called with arguments that failed Zod validation.`,
      "The LLM produced arguments that don't match the command's params schema. Check that the schema's .describe() text is clear, and that the model is capable of structured tool-calling.",
    );
    this.name = "CommandValidationError";
    this.commandName = commandName;
    this.issues = issues;
  }
}

export class CommandNotFoundError extends WispError {
  constructor(name: string, available: string[]) {
    super(
      "COMMAND_NOT_FOUND",
      `The model tried to call a command named "${name}", but it isn't registered.`,
      `Registered commands: [${available.join(", ")}]. Did you forget to pass it to createAgent({ commands })?`,
    );
    this.name = "CommandNotFoundError";
  }
}

export class LLMProviderError extends WispError {
  readonly providerId: string;
  readonly status?: number;

  constructor(providerId: string, message: string, status?: number, hint?: string) {
    super("LLM_PROVIDER_ERROR", `[${providerId}] ${message}`, hint);
    this.name = "LLMProviderError";
    this.providerId = providerId;
    if (status !== undefined) this.status = status;
  }
}

export class MaxStepsExceededError extends WispError {
  readonly steps: number;

  constructor(steps: number) {
    super(
      "MAX_STEPS_EXCEEDED",
      `Agent loop exceeded ${steps} steps without producing a final answer.`,
      "The model may be stuck in a tool-call loop. Increase maxSteps, simplify your tools, or check that command results give the model enough info to answer.",
    );
    this.name = "MaxStepsExceededError";
    this.steps = steps;
  }
}
