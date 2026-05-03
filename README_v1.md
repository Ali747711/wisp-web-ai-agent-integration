# wisp

> Drop-in AI agents for React and Next.js. One install, one provider wrap, one component — your app has a working agent that knows your APIs.

**Think Clerk, but for AI agents.**

```bash
npm install @wisp/react @wisp/next @wisp/core
```

---

## The 30-second pitch

Most AI chat libraries give you a chat UI. You're left to wire up tool calling, streaming, validation, and state yourself.

**wisp gives you the agent.** You define your app's capabilities as type-safe commands. The agent figures out when to call them, validates the arguments, runs them on your server, and streams the response. You drop a `<AgentBubble />` in your layout and you're done.

- ✅ Type-safe commands with Zod validation
- ✅ Streaming + tool-calling, hand-rolled (no Vercel AI SDK dependency)
- ✅ OpenAI + Anthropic out of the box
- ✅ Themeable UI via CSS variables (no Tailwind required)
- ✅ App Router + Pages Router
- ✅ Tree-shakeable, ESM + CJS, ~12kb gzipped (react package)

---

## Installation

```bash
# pnpm (recommended)
pnpm add @wisp/core @wisp/react @wisp/next zod

# npm
npm install @wisp/core @wisp/react @wisp/next zod

# yarn
yarn add @wisp/core @wisp/react @wisp/next zod
```

`zod` is a peer dependency. `framer-motion` is an optional peer for animated components.

---

## Five-minute quickstart

### 1. Define your commands

```ts
// lib/agent-commands.ts
import { defineCommand } from "@wisp/core";
import { z } from "zod";
import { db } from "@/lib/db";

export const commands = [
  defineCommand({
    name: "createTask",
    description: "Create a new task for the current user.",
    params: z.object({
      title: z.string().min(1).describe("The task title"),
      dueDate: z.string().optional().describe("ISO 8601 date string"),
    }),
    handler: async ({ title, dueDate }, ctx) => {
      const task = await db.task.create({
        data: { title, dueDate, userId: ctx.userId },
      });
      return { id: task.id, title: task.title };
    },
  }),

  defineCommand({
    name: "listTasks",
    description: "List all tasks for the current user.",
    params: z.object({
      status: z.enum(["open", "done", "all"]).default("all"),
    }),
    slash: "/tasks",
    handler: async ({ status }, ctx) => {
      return db.task.findMany({
        where: { userId: ctx.userId, ...(status !== "all" && { status }) },
      });
    },
  }),
];
```

### 2. Mount the route handler

```ts
// app/api/agent/route.ts
import { createAgentRoute } from "@wisp/next";
import { commands } from "@/lib/agent-commands";

export const { POST } = createAgentRoute({
  llm: {
    provider: "openai",
    apiKey: process.env.OPENAI_API_KEY!,
    model: "gpt-4o-mini",
  },
  commands,
  // ctx is forwarded to every command handler
  context: async (req) => ({ userId: await getUserId(req) }),
});
```

### 3. Wrap your layout and drop the bubble

```tsx
// app/layout.tsx
import { AgentProvider, AgentBubble } from "@wisp/react";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <AgentProvider endpoint="/api/agent">
          {children}
          <AgentBubble />
        </AgentProvider>
      </body>
    </html>
  );
}
```

That's it. Open your app, click the bubble, type "create a task called Buy milk due tomorrow." The agent will call `createTask` with the right arguments and confirm.

---

## Core concepts

### Commands

A command is a typed function the agent can call. The Zod schema is converted to JSON Schema and sent to the LLM as a tool definition. When the LLM decides to call it, wisp validates the arguments, runs your handler on the server, and feeds the result back into the conversation.

```ts
defineCommand({
  name: string,            // unique identifier
  description: string,     // shown to the LLM — be specific
  params: ZodSchema,       // .describe() each field for better LLM accuracy
  slash?: string,          // optional slash command e.g. "/invoice"
  handler: (args, ctx) => Promise<unknown>,
});
```

**Slash commands** bypass the LLM and call the handler directly. Useful for power users and deterministic actions.

### Context

Anything the agent needs to know about the current session — user ID, current page, selected items — goes into context.

```tsx
// in a component
const agent = useAgent();
agent.setContext({ currentPage: "/dashboard", selectedTaskId: "abc" });
```

Context is sent with every message and forwarded to command handlers as the second argument.

### Memory

The conversation thread is stored in browser session memory by default. Plug in `localStorage` or your own adapter:

```tsx
<AgentProvider endpoint="/api/agent" storage="localStorage">
  ...
</AgentProvider>
```

```ts
import type { StorageAdapter } from "@wisp/core";

const myStorage: StorageAdapter = {
  load: async (sessionId) => { /* ... */ },
  save: async (sessionId, messages) => { /* ... */ },
  clear: async (sessionId) => { /* ... */ },
};
```

---

## API reference

### `@wisp/core`

#### `defineCommand(config)`

Defines a single command. Returns a `Command` object — pass an array of these to `createAgentRoute` or `<AgentProvider commands>`.

