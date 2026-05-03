"use client";

import { useEffect, useState } from "react";
import { useChat } from "@wisp/react";
import type { Task } from "@/lib/tasks";

export function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const { messages } = useChat();

  // Refetch whenever the agent finishes a turn (cheap heuristic: messages length grew).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/tasks", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { items: Task[] }) => {
        if (!cancelled) setTasks(data.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [messages.length]);

  if (tasks.length === 0) {
    return <div className="empty">No tasks yet — click the bubble bottom-right and ask the agent to add one.</div>;
  }

  return (
    <div className="tasks">
      {tasks.map((t) => (
        <div key={t.id} className="task" data-done={t.status === "done"}>
          <div className="task__title">{t.title}</div>
          {t.dueDate && <div className="task__meta">Due {t.dueDate}</div>}
          <div className="task__badge">{t.status}</div>
        </div>
      ))}
    </div>
  );
}
