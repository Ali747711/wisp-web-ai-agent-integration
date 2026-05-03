# CLAUDE.md — Project Constitution

> This file is the source of truth for what we are building, why, and how. Read it fully before doing anything. Update it when decisions change. **Never delete sections — strike through outdated content and explain why.**

---

## 1. The Project in One Sentence

We are building **a production-quality AI agent SDK for React and Next.js** — a developer tool that lets engineers drop an AI agent into any web app, register their app's capabilities as commands, and let users interact with the app via natural language or slash commands.

Think: **"Clerk, but for AI agents."** One install, one provider wrap, one component drop — and the developer's app has a working AI agent that knows the app's APIs.

---

## 2. Why This Project Exists

The author (Azamat) is building this primarily **to gain deep knowledge of SDK architecture, API design, and developer tooling** — skills that separate strong app developers from platform engineers.

Secondary goals, in order:

1. **Use it in my own projects** (the bar: "would I pick this over CopilotKit for my next app?").
2. **Ship a real v1.0 to npm** with proper docs, types, and example apps.
3. **Learn by doing** — keep `LEARNINGS.md` updated with everything surprising.
4. Adoption by other developers is a _bonus_, not a goal. Do not compromise quality to chase stars.

**Implication for Claude:** When trade-offs appear, optimize for **learning depth and code quality**, not for shipping speed. We are building this to _understand_ every layer, not to be first to market.

---

## 3. Non-Goals (What We Are NOT Building)

These are explicit out-of-scope items. **Do not suggest, scaffold, or implement these unless the user explicitly asks.**

- ❌ React Native, Vue, Svelte, or Angular support. **React + Next.js only.**
- ❌ Hosted backend / SaaS / cloud product. SDK only.
- ❌ Auth — devs use Clerk/NextAuth/etc.
- ❌ A database. Memory is in-browser; persistent storage is BYO via an interface.
- ❌ Voice (STT/TTS). Maybe later.
- ❌ Wrapping Vercel AI SDK. **We are writing our own streaming, provider adapters, and tool-calling loop on purpose** — the whole point is to learn how this works.
- ❌ A no-code builder, visual editor, or CLI scaffolding tool.
- ❌ Multi-agent orchestration, fine-tuning support, or marketplace features.

If the user asks for one of these, push back politely and confirm before proceeding.

---

## 4. Architecture Overview

The SDK is a **monorepo** with three packages:

```
packages/
├── core/           # framework-agnostic TypeScript core
├── react/          # React hooks + UI components
└── next/           # Next.js Route Handler helpers
```

### `@yourpkg/core` (framework-agnostic)

- **Agent orchestrator** — routes user messages, runs tool calls, manages state.
- **Commands** — registration, Zod validation, JSON Schema generation, execution.
- **LLM adapters** — provider-specific wrappers (OpenAI, Anthropic). One unified streaming + tool-calling interface.
- **Memory** — session memory, app context API, pluggable storage interface (default: in-memory + localStorage).
- **No React imports here. Pure TS.**

### `@yourpkg/react` (UI + hooks)

- **`<AgentProvider>`** — top-level config (API key, commands, LLM, theme).
- **Hooks** — `useAgent`, `useChat`, `useCommand`, `useContext`.
- **Components** — `<AgentBubble>` (floating bottom-right), `<AgentChat>` (composable chat panel), headless primitives.
- Default styling via Tailwind internally, themeable via **CSS variables** so devs don't need Tailwind.

### `@yourpkg/next` (Next.js helpers)

- **`createAgentRoute()`** — returns a Next.js Route Handler for `/api/agent`. Keeps API keys server-side. Supports App Router and Pages Router.

### Data flow

```
User types message
  → useChat() in React component
  → POSTs to /api/agent (created by createAgentRoute)
  → core/agent.ts orchestrator
  → LLM adapter streams response
  → if tool call: validate args (Zod) → run handler → feed result back to LLM
  → stream tokens back to client via SSE
  → useChat() updates UI
```

---

