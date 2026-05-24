import { homedir } from "os";
import { join } from "path";
import { mkdir } from "fs/promises";
import type { TaskStatus } from "./types.js";

export function queueRoot(): string {
  return process.env.BUDGET_QUEUE_DIR ?? join(homedir(), ".claude", "budget-queue");
}

export function dirFor(status: TaskStatus): string {
  return join(queueRoot(), status);
}

export async function ensureDirs(): Promise<void> {
  const statuses: TaskStatus[] = ["pending", "active", "done", "failed"];
  await Promise.all(
    statuses.map((s) => mkdir(dirFor(s), { recursive: true }))
  );
}
