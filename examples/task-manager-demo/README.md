# task-manager-demo

A minimal Next.js App Router app that demonstrates the **wisp** SDK end-to-end.

The agent has four tools: `createTask`, `listTasks`, `completeTask`, `deleteTask`. The task list lives in-memory on the server and resets when you stop `next dev`.

## Run

From the repo root:

```bash
pnpm install
pnpm --filter @wisp/core build
pnpm --filter @wisp/react build
pnpm --filter @wisp/next build
```

Then in this folder:

```bash
# pick one
echo "OPENAI_API_KEY=sk-..." > .env.local
# or
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local

pnpm --filter task-manager-demo dev
```

Open `http://localhost:3000`. Click the bubble bottom-right and try:

- "Add a task to buy milk tomorrow"
- "What do I need to do?"
- "Mark the milk task as done"
- "Delete it"

## What's wired up

- `app/api/agent/route.ts` — the wisp route handler. Picks Anthropic if `ANTHROPIC_API_KEY` is set, otherwise OpenAI.
- `lib/agent-commands.ts` — four `defineCommand` calls. Zod params get auto-converted to JSON Schema for the LLM.
- `app/providers.tsx` — wraps the app in `<AgentProvider>` with `localStorage` persistence (chat survives reloads).
- `app/TaskList.tsx` — pure client component that re-fetches `/api/tasks` whenever the chat thread grows.

## Optional env vars

| Name | Default | Notes |
|---|---|---|
| `OPENAI_API_KEY` | — | Used if Anthropic key not set. |
| `ANTHROPIC_API_KEY` | — | Preferred when present. |
| `WISP_MODEL` | `gpt-4o-mini` / `claude-sonnet-4-5` | Override the model. |
