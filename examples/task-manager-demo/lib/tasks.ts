// In-memory task store. Resets on server restart — fine for a demo.
// In a real app, swap for Prisma/Drizzle/etc inside the command handlers.

export interface Task {
  id: string;
  title: string;
  status: "open" | "done";
  dueDate?: string;
  createdAt: string;
}

const tasks = new Map<string, Task>();

// Seed with one task so the empty state isn't depressing.
if (tasks.size === 0) {
  const id = `seed-${Date.now()}`;
  tasks.set(id, {
    id,
    title: "Try saying \"create a task to ship the demo\"",
    status: "open",
    createdAt: new Date().toISOString(),
  });
}

export function listTasks(filter?: "open" | "done"): Task[] {
  const all = [...tasks.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return filter ? all.filter((t) => t.status === filter) : all;
}

export function createTask(input: { title: string; dueDate?: string }): Task {
  const id = `t_${Math.random().toString(36).slice(2, 10)}`;
  const task: Task = {
    id,
    title: input.title,
    status: "open",
    createdAt: new Date().toISOString(),
    ...(input.dueDate && { dueDate: input.dueDate }),
  };
  tasks.set(id, task);
  return task;
}

export function completeTask(id: string): Task | null {
  const task = tasks.get(id);
  if (!task) return null;
  task.status = "done";
  return task;
}

export function deleteTask(id: string): boolean {
  return tasks.delete(id);
}

export function findTaskByTitle(title: string): Task | null {
  const lower = title.toLowerCase();
  for (const task of tasks.values()) {
    if (task.title.toLowerCase().includes(lower)) return task;
  }
  return null;
}