## 5. Tech Stack (Locked Decisions)

These are decided. Do not propose alternatives without a clear reason.

| Layer             | Choice                                             | Why                                      |
| ----------------- | -------------------------------------------------- | ---------------------------------------- |
| Language          | **TypeScript, strict mode**                        | Type inference IS the product            |
| Monorepo          | **pnpm workspaces**                                | De facto standard, fast                  |
| Bundler           | **tsup**                                           | Simple, ESM + CJS dual output            |
| Versioning        | **changesets**                                     | Industry standard for monorepos          |
| Tests             | **Vitest**                                         | Fast, ESM-native                         |
| Schema validation | **Zod**                                            | + `zod-to-json-schema` for tool calling  |
| LLM clients       | **Native `fetch`, hand-rolled SSE parsers**        | We are writing this ourselves on purpose |
| React state       | **Zustand**                                        | Tiny, no Provider hell                   |
| UI primitives     | **Radix UI**                                       | Accessible, headless                     |
| Animations        | **Framer Motion** (optional peer dep)              | For chat bubble + message slide-in       |
| Icons             | **Lucide React**                                   | Tree-shakeable                           |
| Styling           | **Tailwind internally + CSS variables externally** | Devs don't need Tailwind to use it       |
| Docs              | **Mintlify**                                       | Polished out of the box                  |
| Example app       | **Next.js App Router**                             | Match target audience                    |
| License           | **MIT**                                            | Permissive, OSS-from-day-one             |

---

## 6. Working Agreements (How Claude Should Behave)

### File and code rules

- **Always read `STATUS.md` first** before starting any task. It contains current phase, recent decisions, and known issues.
- **Update `STATUS.md` at the end of every meaningful work session.** This is non-negotiable.
- **Never delete files without confirmation.** If a file looks redundant, ask before removing.
- **Never modify `CLAUDE.md` (this file) without explicit user approval.** Propose changes; don't apply them.
- **Append to `LEARNINGS.md`** whenever you (or the user) hit a non-obvious gotcha. Format: `## [Date] — [Topic]` + 2-3 sentences.

### Code style

- **TypeScript strict.** No `any` unless commented with `// FIXME: any —` and a reason.
- **Prefer composition over inheritance.** No class hierarchies > 1 level.
- **Public APIs must be typed end-to-end.** If a developer using the SDK can't see the type of a command's params from `defineCommand`, fix it.
- **Errors must explain themselves.** Every thrown error includes what happened, what the user/dev probably did, and how to fix it.
- **No clever code in public surface.** Internal modules can be terse. Public APIs read like English.
- **Comments explain _why_, not _what_.** The code shows what.

### When in doubt

- **Ask before scaffolding more than ~3 files at once.** Big bursts of structure tend to drift from intent.
- **Show the public API first, implementation second.** README-driven development. If the user signs off on the API shape, then implement.
- **If a task feels under-specified, stop and ask.** Don't guess and produce 500 lines we'll throw away.
- **Never wrap Vercel AI SDK or another agent SDK.** This is a learning project. We write the streaming and tool-calling loop ourselves. (Reading their source for reference is fine.)

### What "done" means

A feature is done when:

