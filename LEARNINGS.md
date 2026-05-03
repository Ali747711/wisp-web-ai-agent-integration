# LEARNINGS.md

Running log of gotchas and surprises. Append-only. Format: `## YYYY-MM-DD — Topic` + 2-3 sentences.

---

## 2026-04-29 — `noUncheckedIndexedAccess` makes test code chattier than expected

With `tsconfig.base.json` set to strict + `noUncheckedIndexedAccess`, every `array[0]` is `T | undefined`. In application code this is the right call (catches real bugs around empty arrays / sparse maps), but in tests where you've literally just constructed a 2-element array, you need `arr[0]!` or `arr.at(-1)` with a follow-up assert. Worth the friction. Don't relax the flag.

## 2026-04-29 — `exactOptionalPropertyTypes` forbids `{ ...x, foo: undefined }`

When forwarding an optional `signal?: AbortSignal` to `fetch`, the natural pattern `fetch(url, { ...opts, signal: req.signal })` is rejected if `req.signal` could be `undefined` and the target type only allows `AbortSignal` (not `AbortSignal | undefined`). The fix is conditional spread: `...(req.signal && { signal: req.signal })`. Hit this in `providers/openai.ts` and `agent.ts`. Cleaner than nullish-coalesce gymnastics.

## 2026-04-29 — Tool-call argument streaming is per-token JSON, not per-call

OpenAI's streaming format emits tool-call args as a stream of partial JSON string deltas, sometimes one token at a time, indexed by tool-call slot. They give you an `id` only on the first delta for that slot — subsequent deltas only carry `index`. We accumulate per-id in a buffer and `JSON.parse` once at `tool_call_end`. Anthropic's API is structured differently, so the internal `LLMStreamEvent` protocol lets each adapter normalize on its own.

## 2026-04-29 — Don't throw out of the agent loop on command errors

First instinct was to let validation errors propagate as exceptions. Wrong: the LLM has already committed to a tool call and is waiting for a result. The correct shape is to return the error _as a tool result_ with `isError: true` so the model gets a structured "the call failed because X" message and can apologize / retry / pick a different tool. Throwing only makes sense for adapter-level network failures (no tool result possible) or `MaxStepsExceededError` (loop terminator).

## 2026-05-02 — CSS-only motion can carry the whole UX feel; framer-motion is rarely worth the dep cost

The UI redesign added breathing pulse, hover halo, panel spring-entrance, message stagger-in, and a streaming caret — all in CSS keyframes + transitions. Total cost: ~9KB more raw CSS string (~2KB gzipped). The same effects in framer-motion would have added 30-50KB gzipped to the consumer's bundle. For an SDK whose whole pitch includes "tree-shakeable, ESM + CJS, ~12kb gzipped," that math doesn't work. We left framer-motion as an *optional* peer dep for users who want it for their own UI, but the default UI never imports it. Lesson: animation libraries only earn their weight when you need physics-based interactions or shared layout transitions. For "make it feel premium," CSS variables + `cubic-bezier(0.32, 0.72, 0, 1)` + 6 keyframes go further than you'd expect.

## 2026-05-02 — `prefers-reduced-motion` is a single CSS rule, no JS needed

Wrapping every animated class in `@media (prefers-reduced-motion: reduce) { .x { animation: none !important; transition: none !important; } }` covers the entire UI in 8 lines. No need for `useReducedMotion` hooks or `motion-safe:` Tailwind variants. This works because we own all the animations in our CSS string — anyone overriding our CSS to add their own motion is responsible for honoring the preference themselves.

## 2026-05-02 — Measure gzipped, not raw, when claiming bundle size in marketing copy

Before the redesign, `@wisp/react` was 19.6KB raw / unmeasured-gzipped, and the README said "~12KB gzipped." After: 35.5KB raw / 8.2KB gzipped. Same headline number, very different reality. CSS strings (and other repetitive text content) compress to roughly 1/4 their raw size; ASCII English compresses similarly. So for any package whose payload is heavy on CSS / JSON / repeated identifiers, raw dist size is a misleading metric — `gzip -c dist/index.js | wc -c` is the one to publish.

