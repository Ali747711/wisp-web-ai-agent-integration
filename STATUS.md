# STATUS.md — Living Project State

> This is Claude's persistent memory across sessions. Read this first. Update it last. Treat it like a logbook — append, don't rewrite history.

**Last updated:** 2026-05-02
**Current phase:** Phase 6 nearly done. UI redesign shipped (premium aesthetic, frosted glass, gradient bubble, motion). 14/14 tests still green. Only npm publish remains.
**Next session should start with:** Reading this file, then `CLAUDE.md`, then the most recent entry in "Decision Log" below.

---

## 1. Current Phase

We are in **Phase 0: Public API Design (README-driven development).**

The rule for this phase: **no implementation code.** We design the developer-facing API surface, write the dream README, and only start writing real code once the API feels right.

### Phases (high level)

- [x] **Phase 0** — Design public API surface (README-driven). _Shipped: `README_v1.md` first draft._
- [x] **Phase 1** — Core orchestrator + OpenAI adapter (Node-only smoke test). _Shipped: `@wisp/core` with Agent loop, CommandRegistry, OpenAI streaming adapter, hand-rolled SSE parser, 10/10 tests green, Node smoke script proves end-to-end flow with fake LLM._
- [x] **Phase 2** — Commands API + Anthropic adapter. _Shipped: per-provider schema flavor (OpenAI=openApi3, Anthropic=jsonSchema7), full tool-call round-trip on both providers, 14/14 tests green. Real-API integration tests deferred (optional)._
- [x] **Phase 3** — React hooks + Next.js route helper + wire format. _Shipped: `@wisp/react` (`<AgentProvider>`, `useChat`, `useAgent`, `useCommand`, Zustand vanilla store, SSE transport with abort), `@wisp/next` (`createAgentRoute` returning `{ POST }` that streams `AgentEvent`s as SSE with rehydratable errors). 25/25 tests green._
- [x] **Phase 4** — UI kit. _Shipped: `<AgentBubble>` floating launcher (Radix Dialog + Sparkles icon, 4 corner positions), `<AgentChat>` composable (`Header` / `Messages` / `Input` subcomponents + sensible default layout), CSS-variable theme tokens injected once via `<style>` tag (light + dark via `prefers-color-scheme` or `data-wisp-theme`), live token streaming via `streamingText`, accessible (`role="log" aria-live="polite"`, focusable trigger, screen-reader-only Dialog title). 28/28 tests green._
- [x] **Phase 5** — Memory adapters + Pages Router. _Shipped: `inMemoryStorage`, `localStorageStorage`, `sessionStorageStorage` (all SSR-safe via `typeof window` guards), wired into `<AgentProvider storage sessionId>` with hydrate-on-mount + diff-on-save (skips save when JSON unchanged). Pages Router: `createAgentRouteLegacy` exported from `@wisp/next/legacy`, returns a `(req, res) => Promise<void>` handler that streams SSE manually via `res.write` and aborts on `req.on("close")`. Custom `prefix` option for browser storage avoids key collisions._
- [~] **Phase 6** — Mintlify docs + example app + npm publish v0.1.0 _← almost done: example app shipped, full Mintlify site written, only npm publish remains_
- [ ] **Phase 3** — React hooks (useAgent, useChat, useCommand)
- [ ] **Phase 4** — UI kit (AgentBubble, AgentChat)
- [ ] **Phase 5** — Next.js helper + memory + Anthropic adapter
- [ ] **Phase 6** — Docs site + example app + npm publish v0.1.0

When a phase is done, check the box and add a one-line summary of what was actually shipped (vs. what was planned).

---

## 2. Repo State