| Field         | Type                              | Required | Description                                                  |
| ------------- | --------------------------------- | -------- | ------------------------------------------------------------ |
| `name`        | `string`                          | yes      | Unique. Snake_case or camelCase. Sent to the LLM as tool ID. |
| `description` | `string`                          | yes      | Plain English. The LLM uses this to decide when to call it.  |
| `params`      | `ZodSchema`                       | yes      | Validated server-side. Inferred into the handler's `args`.   |
| `slash`       | `string`                          | no       | e.g. `/createTask`. Triggers handler without going to LLM.   |
| `handler`     | `(args, ctx) => Promise<unknown>` | yes      | Runs on the server. Return value is fed back to the LLM.     |

#### `createAgent(config)`

Lower-level than `createAgentRoute`. Use directly in non-Next.js servers (Express, Hono, Bun).

```ts
const agent = createAgent({ llm, commands, context });
const stream = await agent.run({ messages, sessionId });
```

#### LLM providers

```ts
{ provider: "openai",    apiKey, model: "gpt-4o" | "gpt-4o-mini" | string }
{ provider: "anthropic", apiKey, model: "claude-sonnet-4-5" | string }
```

Custom providers in v1.1. Interface is exported as `LLMProvider`.

---

### `@wisp/react`

#### `<AgentProvider>`

Top-level wrapper. Place once near the root.

| Prop          | Type                  | Default       | Description                            |
| ------------- | --------------------- | ------------- | -------------------------------------- |
| `endpoint`    | `string`              | `/api/agent`  | Where to POST messages.                |
| `storage`    | `"session" \| "localStorage" \| StorageAdapter` | `"session"`   | How to persist the chat thread.        |
| `theme`       | `"light" \| "dark" \| "system"` | `"system"`    | Initial color scheme.                  |
| `commands`    | `Command[]`           | `[]`          | Optional client-side slash commands.   |
| `onError`     | `(err) => void`       | `console.error` | Surface errors to a toast etc.       |

#### `<AgentBubble>`

Floating chat bubble, bottom-right by default. Zero config.

| Prop       | Type                                              | Default          |
| ---------- | ------------------------------------------------- | ---------------- |
| `position` | `"bottom-right" \| "bottom-left" \| "top-right" \| "top-left"` | `"bottom-right"` |
| `label`    | `string`                                          | `"Ask AI"`       |
| `icon`     | `ReactNode`                                       | `<Sparkles />`   |

#### `<AgentChat>` (composable)

For when you want a chat panel inline in your UI, not floating.

```tsx
<AgentChat>
  <AgentChat.Header>Support</AgentChat.Header>
  <AgentChat.Messages />
  <AgentChat.Input placeholder="Ask anything..." />
</AgentChat>
```

All sub-parts are headless — pass `className` or `asChild` (Radix-style).

#### Hooks

```ts
const { messages, send, isStreaming, error, clear } = useChat();
const agent = useAgent();              // setContext, getContext, abort, ...
const { invoke } = useCommand("createTask"); // call a command imperatively
```

---

### `@wisp/next`

#### `createAgentRoute(config)`

Returns Route Handler exports. Works in App Router (`app/api/agent/route.ts`) and Pages Router (`pages/api/agent.ts`).

```ts
const { GET, POST } = createAgentRoute({
  llm,
  commands,
  context: async (req) => ({ /* per-request context */ }),
  cors?: boolean | CorsOptions,
  rateLimit?: { max: number; windowMs: number },
});
```

For Pages Router:

```ts
// pages/api/agent.ts
import { createAgentRouteLegacy } from "@wisp/next/legacy";
export default createAgentRouteLegacy({ llm, commands });
```

---

## Three real-world examples

### 1. CRUD app (Task manager)

The five-minute quickstart above. Full source: [`examples/task-manager-demo`](./examples/task-manager-demo).

The agent can create, list, complete, and delete tasks. Slash commands `/tasks`, `/done`, `/clear` short-circuit the LLM for power users.

### 2. Support bot with knowledge base lookup

```ts
defineCommand({
  name: "searchDocs",
  description: "Search the help center for an article.",
  params: z.object({ query: z.string() }),
  handler: async ({ query }) => {
    const hits = await searchEngine.query(query, { limit: 5 });
    return hits.map((h) => ({ title: h.title, url: h.url, snippet: h.snippet }));
  },
});
```

System prompt (configured on `<AgentProvider>` or in the route): "You are a support agent. Always search the docs before answering. Cite the article URL in your response."

### 3. Dashboard with contextual actions

```tsx
function DashboardPage() {
  const agent = useAgent();
  const selectedRows = useTableSelection();

  useEffect(() => {
    agent.setContext({
      currentPage: "dashboard",
      selectedRowIds: selectedRows.map((r) => r.id),
    });
  }, [selectedRows]);

  return <Table />;
}
```

Now the user can say "delete the selected rows" and the `deleteRows` command receives `selectedRowIds` from context, no UI plumbing required.

---

## What we're explicitly NOT doing

- **No React Native, Vue, Svelte.** React + Next only.
- **No hosted backend.** SDK only — bring your own API key.
- **No auth.** Use Clerk, NextAuth, etc.
- **No vector DB / RAG.** Plug in your own retrieval inside a command handler.
- **No Vercel AI SDK wrapping.** We write the streaming and tool-calling loop ourselves.
- **No multi-agent orchestration.** One agent per app in v1.

See [`CLAUDE.md`](./CLAUDE.md) §3 for the full non-goals list.

---

## License

MIT. Built to learn, shared because why not.