1. It has tests (Vitest, real coverage of the happy path + 2 failure modes).
2. It has a doc entry in the Mintlify site (or a `// @docs` JSDoc block we'll auto-extract later).
3. It works in the example app (`examples/task-manager-demo`).
4. Bundle size delta is checked and noted in the PR.
5. `STATUS.md` is updated.

---

## 7. The v1 Scope (What Ships in v1.0)

### Pillar 1 — Commands ✓ in v1

- `defineCommand({ name, description, params: ZodSchema, handler, slash? })`
- Zod-based param validation
- Auto-generated JSON Schema for LLM tool calls
- Slash command support (`/invoice`, `/createTask`)
- Server-side execution only (no client-side handlers in v1)

### Pillar 2 — UI Kit ✓ in v1

- `<AgentBubble />` — zero-config floating bottom-right
- `<AgentChat>` composable primitives — `Header`, `Messages`, `Input`
- Token-by-token streaming
- Light + dark mode via CSS variables
- Keyboard-accessible, screen-reader-friendly (Radix under the hood)

### Pillar 3 — Memory ✓ in v1

- In-browser session memory (the conversation thread)
- App context API: `agent.setContext({ userId, currentPage, ... })`
- `StorageAdapter` interface defined; default = `localStorage`
- **Not in v1:** vector memory, RAG, server-side persistence

### Pillar 4 — LLM Adapters ✓ in v1

- **OpenAI** (gpt-4o, gpt-4o-mini)
- **Anthropic** (claude-sonnet-4 family)
- Streaming + tool-calling normalized to one interface
- **Not in v1:** Gemini, local models, custom providers (interface defined, adapters in v1.1)

### Plus

- `createAgentRoute()` for Next.js (App Router + Pages Router)
- Full TypeScript types with inference end-to-end
- Mintlify docs site
- One end-to-end example: `examples/task-manager-demo`
- npm publish under MIT

### Build order (rough)

1. **Week 1:** Core + OpenAI adapter, agent loop runs in a Node script
2. **Week 2:** Commands API + tool-calling loop
3. **Week 3:** React hooks (`useAgent`, `useChat`, `useCommand`)
4. **Week 4:** Default UI kit (bubble + chat panel)
5. **Week 5:** Next.js helper + memory + Anthropic adapter + polish
6. **Week 6:** Docs + example app + publish v0.1.0

This is a target, not a deadline. Quality > speed.

---

## 8. The Killer Test (When Are We Good?)

A v1 release is "good" when a React/Next dev can do this in **under 5 minutes from `npm install`** and have a working agent:

```tsx
// app/api/agent/route.ts
import { createAgentRoute } from "@yourpkg/next";
import { commands } from "@/lib/agent-commands";

export const { POST } = createAgentRoute({
  llm: {
    provider: "openai",
    apiKey: process.env.OPENAI_API_KEY!,
    model: "gpt-4o-mini",
  },
  commands,
});
```

```tsx
// lib/agent-commands.ts
import { defineCommand } from "@yourpkg/core";
import { z } from "zod";

export const commands = [
  defineCommand({
    name: "createTask",
    description: "Create a new task",
    params: z.object({ title: z.string(), dueDate: z.string().optional() }),
    handler: async ({ title, dueDate }) => {
      // dev's own logic
      return await db.task.create({ data: { title, dueDate } });
    },
  }),
];
```

```tsx
// app/layout.tsx
import { AgentProvider, AgentBubble } from "@yourpkg/react";

export default function Layout({ children }) {
  return (
    <AgentProvider endpoint="/api/agent">
      {children}
      <AgentBubble />
    </AgentProvider>
  );
}
```

That's it. **If this doesn't work in 5 minutes for a real developer, v1 is not done.**

---

## 9. References Worth Studying (Not Copying)

These are the projects to read source for when stuck. Don't `npm install` them.

- **Vercel AI SDK** (`vercel/ai`) — streaming and provider adapter patterns
- **CopilotKit** — competing product, study their public API
- **assistant-ui** — UI patterns and theming
- **tRPC** — TypeScript inference patterns; their type magic is gold
- **Zustand** — small, focused state library design
- **Radix UI** — composable headless components

When you (Claude) are unsure how to design a public API, default to "what would tRPC do?" — they have the best DX in the React ecosystem.

---

## 10. Self-Improvement Loop

Every session, before signing off:

1. Did anything surprise you (a gotcha, a wrong assumption)? → append to `LEARNINGS.md`.
2. Did we make a decision that future sessions need to know? → update `STATUS.md`.
3. Is `CLAUDE.md` still accurate? If a constraint changed, propose an edit (don't apply silently).
4. Did the code drift from these principles? Note it in `STATUS.md` under "Known debt."

This loop is what makes Claude useful across sessions. **Skipping it makes the project lose memory.**