```
.
├── CLAUDE.md
├── LEARNINGS.md
├── README_v1.md
├── STATUS.md
├── package.json            # workspace root, pnpm@9
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── docs/                   # Mintlify site (23 MDX pages)
│   ├── mint.json
│   ├── introduction.mdx
│   ├── quickstart.mdx
│   ├── snippets/install.mdx
│   ├── concepts/{commands,context,memory,streaming,errors}.mdx
│   ├── api/{define-command,create-agent,providers,storage,types,
│   │       agent-provider,agent-bubble,agent-chat,
│   │       use-chat,use-agent,use-command,
│   │       create-agent-route,create-agent-route-legacy}.mdx
│   └── recipes/{task-manager,support-bot,dashboard}.mdx
├── examples/
│   └── task-manager-demo/  # Next.js App Router demo — typechecks + builds
│       ├── package.json
│       ├── tsconfig.json
│       ├── next.config.mjs
│       ├── next-env.d.ts
│       ├── README.md
│       ├── .env.example
│       ├── lib/
│       │   ├── tasks.ts          # in-memory task store
│       │   └── agent-commands.ts # 4 wisp commands
│       └── app/
│           ├── globals.css
│           ├── layout.tsx
│           ├── page.tsx
│           ├── providers.tsx     # AgentProvider + AgentBubble
│           ├── TaskList.tsx
│           └── api/
│               ├── agent/route.ts # createAgentRoute
│               └── tasks/route.ts # GET /api/tasks for the UI
└── packages/
    ├── core/               # @wisp/core — built, tested, smoke-green
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── tsup.config.ts
    │   ├── vitest.config.ts
    │   ├── scripts/smoke.mjs
    │   └── src/
    │       ├── agent.ts
    │       ├── command.ts
    │       ├── errors.ts
    │       ├── index.ts
    │       ├── sse.ts
    │       ├── storage.ts             # inMemoryStorage / localStorageStorage / sessionStorageStorage
    │       ├── types.ts
    │       ├── wire.ts                # serialize/deserialize AgentEvent for SSE
    │       ├── providers/openai.ts
    │       ├── providers/anthropic.ts
    │       └── __tests__/
    │           ├── agent.test.ts
    │           ├── anthropic.test.ts
    │           ├── command.test.ts
    │           ├── storage.test.ts
    │           └── fake-provider.ts
    ├── react/              # @wisp/react — built, tested
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── tsup.config.ts
    │   ├── vitest.config.ts
    │   └── src/
    │       ├── index.ts
    │       ├── provider.tsx     # <AgentProvider>, useAgentContext
    │       ├── hooks.ts         # useChat / useAgent / useCommand
    │       ├── store.ts         # Zustand vanilla store
    │       ├── transport.ts     # POST → SSE → AgentEvent stream
    │       ├── test-setup.ts    # RTL cleanup + jest-dom matchers
    │       ├── provider.test.tsx     # hydration + persistence
    │       ├── store.test.ts
    │       ├── transport.test.ts
    │       └── ui/
    │           ├── styles.ts        # CSS-variable theme + injected styles
    │           ├── AgentBubble.tsx  # floating launcher (Radix Dialog)
    │           ├── AgentChat.tsx    # composable chat (Header/Messages/Input)
    │           └── AgentBubble.test.tsx
    └── next/               # @wisp/next — built, tested
        ├── package.json    # exports . (App Router) + ./legacy (Pages Router)
        ├── tsconfig.json
        ├── tsup.config.ts
        ├── vitest.config.ts
        └── src/
            ├── index.ts        # createAgentRoute (App Router) — { POST }
            ├── index.test.ts
            ├── legacy.ts       # createAgentRouteLegacy (Pages Router) — (req,res)
            └── legacy.test.ts
```

### Key files (when they exist)

- `CLAUDE.md` — project constitution (read-only without explicit approval)
- `STATUS.md` — this file
- `LEARNINGS.md` — running log of gotchas and surprises
- `packages/core/` — framework-agnostic logic
- `packages/react/` — React layer
- `packages/next/` — Next.js helpers
- `examples/task-manager-demo/` — the demo app
- `docs/` — Mintlify site

---

## 3. Decision Log

> Append-only. Newest first. Never delete — strike through and replace if a decision changes, with the reason.

### 2026-05-02 — UI redesign: premium AI-assistant aesthetic

