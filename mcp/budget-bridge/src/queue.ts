import { readdir, readFile, writeFile, rename } from "fs/promises";
import { join } from "path";
import { v4 as uuidv4 } from "uuid";
import { dirFor, queueRoot } from "./paths.js";
import type { Task, TaskStatus } from "./types.js";

export async function writeTask(task: Task): Promise<void> {
  const dir = dirFor(task.status);
  const target = join(dir, `${task.id}.json`);
  const tmp = `${target}.tmp`;
  await writeFile(tmp, JSON.stringify(task, null, 2), "utf8");
  await rename(tmp, target);
}

export async function readTask(dir: string, id: string): Promise<Task | null> {
  try {
    const raw = await readFile(join(dir, `${id}.json`), "utf8");
    return JSON.parse(raw) as Task;
  } catch {
    return null;
  }
}

export async function listAll(): Promise<Task[]> {
  const statuses: TaskStatus[] = ["pending", "active", "done", "failed"];
  const tasks: Task[] = [];

  for (const status of statuses) {
    const dir = dirFor(status);
    try {
      const files = await readdir(dir);
      for (const file of files) {
        if (!file.endsWith(".json")) continue;
        const id = file.replace(".json", "");
        const task = await readTask(dir, id);
        if (task) tasks.push(task);
      }
    } catch {
      // dir doesn't exist yet — skip
    }
  }

  return tasks.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function claimOldest(): Promise<Task | null> {
  const dir = dirFor("pending");
  let files: string[];

  try {
    files = await readdir(dir);
  } catch {
    return null;
  }

  const jsonFiles = files
    .filter((f) => f.endsWith(".json") && !f.endsWith(".tmp"))
    .sort();

  for (const file of jsonFiles) {
    const id = file.replace(".json", "");
    const task = await readTask(dir, id);
    if (!task) continue;

    const from = join(dirFor("pending"), `${id}.json`);
    const to = join(dirFor("active"), `${id}.json`);

    try {
      await rename(from, to);
      // rename succeeded — we own this task
      const claimed: Task = {
        ...task,
        status: "active",
        claimed_at: new Date().toISOString(),
      };
      await writeTask(claimed);
      return claimed;
    } catch {
      // another claimer won this file — try next
      continue;
    }
  }

  return null;
}

export async function moveTo(
  id: string,
  from: TaskStatus,
  to: TaskStatus,
  patch: Partial<Task>
): Promise<Task> {
  const fromDir = dirFor(from);
  const task = await readTask(fromDir, id);
  if (!task) throw new Error(`Task ${id} not found in ${from}`);

  const updated: Task = { ...task, ...patch, status: to };
  const fromPath = join(fromDir, `${id}.json`);
  const toPath = join(dirFor(to), `${id}.json`);
  const tmp = `${toPath}.tmp`;

  await writeFile(tmp, JSON.stringify(updated, null, 2), "utf8");
  await rename(tmp, toPath);
  // best-effort remove from source (rename already succeeded for the new file)
  try {
    const { unlink } = await import("fs/promises");
    await unlink(fromPath);
  } catch {
    // already gone — no problem
  }

  return updated;
}

export async function findById(
  id: string
): Promise<{ task: Task; status: TaskStatus } | null> {
  const statuses: TaskStatus[] = ["pending", "active", "done", "failed"];
  for (const status of statuses) {
    const task = await readTask(dirFor(status), id);
    if (task) return { task, status };
  }
  return null;
}

export function newTaskId(): string {
  return uuidv4();
}
