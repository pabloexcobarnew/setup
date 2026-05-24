import { z } from "zod";

export type TaskStatus = "pending" | "active" | "done" | "failed";

export interface VerificationResult {
  command: string;
  passed: boolean;
  output: string;
}

export interface TaskResult {
  files_changed: string[];
  verification: VerificationResult[];
  conflicts: string[];
}

export interface Task {
  id: string;
  title: string;
  spec: string;
  created_at: string;
  status: TaskStatus;
  claimed_at: string | null;
  completed_at: string | null;
  result: TaskResult | null;
  failure_reason: string | null;
}

// Raw zod shapes for registerTool inputSchema (must NOT be wrapped in z.object)
export const submitTaskShape = {
  title: z.string().min(1).describe("One-line goal in imperative form"),
  spec: z.string().min(1).describe("Full budget-spec template content"),
};

export const taskIdShape = {
  task_id: z.string().uuid(),
};

export const completeShape = {
  task_id: z.string().uuid(),
  result: z.object({
    files_changed: z.array(z.string()),
    verification: z.array(
      z.object({
        command: z.string(),
        passed: z.boolean(),
        output: z.string(),
      })
    ),
    conflicts: z.array(z.string()),
  }),
};

export const failShape = {
  task_id: z.string().uuid(),
  failure_reason: z.string().min(1),
};

export const watchShape = {
  task_id: z.string().uuid(),
  timeout_ms: z.number().int().positive().optional().describe("Default: 300000 (5 min)"),
};

export const listShape = {} as Record<string, never>;
