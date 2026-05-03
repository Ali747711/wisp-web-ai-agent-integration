import { defineCommand } from "@wisp/core";
import { z } from "zod";
import { completeTask, createTask, deleteTask, findTaskByTitle, listTasks } from "./tasks";

export const commands = [
  defineCommand({
    name: "createTask",
    description:
      "Create a new task on the current user's task list. Use this whenever the user wants to add, schedule, or remember to do something.",
    params: z.object({
      title: z.string().min(1).describe("The short title of the task — what the user wants to do."),
      dueDate: z
        .string()
        .optional()
        .describe(
          "Optional due date in ISO 8601 format (e.g. 2026-04-30). If the user says 'tomorrow', resolve to a real date.",
        ),
    }),
    handler: async ({ title, dueDate }) => {
      const task = createTask({ title, ...(dueDate && { dueDate }) });
      return { id: task.id, title: task.title, status: task.status, dueDate: task.dueDate };
    },
  }),

  defineCommand({
    name: "listTasks",
    description: "List the user's tasks. Use this when the user asks what they need to do.",
    params: z.object({
      status: z
        .enum(["open", "done", "all"])
        .default("all")
        .describe("Filter by status. Default 'all' returns everything."),
    }),
    slash: "/tasks",
    handler: async ({ status }) => {
      const items = listTasks(status === "all" ? undefined : status);
      return { count: items.length, items };
    },
  }),

  defineCommand({
    name: "completeTask",
    description:
      "Mark a task as done. The user may refer to it by exact id (preferred) or by a fragment of its title.",
    params: z.object({
      id: z.string().optional().describe("The exact task id, e.g. 't_abc123'."),
      titleMatch: z.string().optional().describe("A substring of the task title to match."),
    }),
    handler: async ({ id, titleMatch }) => {
      const target = id
        ? completeTask(id)
        : titleMatch
          ? completeTask(findTaskByTitle(titleMatch)?.id ?? "")
          : null;
      if (!target) return { ok: false, error: "Task not found." };
      return { ok: true, task: target };
    },
  }),

  defineCommand({
    name: "deleteTask",
    description: "Delete a task entirely. The user may refer to it by id or by title fragment.",
    params: z.object({
      id: z.string().optional(),
      titleMatch: z.string().optional(),
    }),
    handler: async ({ id, titleMatch }) => {
      const targetId = id ?? findTaskByTitle(titleMatch ?? "")?.id;
      if (!targetId) return { ok: false, error: "Task not found." };
      const removed = deleteTask(targetId);
      return { ok: removed, id: targetId };
    },
  }),
];
