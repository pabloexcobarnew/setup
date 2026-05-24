import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ensureDirs } from "./paths.js";
import {
  claimTask,
  completeTask,
  failTask,
  getResult,
  listQueue,
  submitTask,
  watchTask,
} from "./tools.js";
import {
  completeShape,
  failShape,
  listShape,
  submitTaskShape,
  taskIdShape,
  watchShape,
} from "./types.js";

function wrap(obj: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }],
  };
}

const server = new McpServer({
  name: "budget-bridge",
  version: "0.1.0",
});

server.registerTool(
  "submit_task",
  {
    description:
      "Pro session: add a task to the budget queue. Returns task_id to track progress.",
    inputSchema: submitTaskShape,
  },
  async (a) => wrap(await submitTask(a))
);

server.registerTool(
  "list_queue",
  {
    description: "List all tasks in the queue with their current status.",
    inputSchema: listShape,
  },
  async () => wrap(await listQueue())
);

server.registerTool(
  "claim_task",
  {
    description:
      "Budget session: claim the oldest pending task. Returns full task including spec.",
    inputSchema: listShape,
  },
  async () => wrap(await claimTask())
);

server.registerTool(
  "complete_task",
  {
    description:
      "Budget session: mark active task as done and submit results.",
    inputSchema: completeShape,
  },
  async (a) => wrap(await completeTask(a))
);

server.registerTool(
  "fail_task",
  {
    description:
      "Budget session: mark active task as failed with a reason.",
    inputSchema: failShape,
  },
  async (a) => wrap(await failTask(a))
);

server.registerTool(
  "get_result",
  {
    description:
      "Pro session: get the current state of a task (including result if done).",
    inputSchema: taskIdShape,
  },
  async (a) => wrap(await getResult(a))
);

server.registerTool(
  "watch_task",
  {
    description:
      "Pro session: block until a task reaches done/failed or timeout (default 5 min). Polls every 2 seconds.",
    inputSchema: watchShape,
  },
  async (a) => wrap(await watchTask(a))
);

async function main() {
  await ensureDirs();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("budget-bridge MCP server started\n");
}

main().catch((e) => {
  process.stderr.write(`Fatal: ${String(e)}\n`);
  process.exit(1);
});
