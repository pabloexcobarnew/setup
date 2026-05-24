# Claude Code Setup

Portable setup for Claude Code with budget mode via CCR + OpenRouter.
Clone this repo on any VPS, Linux machine, or Windows (WSL) — run one script and you're ready.

---

## What's included

| File | Destination | Purpose |
|---|---|---|
| `claude/CLAUDE.md` | `~/.claude/CLAUDE.md` | Global policy: model strategy, agents, budget workflow |
| `claude/agents/*.md` | `~/.claude/agents/` | advisor (Opus 4.7), executor, tester, reviewer, security-auditor |
| `claude/skills/*.md` | `~/.claude/skills/` | multi-agent-workflow, advisor skill |
| `claude/commands/*.md` | `~/.claude/commands/` | /implement, /review, /test, /audit |
| `claude/templates/*.md` | `~/.claude/templates/` | budget-spec template for task delegation |
| `ccr/config.template.json` | `~/.claude-code-router/config.json` | CCR routes: Qwen3 Coder / GLM 4.5 Air / DeepSeek V3 |
| `setup.sh` | — | Installs everything and patches `~/.bashrc` |

---

## Installation on a new server

### Step 1 — Install system dependencies

```bash
# Node.js (skip if 18+ already installed)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 20
node --version   # should print v20.x.x

# jq — required for ~/.claude.json update during setup
apt-get install -y jq        # Debian/Ubuntu/VPS
# brew install jq            # macOS
```

### Step 2 — Install Claude Code CLI

```bash
npm install -g @anthropic-ai/claude-code
claude --version   # verify install
```

### Step 3 — Authenticate with Claude

```bash
claude
# Follow the login flow (Claude Pro account required for Pro session)
# Exit after login: Ctrl+C or /exit
```

> You only need to do this once per machine. Credentials are stored in `~/.claude/.credentials.json`.

### Step 4 — Get an OpenRouter API key

1. Go to [openrouter.ai/keys](https://openrouter.ai/keys)
2. Create a new key — it starts with `sk-or-v1-`
3. Add a few dollars of credit (budget mode is ~$0.00001/request — $5 lasts months)

### Step 5 — Clone and run setup

```bash
git clone git@github.com:YOUR_USER/setup.git
cd setup
chmod +x setup.sh

# Option A: pass key as argument (good for scripted deploys)
./setup.sh sk-or-v1-YOUR_KEY_HERE

# Option B: interactive prompt
./setup.sh

source ~/.bashrc
```

The script will:
- Verify prerequisites (Node, npm, Claude Code, CCR)
- Install CCR globally (`@musistudio/claude-code-router`)
- Copy all Claude config files to `~/.claude/`
- Write CCR config with your OpenRouter key to `~/.claude-code-router/config.json`
- Add `claude-budget` function and `cb` alias to `~/.bashrc`
- Start CCR and verify your OpenRouter key

---

## Daily usage

```bash
claude    # Pro session  — Anthropic direct, Sonnet/Opus, uses Claude Pro subscription
cb        # Budget session — OpenRouter, Qwen3 Coder 480B, ~$0.00001/request
```

Both commands use the same Claude Code CLI. The difference is routing:
- `claude` hits Anthropic's API directly (full quality, uses your $20/mo Pro plan)
- `cb` routes through CCR to OpenRouter free/cheap models (no Pro subscription used)

---

## budget-bridge MCP

The `budget-bridge` MCP server replaces manual copy-paste between Pro and Budget sessions with a structured task queue. It is installed automatically by `setup.sh` and registered in `~/.claude.json`.

### How it works

```
Pro session                    Queue (~/.claude/budget-queue/)    Budget session
───────────                    ───────────────────────────────    ──────────────
submit_task(title, spec)  ──►  pending/{id}.json
                               active/{id}.json             ◄──  claim_task()
                                                                  [executes task]
                               done/{id}.json               ◄──  complete_task(id, result)
get_result(id)            ◄──  or failed/{id}.json          ◄──  fail_task(id, reason)
[verify files & commands]
```

### Available tools

| Tool | Used by | Description |
|---|---|---|
| `submit_task` | Pro | Add a task to the queue. Returns `task_id`. |
| `list_queue` | Both | Show all tasks with their status. |
| `claim_task` | Budget | Pick up the oldest pending task (returns full spec). |
| `complete_task` | Budget | Mark task done, submit files changed + verification results. |
| `fail_task` | Budget | Mark task failed with a reason. |
| `get_result` | Pro | Read current state of a task (includes result when done). |
| `watch_task` | Pro | Block until task reaches done/failed or timeout (default 5 min). |

### Queue directory

Tasks are stored as JSON files in `~/.claude/budget-queue/`:

```
~/.claude/budget-queue/
  pending/   {task_id}.json   ← waiting for budget session
  active/    {task_id}.json   ← claimed, executing
  done/      {task_id}.json   ← completed with result
  failed/    {task_id}.json   ← failed with reason
```

Set `BUDGET_QUEUE_DIR` env var to use a different location.

---

## Budget delegation workflow

Use the budget session (`cb`) for mechanical, well-defined tasks. The Pro session plans and verifies; budget executes.

**With budget-bridge MCP (recommended):**

1. Pro session calls `submit_task` → gets `task_id`
2. Open a second terminal → `cb` → budget calls `claim_task` → gets the spec automatically
3. Qwen3 Coder 480B executes, then calls `complete_task` with results
4. Pro session calls `get_result` or `watch_task` → verifies by reading actual files and re-running commands

**Manual fallback (without MCP):**

1. Pro session writes a spec using `~/.claude/templates/budget-spec.md`
2. Open a second terminal → `cb` → paste the spec
3. Qwen3 Coder 480B executes mechanically
4. Paste the result back into Pro session
5. Pro session verifies (never trusts budget's narrative)
6. Loop up to 3 times — if budget fails after 3 good specs, finish in Pro session

---

## Budget models

| Route | Model | Used for |
|---|---|---|
| Default | `qwen/qwen3-coder` (480B) | All code tasks |
| Think | `z-ai/glm-4.5-air` | Reasoning-heavy steps |
| Long context | `deepseek/deepseek-chat-v3-0324` | Input > 180k tokens |

---

## Update your OpenRouter key

```bash
./setup.sh sk-or-v1-NEW_KEY_HERE
source ~/.bashrc
```

The script detects and removes the old key block from `~/.bashrc` before writing the new one.

---

## Troubleshooting

**CCR not starting:**
```bash
ccr start
ccr status
```

**Budget session not routing through OpenRouter:**
```bash
source ~/.bashrc
ccr status   # should show running + port
cb           # should show the budget mode banner
```

**OpenRouter key rejected:**
- Check key starts with `sk-or-v1-`
- Check credit balance at [openrouter.ai/credits](https://openrouter.ai/credits)

**Re-run setup anytime** — the script is idempotent, it won't duplicate entries.
