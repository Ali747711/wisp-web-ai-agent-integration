import type { LLMProvider, LLMRequest, LLMStreamEvent } from "../types.js";

export type Script = LLMStreamEvent[][];

export function fakeProvider(script: Script): LLMProvider & { calls: LLMRequest[] } {
  let step = 0;
  const calls: LLMRequest[] = [];

  return {
    id: "fake",
    calls,
    async *stream(req: LLMRequest): AsyncIterable<LLMStreamEvent> {
      calls.push(req);
      const events = script[step] ?? [];
      step += 1;
      for (const e of events) yield e;
    },
  };
}
