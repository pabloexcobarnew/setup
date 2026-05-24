import {
  claimOldest,
  findById,
  listAll,
  moveTo,
  newTaskId,
  writeTask,
} from "./queue.js";
import type { Task, TaskResult } from "./types.js";

export async function submitTask(a: {
  title: string;
  spec: string;
}): Promise<{ task_id: string }> {
  const task: Task = {
    id: newTaskId(),
    title: a.title,
    spec: a.spec,
    created_at: new Date().toISOString(),
    status: "pending",
    claimed_at: null,
    completed_at: null,
    result: null,
    failure_reason: null,
  };
  await writeTask(task);
  return { task_id: task.id };
}

export async function listQueue(): Promise<{
  tasks: Pick<Task, "id" | "title" | "status" | "created_at">[];
}> {
  const all = await listAll();
  return {
    tasks: all.map(({ id, title, status, created_at }) => ({
      id,
      title,
      status,
      created_at,
    })),
  };
}

export async function claimTask(): Promise<Task | { message: string }> {
  const task = await claimOldest();
  if (!task) return { message: "No pending tasks in queue." };
  return task;
}

export async function completeTask(a: {
  task_id: string;
  result: TaskResult;
}): Promise<{ ok: true } | { error: string }> {
  const found = await findById(a.task_id);
  if (!found) return { error: `Task ${a.task_id} not found.` };
  if (found.status !== "active")
    return { error: `Task is ${found.status}, expected active.` };

  await moveTo(a.task_id, "active", "done", {
    result: a.result,
    completed_at: new Date().toISOString(),
  });
  return { ok: true };
}

export async function failTask(a: {
  task_id: string;
  failure_reason: string;
}): Promise<{ ok: true } | { error: string }> {
  const found = await findById(a.task_id);
  if (!found) return { error: `Task ${a.task_id} not found.` };
  if (found.status !== "active")
    return { error: `Task is ${found.status}, expected active.` };

  await moveTo(a.task_id, "active", "failed", {
    failure_reason: a.failure_reason,
    completed_at: new Date().toISOString(),
  });
  return { ok: true };
}

export async function getResult(a: {
  task_id: string;
}): Promise<Task | { error: string }> {
  const found = await findById(a.task_id);
  if (!found) return { error: `Task ${a.task_id} not found.` };
  return found.task;
}

export async function watchTask(a: {
  task_id: string;
  timeout_ms?: number;
}): Promise<Task | { timeout: true }> {
  const deadline = Date.now() + (a.timeout_ms ?? 300_000);
  const POLL_INTERVAL = 2_000;

  while (Date.now() < deadline) {
    const found = await findById(a.task_id);
    if (found && (found.status === "done" || found.status === "failed")) {
      return found.task;
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
  }

  return { timeout: true };
}