- **New aesthetic direction.** Moved away from the generic flat-indigo bubble to a **violet→blue gradient + warm-orange status dot** palette inspired by Raycast/Linear/Arc. The trigger now feels alive (breathing animation, hover halo, status pulse, icon micro-rotation). The panel is **frosted glass** (`backdrop-filter: blur(24px) saturate(180%)`) with multi-layer shadows and a thin gradient accent line at the top.
- **Trigger upgrades.** Gradient background, soft outer halo on hover, focus-visible ring with accent glow, ~2px lift on hover, depth on press. Optional `showStatus` prop (default `true`) renders a 10px green dot in the corner with a breathing pulse — signals that the agent is alive without being noisy.
- **Panel motion.** CSS-only spring-feeling entrance (`cubic-bezier(0.32, 0.72, 0, 1)` over 360ms) anchored to the bubble corner via `transform-origin`. Overlay fades in. All animations respect `prefers-reduced-motion: reduce`.
- **Header.** Avatar tile (gradient square) + title + status dot. Close button gains a subtle hover background.
- **Messages.** User bubbles now ship the gradient + a soft outer glow; assistant bubbles use a subtle filled surface; tool messages are dashed monospace cards. Each new message has a 240ms `translate-y(6px) → 0` entrance.
- **Welcome state.** When `messages.length === 0`, render a centered badge + "How can I help?" + hint. Optional `suggestions: string[]` prop on `<AgentChat>` renders clickable starter prompts that send themselves on click.
- **Input.** Pill-shaped wrapper with focus-glow ring (`box-shadow: 0 0 0 4px var(--wisp-accent-glow)`), auto-growing textarea (capped at 140px), and a square send button that **morphs to a stop button** while streaming — clicking it calls `useChat().abort()`.
- **Theme tokens expanded.** Added `--wisp-bg-elevated` (frosted layer), `--wisp-subtle`, `--wisp-border-strong`, `--wisp-shadow-sm/md/lg`, `--wisp-accent-2` (gradient end stop), `--wisp-accent-glow`, `--wisp-status`, `--wisp-ease`. Devs can override any of these to re-skin without touching the components.
- **Backwards compatibility.** Public props of `<AgentBubble>` and `<AgentChat>` are unchanged except for two **additive** props: `showStatus?: boolean` on the bubble, `title?: string` and `suggestions?: string[]` on `<AgentChat>`. All 14 existing tests pass without modification.
- **Bundle.** `@wisp/react` ESM is now 35.5KB raw (was 19.6KB) — the increase is almost entirely the larger inlined CSS string (now ~13KB). **Gzipped: 8.2KB**, which is actually *under* the README's "~12KB gzipped" claim. The README claim was previously flagged as drift; it's now correct.
- **Files touched:** `packages/react/src/ui/styles.ts` (rewritten), `packages/react/src/ui/AgentBubble.tsx` (status dot, icon wrap), `packages/react/src/ui/AgentChat.tsx` (avatar header, welcome state, suggestions, send→stop morph, auto-grow input).

### 2026-04-29 (PM) — Mintlify docs site shipped (23 pages)

- **Structure** under `docs/`:
  - Top-level: `mint.json` (Mintlify config), `introduction.mdx`, `quickstart.mdx`
  - `concepts/`: `commands`, `context`, `memory`, `streaming`, `errors`
  - `api/`: 13 pages — `define-command`, `create-agent`, `providers`, `storage`, `types`, `agent-provider`, `agent-bubble`, `agent-chat`, `use-chat`, `use-agent`, `use-command`, `create-agent-route`, `create-agent-route-legacy`
  - `recipes/`: `task-manager`, `support-bot`, `dashboard`
  - `snippets/`: `install.mdx` (reusable install block)
- **Voice** kept practical / pragmatic. Each concept page links forward to the relevant API page; each API page mirrors a real signature from the codebase. The recipes are end-to-end builds — task manager mirrors the `examples/task-manager-demo` we shipped, support bot shows strict-system-prompt + retrieval pattern, dashboard shows the "context-driven" pattern that's the killer use case.
- **Cross-checked**: every page in `mint.json`'s `navigation.pages` has a matching file on disk; no orphaned files. Verified with a small Node script.
- Did **not** validate live with `mintlify dev` — no CLI installed in this environment. Format is standard MDX + Mintlify components (`<CardGroup>`, `<ResponseField>`, `<Note>`, `<CodeGroup>`, etc.) which Mintlify will render at build time.
- README claim of "~12kb gzipped" still needs measurement and correction before publish.

### 2026-04-29 (PM) — `examples/task-manager-demo` shipped + variance fix in Command type