## 2026-04-29 — Public Command type can't be type-parameterized when callers compose them into arrays

We initially wrote `Command<TParams extends ZodSchema, TResult>` so `defineCommand` could return a strongly-typed object. Then `commands: Command[]` (with default type params) became unassignable from any concrete `Command<ZodObject<X>>[]` because `TParams` appeared in the handler's argument position — TypeScript's `strictFunctionTypes` enforces contravariance there, and the error reads bizarrely ("ZodType is missing properties from ZodObject"). The fix: keep `defineCommand`'s **input** type strongly-parameterized (so callers get autocomplete on `handler` args) but have `defineCommand` **return** a plain `Command` whose `handler` is `(args: any, ctx) => unknown`. The narrowed type lives only inside the `defineCommand` call; once stored, all commands look identical structurally. This is the same trick tRPC uses internally for procedure storage.

## 2026-04-29 — Don't write `.js` extensions in TS source for Next.js apps

In `@wisp/core` (Node ESM library) we use explicit `.js` extensions on all relative imports — required when emitting native ESM. But Next's webpack/turbopack bundler doesn't honor that convention in app code: `import "./tasks.js"` fails with "Module not found". The fix in app-level code is just `import "./tasks"`. Library code keeps the `.js` (because the published package targets a Node ESM resolver). Worth noting in any future "wisp + Next" guide we publish.

## 2026-04-29 — `transpilePackages` in `next.config.mjs` is the path of least resistance for workspace-linked SDK packages

When a Next app uses workspace deps (`workspace:*`), its bundler sees raw ESM dist files. Without `transpilePackages: ["@wisp/core", ...]`, Next sometimes refuses to process them (older Next versions especially). Adding the entry has zero downside in production builds and saves an entire class of "module resolution" headaches. Documented this in the example's `next.config.mjs`.

## 2026-04-29 — Diff-on-save in the storage subscriber, not a save-on-every-tick

The Zustand store fires `subscribe` listeners on every text-delta during streaming because the `streamingText` field changes. If we naively saved to storage on every fire, that's hundreds of `localStorage.setItem` calls per response — main-thread blocking + storage churn. We compare a JSON-serialized snapshot of `messages` against the last saved value and only write when it actually changed. Net result: one save per turn (user message + assistant message), not per token.

## 2026-04-29 — Browser storage adapters must SSR no-op silently, not throw

`localStorage` does not exist in Node. If our hooks ran on the server (e.g. RSC import path, suspense boundary), accessing `localStorage` would crash the build. Solution: `typeof window !== "undefined"` guard returning `null` from the storage getter. Save / load become async no-ops on the server. Client hydration then re-runs `load` once mounted. This matches how cookies-vs-localStorage typically gets handled in Next, and avoids forcing the dev to wrap the provider in `"use client"` boundaries themselves.

## 2026-04-29 — Pages Router needs `flushHeaders()` for SSE to actually flush before the first chunk

Without `res.flushHeaders()`, Node's `http` module buffers headers until the first significant body write — fine for normal JSON, but for SSE the browser doesn't know a stream is coming and waits. Calling `flushHeaders()` after `setHeader` and before `write` makes the browser open the EventSource cleanly. We made it optional in our `PagesApiResponse` type because `Next.NextApiResponse` exposes it but bare Node `http.ServerResponse` adds it via `_implicitHeader`/`flushHeaders` patches in newer versions — the optional chaining `res.flushHeaders?.()` covers both.

## 2026-04-29 — Radix Dialog requires a `Title` for screen readers, even if you want it visually hidden

Without a `<Dialog.Title>`, Radix logs a console warning ("Missing description / title for DialogContent"). For our chat panel the title is "Ask AI" (or the custom `label`), but visually the header already shows it. Solution: render `<Dialog.Title>` with inline styles that take it out of layout (`position: absolute; width: 1; height: 1; clip: rect(0 0 0 0)`) — the standard sr-only pattern. Pass `aria-describedby={undefined}` on `Dialog.Content` to silence the description warning when there isn't one.

## 2026-04-29 — `exactOptionalPropertyTypes` collides with React's "optional handler" convention

