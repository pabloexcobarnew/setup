# Plan: MCP budget-bridge

**Goal:** Replace manual copy-paste between Pro and Budget Claude sessions with a structured task queue exposed as an MCP server.

**Location:** `mcp/budget-bridge/` inside the portable setup repo (`/var/www/setup`)

---

## Critical notes (from advisor)

- MCP config lives in `~/.claude.json` (key `mcpServers`), NOT `settings.json`
- `inputSchema` in `registerTool` must be a **raw zod shape** `{ id: z.string() }`, NOT `z.object({...})`
- **Never `console.log`** in a stdio MCP server — stdout is the JSON-RPC channel. Use `process.stderr` only
- `type: module` is required in package.json (SDK uses NodeNext `.js` imports)
- Concurrent claim race is handled with `fs.rename` atomicity (no lockfile lib needed)
- `jq` is required by setup.sh for JSON merge — add prerequisite check

---

## File structure

```
mcp/budget-bridge/
  package.json      ← deps, "type":"module", build script
  tsconfig.json     ← NodeNext resolution, outDir dist/, strict
  .gitignore        ← node_modules/, dist/
  src/
    types.ts        ← Task interface + zod shapes for tool inputs
    paths.ts        ← queue dir resolution (env override + os.homedir())
    queue.ts        ← filesystem queue ops (atomic rename, temp-write)
    tools.ts        ← 7 tool handlers (pure, delegate to queue.ts)
    index.ts        ← McpServer wiring + stdio transport + registerTool calls
  dist/             ← built output (gitignored, rebuilt by setup.sh)
```

Queue directory (created at runtime): `~/.claude/budget-queue/{pending,active,done,failed}/`

---

## Public interfaces

### types.ts
```ts
type TaskStatus = "pending" | "active" | "done" | "failed"
interface VerificationResult { command: string; passed: boolean; output: string }
interface TaskResult { files_changed: string[]; verification: VerificationResult[]; conflicts: string[] }
interface Task {
  id: string; title: string; spec: string; created_at: string;
  status: TaskStatus; claimed_at: string | null; completed_at: string | null;
  result: TaskResult | null; failure_reason: string | null;
}
// Raw zod shapes for registerTool:
submitTaskShape, taskIdShape, completeShape, failShape, watchShape, listShape
```

### paths.ts
```ts
queueRoot(): string          // env BUDGET_QUEUE_DIR ?? ~/.claude/budget-queue
dirFor(status: TaskStatus): string
ensureDirs(): Promise<void>  // mkdir -p pending/active/done/failed
```

### queue.ts
```ts
writeTask(t: Task): Promise<void>                                         // atomic: write tmp + rename
readTask(dir: string, id: string): Promise<Task | null>
listAll(): Promise<Task[]>                                                // scan all 4 dirs, sort by created_at
claimOldest(): Promise<Task | null>                                       // oldest pending → active, atomic rename
moveTo(id: string, from: TaskStatus, to: TaskStatus, patch: Partial<Task>): Promise<Task>
findById(id: string): Promise<{ task: Task; status: TaskStatus } | null>
```

### tools.ts
```ts
submitTask(a: {title:string; spec:string}): Promise<{task_id:string}>
listQueue(): Promise<{tasks: Pick<Task,"id"|"title"|"status"|"created_at">[]}>
claimTask(): Promise<Task | {message:string}>
completeTask(a: {task_id:string; result:TaskResult}): Promise<{ok:true} | {error:string}>
failTask(a: {task_id:string; failure_reason:string}): Promise<{ok:true} | {error:string}>
getResult(a: {task_id:string}): Promise<Task | {error:string}>
watchTask(a: {task_id:string; timeout_ms?:number}): Promise<Task | {timeout:true}>  // polls every 2s, default 300000ms
```

### index.ts
```ts
// McpServer + StdioServerTransport + 7 registerTool calls
// wrap = (obj) => ({ content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] })
// main(): ensureDirs() → server.connect(transport)
// All logs → process.stderr (never stdout)
```

---

## Task list

- [ ] **T1** — Scaffold: `package.json`, `tsconfig.json`, `.gitignore` | Verify: `npm install && npm run typecheck` exits 0
- [ ] **T2** — `src/types.ts`: all interfaces + zod shapes | Verify: `npx tsc --noEmit` 0 errors
- [ ] **T3** — `src/paths.ts`: 3 functions, env override | Verify: typecheck + node import returns path with `budget-queue`
- [ ] **T4** — `src/queue.ts`: all 6 ops with atomic rename | Verify: typecheck; throwaway script submits 2 tasks, claim returns older first
- [ ] **T5** — `src/tools.ts`: 7 handlers delegating to queue.ts | Verify: typecheck 0 errors
- [ ] **T6** — `src/index.ts`: wire McpServer + stdio + 7 tools | Verify: `npm run build` produces `dist/index.js`; `node dist/index.js` starts without error and waits on stdin
- [ ] **T7** — `setup.sh` integration (Pro session only — edits shared installer) | Verify: fresh run installs MCP + `~/.claude.json` has `mcpServers.budget-bridge`
- [ ] **T8** — README section for `mcp/budget-bridge/` | Verify: file exists, documents 7 tools

**T1–T6:** budget-suitable (mechanical, typecheck-verifiable)
**T7–T8:** Pro session (T7 touches shared installer logic; T8 is documentation)

---

## setup.sh additions (T7)

Insert after step 4 (config copy):

```bash
# ── 4b. Build budget-bridge MCP ──────────────────────────────────────────────
MCP_DIR="$DOTFILES_DIR/mcp/budget-bridge"
( cd "$MCP_DIR" && npm install >/dev/null 2>&1 && npm run build >/dev/null 2>&1 ) \
    || error "budget-bridge build failed"
MCP_ENTRY="$MCP_DIR/dist/index.js"
[[ -f "$MCP_ENTRY" ]] || error "budget-bridge build produced no dist/index.js"
success "budget-bridge built"

# ── 4c. Register MCP in ~/.claude.json ───────────────────────────────────────
CLAUDE_JSON="$HOME/.claude.json"
[[ -f "$CLAUDE_JSON" ]] || echo '{}' > "$CLAUDE_JSON"
cp "$CLAUDE_JSON" "$CLAUDE_JSON.backup.$(date +%s)"
jq --arg entry "$MCP_ENTRY" \
   '.mcpServers = (.mcpServers // {}) | .mcpServers["budget-bridge"] = {type:"stdio",command:"node",args:[$entry]}' \
   "$CLAUDE_JSON" > "$CLAUDE_JSON.tmp" && mv "$CLAUDE_JSON.tmp" "$CLAUDE_JSON"
success "budget-bridge registered in ~/.claude.json"
```

Also add `jq` to prerequisites check (step 2 in setup.sh).

---

## ~/.claude.json registration format

```json
{
  "mcpServers": {
    "budget-bridge": {
      "type": "stdio",
      "command": "node",
      "args": ["/var/www/setup/mcp/budget-bridge/dist/index.js"]
    }
  }
}
```

Path is written absolute from `$DOTFILES_DIR` at install time — portable across machines.