- **Built `examples/task-manager-demo`** (Next.js 15 App Router) implementing the Killer Test from CLAUDE.md §8. Four wisp commands (`createTask`, `listTasks`, `completeTask`, `deleteTask`), all backed by an in-memory store. Provider auto-picks Anthropic if `ANTHROPIC_API_KEY` is set, else OpenAI; model overridable with `WISP_MODEL`. Provider in `app/providers.tsx` uses `storage="localStorage"` so the chat survives reloads. UI is a simple list + the floating `<AgentBubble />`.
- **`next.config.mjs`** uses `transpilePackages: ["@wisp/core", "@wisp/react", "@wisp/next"]` so the workspace dist is processed alongside the Next code (avoids ESM/CJS interop pain when symlinked).
- **List refresh strategy**: `TaskList.tsx` re-fetches `/api/tasks` whenever `useChat().messages.length` changes — cheap signal that "the agent did something". Will replace with a real revalidation primitive (e.g. `router.refresh()` after a tool result event) when we have one.
- **`next build` succeeds**: 138KB First Load JS for `/`, with `/api/agent` and `/api/tasks` as dynamic Node-runtime routes.

#### Variance fix to public `Command` type (breaking-but-cosmetic)

- **Problem:** `defineCommand({ params: z.object({title:string}), handler: ({title}) => ... })` returned `Command<ZodObject<{title:string}>, R>`. An array of differently-typed commands wouldn't unify to `Command[]` because `TParams` appeared in contravariant position via the handler arg → TypeScript correctly rejected the assignment.
- **Fix:** dropped the type parameters from the public `Command` interface entirely. `Command.handler` is now `(args: any, ctx) => Promise<unknown> | unknown`. `defineCommand`'s **input** type (`DefineCommandConfig<TParams, TResult>`) is still strongly typed, so callers get full autocomplete + arg checking inside the handler. The **return** type is plain `Command`, which composes uniformly into arrays and config objects.
- All 41 tests still pass; example app typechecks and builds. Net effect: identical DX at the call site, simpler types in arrays.

### 2026-04-29 (PM) — Phase 5 shipped: storage + Pages Router