In React, `onClose?: () => void` is meant to permit `<Foo onClose={maybeUndefined} />`. With strict `exactOptionalPropertyTypes`, that's forbidden — the prop must be present-or-absent, not present-but-undefined. Fix per-prop: explicitly widen to `onClose?: (() => void) | undefined`. Don't relax the flag globally; it catches real bugs in the core where args really shouldn't be undefined.



We had `import type { ZodSchema, infer as ZInfer } from "zod"` and used `ZInfer<TParams>` in the code. The bundled `.d.ts` came out as `(args: infer<TParams>, ...)` — TS reads that as the `infer` keyword (only legal inside `extends`) and the consuming package fails to compile. Fix: `import type { z, ZodSchema } from "zod"` and define `type ZInfer<T> = z.infer<T>` locally. Lesson: when a TS keyword is also exported as an identifier from another module, alias-imports are unsafe across dts bundling.

## 2026-04-29 — `useSyncExternalStore` + Zustand vanilla beats `zustand/react` for SDK-internal state

We want callers to be able to mutate state from outside React (e.g. `agent.setContext({ ... })` from anywhere) AND use it from components. The cleanest answer is `zustand/vanilla` (returns a plain `{ getState, setState, subscribe }` store) plus `useSyncExternalStore` in our hooks for selective subscription. Avoids `zustand/react`'s `create` (which expects a React tree) and the Provider-context dance you'd otherwise do.

## 2026-04-29 — `Error` is not JSON-serializable; design the wire format around that up front

Default `JSON.stringify(new Error("x"))` yields `"{}"`. For our SSE wire format we flatten errors into `{ name, message, code? }` server-side and rehydrate to `Error` instances client-side in `deserializeAgentEvent`. Without this, the client can't `instanceof Error` check or read `.message` from streamed errors. The serialization helpers live in `@wisp/core/wire.ts` so both packages agree.

## 2026-04-29 — `x-accel-buffering: no` is needed when fronted by nginx (and harmless otherwise)

If a Next deployment sits behind nginx (e.g. self-hosted, some PaaS), nginx will buffer the SSE response and the user sees nothing until the agent finishes. Setting `x-accel-buffering: no` plus `cache-control: no-cache, no-transform` tells nginx not to. Vercel/CF/etc don't care. Cheap insurance — set on every SSE response.

## 2026-04-29 — Anthropic puts the system prompt on a separate top-level field, not in `messages`

OpenAI: `messages: [{ role: "system", ... }, { role: "user", ... }]`. Anthropic: `messages: [{ role: "user", ... }]` plus a sibling `system: "..."` string. If you forget, Anthropic returns 400 with no useful hint. We hoist all system messages into a single newline-joined `system` field in the adapter. The agent loop stays oblivious.

## 2026-04-29 — Anthropic tool results are `user` messages with a `tool_result` content block

The mental model is "the tool result comes back from the user (the harness) to the model." So a tool result message is shape: `{ role: "user", content: [{ type: "tool_result", tool_use_id, content, is_error? }] }`. Very different from OpenAI's dedicated `role: "tool"` message. Easy place to mis-map and watch the model hallucinate.

## 2026-04-29 — `Extract<Message, { role: "system" }>` returns `never` when role is a union literal

If `TextMessage` has `role: "system" | "user" | "assistant"` (one combined literal type, not three separate variants), `Extract<Message, { role: "system" }>` resolves to `never` because no member of the union has *only* role "system" — they all have the broader union. Fix: write a manual `for ... of` filter, not a typed `.filter()` predicate. Or: split `TextMessage` into three discriminated variants. Chose the loop — keeps the public type minimal.

## 2026-04-29 — `zod-to-json-schema` defaults add a `$ref` you don't want for tool schemas

OpenAI's tool calling expects a flat JSON Schema for `parameters`. The default `zod-to-json-schema` output wraps the schema in a `$defs` block with a top-level `$ref`. Pass `{ $refStrategy: "none", target: "openApi3" }` to inline everything. Will likely need a different `target` for Anthropic — note in `STATUS.md` known-issues.