- **Storage adapters** in `@wisp/core/storage.ts`: `inMemoryStorage()`, `localStorageStorage({ prefix? })`, `sessionStorageStorage({ prefix? })`. All implement the existing `StorageAdapter` interface (`load` / `save` / `clear`). Browser adapters guard with `typeof window !== "undefined"` so they SSR-safely no-op on the server. `try/catch` around `JSON.parse` and `setItem` swallows quota / private-mode / corruption errors silently — the chat still works in memory if storage fails.
- **`<AgentProvider storage sessionId>`** glue: on mount, calls `storage.load(sessionId)` and hydrates `messages` if non-empty. Subscribes to the store with a JSON-string diff so we only call `storage.save` when messages actually change (avoids hot-loop saves on every text-delta tick — those don't update `messages`, only `streamingText`).
- **Storage prop accepts**: `"memory"` (default), `"session"`, `"localStorage"`, or any custom `StorageAdapter`. The presets resolve via `resolveStorage()` in the provider; the actual adapter is mint-once via `useRef` so swapping the prop after mount is intentionally a no-op (matches React state ownership patterns — devs unmount/remount with a new key to reset).
- **Pages Router helper** at `@wisp/next/legacy`: `createAgentRouteLegacy({ llm, commands, context, ... })` returns `(req, res) => Promise<void>`. Mirrors the App Router shape but writes SSE chunks manually via `res.write()` instead of returning a `Response`. Aborts the agent run when `req.on("close")` fires (covers user navigations + connection drops).
- **`@wisp/next` is now multi-entry**: `package.json#exports` exposes both `.` (App Router) and `./legacy` (Pages). `tsup.config.ts` builds both as separate ESM + CJS + dts bundles, with the `next` package independent of which entry the dev imports.
- **Tests**: 5 storage tests (round-trip, isolation, prefix, SSR no-op, corrupted JSON), 3 provider tests (hydrate, persist on send, no-op when load returns null), 5 legacy route tests (405, 400, tool round-trip, stringified-body path, context merge). All 41 tests green.

### 2026-04-29 (PM) — Phase 4 shipped: default UI kit

- **`<AgentBubble>`** uses Radix `Dialog` for focus trap + Esc-to-close + portal mount. Trigger is a fixed-position button with 4 corner positions (`bottom-right` default). Custom `label`, `icon`, and `theme` props all work.
- **`<AgentChat>`** is composable Radix-style: `<AgentChat.Header>`, `<AgentChat.Messages>`, `<AgentChat.Input>`. Default layout (no children) renders all three plus an error banner. Each subcomponent accepts `className` so devs can re-skin without losing semantics. `<AgentChat.Messages>` auto-scrolls to bottom on new tokens.
- **Theming** = pure CSS variables. Default theme reacts to `prefers-color-scheme`. Devs can override per-instance via `data-wisp-theme="light|dark"` on the bubble/panel, or globally by overriding any `--wisp-*` variable in their app's CSS. No Tailwind required, no global CSS import — styles inject lazily via `ensureStyles()` on first render.
- **Streaming UX**: while `useChat().isStreaming === true`, the `streamingText` buffer renders as a tentative assistant bubble with a blinking cursor. On the final `message` event the buffer is replaced with the canonical message in `messages[]`.
- **Accessibility**: trigger button has `aria-label`, message log uses `role="log" aria-live="polite"`, Dialog has a screen-reader-only title (Radix requires this; we hide it visually). Tab + Enter to send, Shift+Enter for newline.
- **Tests** (jsdom): trigger renders, click reveals panel, type+Enter posts to fake fetch with the right body, both turns render in the messages log, custom label/position propagate. 3 UI tests passing.
- **Bundle delta**: `@wisp/react` went 7.4KB → 18.3KB ESM. About 3.4KB is the inlined CSS string; rest is the components. Still well under typical chat-UI libraries. The README claim of "~12kb gzipped" was pre-UI; update before publish.

### 2026-04-29 (PM) — Phase 3 shipped: `@wisp/react` + `@wisp/next` + wire format

- **Wire format** decided: each `AgentEvent` is JSON-serialized as one SSE `data:` block. `Error` is flattened to `{ name, message, code? }` and rehydrated to a real `Error` instance on the client. `serializeAgentEvent` / `deserializeAgentEvent` exported from `@wisp/core`.
- **`@wisp/next/createAgentRoute`** returns `{ POST(req): Response }` for App Router. Pipes the agent's async-generator into a `ReadableStream<Uint8Array>`, sends with `text/event-stream` + `cache-control: no-cache, no-transform` + `x-accel-buffering: no`. Forwards `req.signal` so client aborts propagate. Wraps thrown adapter errors into a final `error` + `done(error)` pair (so the client always observes a clean shutdown).
- **`@wisp/next` body shape**: `{ messages: Message[], context?: CommandContext }`. Server-side `context(req, clientContext)` callback merges client and server context — server fields win on collision (the test enforces this so a client can't spoof e.g. `userId`).
- **`@wisp/react/AgentProvider`** mints one Zustand vanilla store per provider instance (via `useRef` + lazy init — survives StrictMode double-invoke). Context exposes `endpoint`, `store`, `fetch`, `headers`, `onError`.
- **`useChat`** owns an `AbortController` per send, exposes `{ messages, streamingText, isStreaming, error, send, clear, abort }`. `streamingText` is the live token buffer; on the final assistant `message` event we replace the buffer with the canonical message in `messages[]`.
- **`useAgent`** is the context surface (`setContext` with replacement-or-updater + `patchContext` shallow-merge). **`useCommand(name)`** wraps a slash invocation as `/<name> <json-args>` user message.
- **Zustand vanilla over react**: keeps the store mutable from outside React (e.g. `agent.setContext` from a non-component) and lets us pick what to subscribe to with `useSyncExternalStore`. Avoids the "Provider hell" the README mentioned.
- Tests: 8 in `@wisp/react` (5 store + 3 transport), 3 in `@wisp/next` (route, context merging, 400). Hook tests deferred until Phase 4 (will need jsdom + `@testing-library/react` for the UI components anyway — bundle the setup once).
- Bundle sizes: `@wisp/core` 19.0KB ESM, `@wisp/react` 7.4KB ESM, `@wisp/next` 2.1KB ESM.

### 2026-04-29 (PM) — Anthropic adapter shipped (still v1 scope)

- Added `anthropic({ apiKey, model })` provider in `packages/core/src/providers/anthropic.ts`. Implements the same `LLMProvider` interface as OpenAI — agent loop is unchanged, validating the design.
- Provider-specific JSON Schema flavor: `LLMProvider.schemaFlavor` is now optional (`"openApi3" | "jsonSchema7"`). `commandToTool` and `CommandRegistry.toolDefinitions` accept a target. Agent reads `llm.schemaFlavor` and threads it through. Default = `openApi3` (backwards-compatible for OpenAI).
- Anthropic-specific message mapping: system messages are hoisted to the top-level `system` field; tool results are wrapped in `user` messages with `tool_result` content blocks; assistant tool calls use `tool_use` blocks.
- Anthropic stream events normalized: `content_block_start(tool_use)` → `tool_call_start`, `content_block_delta(input_json_delta)` → `tool_call_args_delta`, `content_block_stop` → `tool_call_end`. Text deltas pass through.
- 4 new tests (text streaming, tool round-trip, system hoisting, schema flavor verification). 14/14 total green.
- Bundle: ESM 18.34KB, CJS 18.66KB (was 12.7KB / 13.0KB pre-Anthropic).

### 2026-04-29 — Package name = `wisp`; Phase 1 complete

- Package name resolved: **wisp** → `@wisp/core`, `@wisp/react`, `@wisp/next`. (npm availability not yet verified — confirm before publish.)
- Public surface for v1 is locked behind `@wisp/core`'s `index.ts`: `defineCommand`, `createAgent`, `Agent`, `openai`, error types, `parseSSE`, and types.
- Internal LLM event protocol: `text` / `tool_call_start` / `tool_call_args_delta` / `tool_call_end` / `done` / `error`. Adapters normalize to this. Lets us add Anthropic without changing the agent loop.
- Agent loop produces an `AsyncGenerator<AgentEvent>` (not a Promise). Event types: `text`, `tool_call`, `tool_result`, `message`, `done`, `error`. This is what the React layer's `useChat` will consume.
- Tool-call args are streamed as JSON string deltas, parsed once at `tool_call_end`. Handler errors become tool-result messages with `isError: true` so the model can apologize — they do NOT throw out of the loop. (Open question 5 in the original list resolved this way.)
- `defineCommand` rejects names with hyphens or spaces — most LLM providers reject those tool names.
- Hand-rolled SSE parser at `src/sse.ts` (~30 lines). Handles partial chunks across `read()` boundaries and trailing buffer at stream end.

### 2026-04-29 — Phase 0 first README draft

- `README_v1.md` written: pitch, install, quickstart, full API ref, three examples.

### [DATE] — Initial decisions locked in CLAUDE.md

- Tech stack: TypeScript + tsup + pnpm workspaces + Vitest + Zod + Zustand + Radix + Tailwind + Mintlify.
- Out of scope: React Native, Vue, hosted backend, auth, voice, CLI, multi-agent.
- We write our own streaming + tool-calling loop. Not wrapping Vercel AI SDK.
- License: MIT.
- v1 supports OpenAI + Anthropic. Gemini in v1.1.
- Build order: Core → Commands → Hooks → UI → Next helper → Docs.

_(Add new entries above this one as decisions get made.)_

---

## 4. Open Questions

Things we haven't decided. Each entry has a status: `OPEN`, `BLOCKED ON: ...`, or `RESOLVED: ...`.

- **Package name** — `RESOLVED: wisp` (2026-04-29). npm availability for `@wisp/*` scope still needs verification before publish.
- **Default LLM model in examples** — `OPEN`. Probably `gpt-4o-mini` for cost, but Anthropic for quality. Decide before writing example app.
- **Streaming protocol** — `RESOLVED: SSE` (2026-04-29). Hand-rolled parser in `packages/core/src/sse.ts`. SSE for client-facing route, normalized to internal `LLMStreamEvent` protocol for adapters.
- **Tool call result format in chat UI** — `OPEN`. Show as collapsible card? Inline? Hide entirely? Decide during Phase 4.
- **How to handle command errors** — `RESOLVED: surface to LLM as a tool result with isError=true` (2026-04-29). The LLM gets the error message + code and can apologize / retry. Errors do NOT throw out of `agent.run()`.
- **`@wisp/*` npm scope availability** — `OPEN`. Verify before first publish.
- **Real OpenAI integration test** — `OPEN`. Currently only fake-LLM tests + smoke script. Need at least one optional, opt-in test that hits the real API gated behind `OPENAI_API_KEY`.

When a question is resolved, change status to `RESOLVED: <one-line reason>` and link the decision in the Decision Log.

---

## 5. In Progress

What's currently being worked on. **Update at the start AND end of every session.**

**Current task:** Phase 1 complete (2026-04-29). `@wisp/core` builds, types check, all 10 unit tests pass, end-to-end Node smoke script proves the agent loop runs a tool-calling round-trip with a fake LLM.

**Next concrete step:** Phase 6 remainder = publish.
  (1) Run the example app against a real OpenAI/Anthropic key to sanity-check the round-trip in a browser.
  (2) Optionally `mintlify dev` locally (or push docs/ to a Mintlify-connected GitHub repo) to verify rendering.
  (3) Verify `@wisp/*` npm scope availability. If taken, fall back to a single-name package or alternative scope.
  (4) Wire up changesets (already installed in root deps), set version to 0.1.0, dry-run publish, then publish.
  (5) Measure gzipped bundle sizes (`gzip -c dist/index.js | wc -c`) and update `README_v1.md` claims accordingly.

**Original Phase 6 spec:** docs + example app + publish. Tasks: (1) Build `examples/task-manager-demo` as a Next.js App Router app actually running against a live OpenAI/Anthropic key, exercising the Killer Test from CLAUDE.md §8 end-to-end. (2) Set up Mintlify (or just markdown for v1) covering: install, quickstart, full API ref (already drafted in `README_v1.md`), three real-world examples. (3) Decide on `@wisp/*` npm scope (still OPEN), version with changesets, dry-run publish, then publish v0.1.0. (4) Update the existing `README_v1.md` claims that have drifted (bundle size says ~12KB but `@wisp/react` is 19.6KB ESM; verify gzipped before adjusting).

**Original Phase 0 spec (kept for reference):** Open `README_v1.md` and draft the dream developer-facing README. Include:

1. The 30-second pitch
2. Installation
3. Five-minute quickstart (the killer test from CLAUDE.md §8)
4. Full API reference for `defineCommand`, `<AgentProvider>`, `<AgentBubble>`, `<AgentChat>`, `useChat`, `useAgent`, `useCommand`, `createAgentRoute`
5. Three real-world examples (CRUD app, support bot, dashboard)

Show README to 3+ developer friends. Iterate until they say "I want this." Only then start Phase 1.

---

## 6. Known Issues / Tech Debt

Things that are wrong but not urgent. Each entry has: severity (low/med/high), description, where it lives.

- **(low) Smoke script CWD assumption** — `packages/core/scripts/smoke.mjs` imports from `../dist/index.js`, so it must be run from `packages/core/`. Fine for now; if we add more scripts, consider an absolute resolution helper.
- **(low) `noUncheckedIndexedAccess` strictness** — required `events.at(-1)!` and similar non-null asserts in tests. Acceptable in test code; if it leaks into runtime code we should refactor instead of asserting.
- ~~**(med) README claims `~12kb gzipped` for `@wisp/react` — actual ungzipped is 18.3KB.**~~ _Resolved 2026-05-02: measured 8.2KB gzipped after the UI redesign. README claim is now accurate (slightly conservative). Note: UI subpath export (`@wisp/react/ui`) is still a nice-to-have for headless users — leaving as future polish._
- **(low) UI tests cover only the bubble path.** No tests for `<AgentChat>` used standalone (custom Header / custom Messages render). Add when Phase 6 example app exposes a non-bubble usage.
- **(low) Tool-call assistant messages render as `null` in `DefaultMessage`.** Intentional (the tool-result row tells the story), but devs writing custom `renderMessage` need to know. Document.
- ~~**(low) `commandToTool` returns OpenAPI 3 JSON Schema, but Anthropic uses a slightly different schema flavor.** Re-check when adding the Anthropic adapter — may need a per-provider conversion or per-provider `target`.~~ _Resolved 2026-04-29: providers expose `schemaFlavor`, agent threads it through `toolDefinitions(target)`._

When you (Claude) hit something janky, add it here. Future sessions will thank you.

---

## 7. Recent Wins

Last 5 things shipped or solved. Helps onboarding and morale. Newest first.

- **2026-05-02** — UI redesign shipped. Premium violet/blue gradient bubble with status pulse, frosted-glass panel with spring entrance, refined messages with stagger fade-in, send-to-stop morph button, optional welcome suggestions. 14/14 tests green; gzipped bundle 8.2KB (under the README claim).
- **2026-04-29** — Mintlify docs site written: 23 MDX pages (intro + quickstart + 5 concepts + 13 API refs + 3 recipes + 1 snippet). Nav cross-checked against disk; all consistent.
- **2026-04-29** — `examples/task-manager-demo` shipped. Real Next.js 15 App Router app, 4 commands, builds cleanly. Killer Test proven structurally end-to-end.
- **2026-04-29** — Variance fix to public `Command` type — heterogeneous commands now compose into `Command[]` without `as` casts. All tests + example green.
- **2026-04-29** — Phase 5 done. Storage adapters + Pages Router. 41/41 tests green. Bundles: core 20.4KB, react 19.6KB, next 2.1KB index + 2.3KB legacy ESM. Only docs + example app + publish remain.
- **2026-04-29** — Phase 4 done. Default UI kit shipped. Killer Test (CLAUDE.md §8) is now structurally possible end-to-end. 28/28 tests green. Bundles: core 19KB, react 18.3KB, next 2.1KB ESM.
- **2026-04-29** — Phase 3 done. `@wisp/react` + `@wisp/next` shipped with end-to-end SSE wire format. 25/25 tests green across 3 packages. Bundles: core 19KB, react 7.4KB, next 2.1KB ESM.
- **2026-04-29** — Anthropic adapter shipped. Agent loop unchanged — design validated. 14/14 tests green. Bundle 18.3KB ESM / 18.7KB CJS.
- **2026-04-29** — Phase 1 done. Agent loop runs end-to-end with tool-calling against a fake LLM. 10/10 unit tests green. Build is 12.7KB ESM / 13.0KB CJS for `@wisp/core`.
- **2026-04-29** — Hand-rolled SSE parser in ~30 lines. No dependency on `eventsource` or similar.
- **2026-04-29** — Internal `LLMStreamEvent` protocol designed so adding Anthropic later won't touch the agent loop.
- **2026-04-29** — Public API surface drafted in `README_v1.md` before any code (Phase 0 discipline held).

---

## 8. Session Log

Brief notes per session — what was worked on, what was decided, what's blocked. Newest first.

### 2026-04-29 (PM) — Phase 1 shipped

- Scaffolded monorepo: pnpm workspaces, tsup for bundling, Vitest for tests, shared `tsconfig.base.json` with strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- Built `@wisp/core` with: `defineCommand`, `CommandRegistry`, `Agent` (async-generator loop), `openai` provider (hand-rolled SSE), typed errors (`WispError` + 4 subclasses).
- 10 unit tests passing (4 agent, 6 command). Coverage: happy path, tool-call round-trip, validation failure, max-steps loop guard.
- Phase 1 done-criterion (CLAUDE.md §7 informally): smoke script `packages/core/scripts/smoke.mjs` runs the loop end-to-end with a fake LLM and prints the expected output.
- Decisions made + open questions resolved logged in §3 / §4.
- Goal next session: Phase 2 polish (real OpenAI integration test) → Phase 3 (`@wisp/react` hooks).

### 2026-04-29 — Phase 0 kickoff: first README draft

- Drafted `README_v1.md`: pitch, install, 5-min quickstart, full API ref for `defineCommand` / `<AgentProvider>` / `<AgentBubble>` / `<AgentChat>` / `useChat` / `useAgent` / `useCommand` / `createAgentRoute`, plus 3 examples (CRUD, support bot, dashboard).
- Working package name: `agentkit` / `@agentkit/{core,react,next}` (still OPEN — npm availability not verified).
- API shape choices to validate: `defineCommand` returns a `Command`; `params` uses Zod with `.describe()` for LLM hints; `slash` short-circuits the LLM; `context` is a function on the route + `setContext` on the client; `<AgentChat>` uses Radix-style composable sub-components.
- Goal for next session: review the README, get external feedback, decide on the package name, then start Phase 1.

### [DATE] — Project kickoff

- Created `CLAUDE.md` and `STATUS.md`.
- Locked tech stack and v1 scope.
- Goal for next session: write `README_v1.md` (Phase 0).

---

## 9. Session Checklist (Before Signing Off)

Every session, before ending, Claude should:

- [ ] Update **section 1 (Current Phase)** if it changed.
- [ ] Update **section 2 (Repo State)** if files were added/removed/restructured.
- [ ] Append a new entry to **section 3 (Decision Log)** for any new decisions.
- [ ] Update **section 4 (Open Questions)** — add new ones, resolve old ones.
- [ ] Update **section 5 (In Progress)** with current task and concrete next step.
- [ ] Add to **section 6 (Known Issues)** if anything janky was introduced.
- [ ] Add to **section 7 (Recent Wins)** if anything meaningful shipped.
- [ ] Add a new entry to **section 8 (Session Log)** summarizing the session.
- [ ] Append to `LEARNINGS.md` if anything surprising happened.

If any of these is skipped, the project loses memory. **This checklist is the most important habit in the project.**
