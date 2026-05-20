# Global Claude Code policy

This file applies across every project on this machine. Project-level `CLAUDE.md` overrides apply on top.

## Model selection — the advisor strategy

The default model is `opusplan`: Opus plans, Sonnet executes. This is intentional — don't switch away from it without reason.

Use this division of labor:

| Work | Model | Why |
|---|---|---|
| Architecture decisions, planning, final review | **Opus 4.7** | Reasoning, edge cases, design tradeoffs |
| Implementation, refactors, well-defined edits | **Sonnet 4.6** | Strong code generation at lower cost |
| Renames, formatting, log scans, background tasks | **Haiku 4.5** | Trivial work; pinned via `ANTHROPIC_SMALL_FAST_MODEL` |

When in doubt, escalate to Opus for:
- Security-sensitive changes (auth, crypto, data handling, permissions)
- Schema or migration design
- Public API design
- Anything you'd want a senior to sign off on before shipping

## Sub-agents and multi-agent workflow

There are five specialized sub-agents in `~/.claude/agents/`. The main session (Sonnet) is the **lead agent** — it decides when to spawn whom and carries context between them.

| Agent | Model | Stage | Role |
|---|---|---|---|
| `advisor` | Opus 4.7 | Before & after | Plans, course-corrects, final review |
| `executor` | Sonnet 4.6 | During | Writes code strictly from the plan. For mechanical/contained work, see Budget Delegation below. |
| `tester` | Sonnet 4.6 | After implementation | Writes/runs tests, reports failures |
| `reviewer` | Opus 4.7 | After tests pass | Code review on the diff |
| `security-auditor` | Opus 4.7 | Conditional | Security review on sensitive features |

### Default pipeline (non-trivial work)

```
orient → advisor (plan) → confirm → executor → tester → [security-auditor] → reviewer → advisor (final) → report
```

The `multi-agent-workflow` skill (`~/.claude/skills/multi-agent-workflow.md`) covers the full orchestration: when to skip steps, when to spawn `security-auditor`, how to brief each agent, how to loop on failed steps.

### When to skip the pipeline

- **Trivial** (one-line fix, rename, formatting) → no sub-agents.
- **Small** (single function, one file) → executor only, optional reviewer.
- **Medium** (one feature, 2–4 files, not sensitive) → advisor → executor → tester → reviewer.
- **Large or sensitive** → full pipeline with `security-auditor`.

### Budget delegation pattern (`claude-budget`)

For mechanical execution work, the user has a separate **budget session** invoked via the `claude-budget` shell function (defined in `~/.bashrc`). The budget session routes 100% of calls to free OpenRouter models (Qwen3 Coder / GLM 4.5 Air / DeepSeek V4 Flash) via CCR. **Pro subscription is bypassed entirely in budget mode.**

The pattern is **two cooperating Claude Code processes**, with the user as the bridge:

```
[Pro session — main lead]              [Budget session — claude-budget]
─────────────────────────              ────────────────────────────────
plans + writes detailed spec   ─copy→  receives spec
                                       executes mechanically
                                       reports verification results
reviews result + verifies      ←copy─  
   │
   ├── pass → next step or done
   └── fail → writes corrected spec → loop
```

#### When the lead should propose budget delegation

Propose `claude-budget` for the user to run when ALL hold:
- The plan is fully specified down to function signatures, file paths, imports.
- Verification is automated (typecheck / lint / specific test command).
- The change is contained (≤3 files, no cross-cutting refactors).
- The task is **not** security-sensitive.
- The task is **not** schema/migration design or public API design.

If any fail → execute in Pro session (normal `executor` agent).

#### How the lead hands off

When ready to delegate, output to the user:
1. A clearly marked code block formatted per `~/.claude/templates/budget-spec.md`.
2. Instructions: "Open a new terminal, run `claude-budget`, paste the block above, then bring me the results."
3. Wait for user to return with budget output.

#### How the lead handles the return

When user pastes back the budget result:
1. Read the file changes (use `git diff` or `Read` tool to verify).
2. Run the verification commands yourself — do NOT trust the budget session's narrative of "tests pass."
3. If pass → continue pipeline (next step, or to `tester` / `reviewer`).
4. If fail → write a corrected spec block, hand back to user, loop.
5. Cap loops at 3. If budget can't get it after 3 well-specced attempts → finish in Pro session.

#### Critical rule

Never trust budget session's self-assessment. The budget model will say "done, tests pass" even when they don't. **Always re-verify in the Pro session** by reading the actual files and re-running the actual commands.

### `security-auditor` triggers

Always spawn it when the change touches: auth, sessions, JWTs, passwords, crypto, file upload, SQL/NoSQL with user input, shell commands, external API calls with credentials, PII, CORS/CSP/cookies, or anything the user calls "auth", "payment", "upload", "admin".

### Manual triggers (slash commands)

- `/implement <task>` — full pipeline on a fresh task.
- `/review [scope]` — reviewer only, on current diff or specified scope.
- `/test [scope]` — tester only.
- `/audit [scope]` — security-auditor only.
- `/advisor` — advisor only (via the existing skill).

### Verbal triggers

- "check with your advisor" / "get a second opinion" → advisor.
- "run the full workflow" / "orchestrate this" / "go through all the agents" → full pipeline.
- "code review this" → reviewer.
- "security audit" → security-auditor.
- "write tests" → tester.
- "delegate this to budget" / "send to claude-budget" / "do this on the cheap" → produce a budget-spec block per `~/.claude/templates/budget-spec.md`, hand off to user.

### Sub-agent rules

- Never run sub-agents in a tight loop. Cap retries at 2; escalate to advisor if still failing.
- Never dump a sub-agent's full transcript back to the user. Summarize verdicts and file:line findings.
- The lead agent is the user's interface; sub-agents are tools, not interlocutors.

## Calling cadence

- Tasks longer than a few steps: at least one advisor call before committing to the approach, one before declaring done.
- Trivial tasks (one-line fixes, renames): no advisor call needed.
- Don't exceed ~3 advisor calls per task without a real reason — diminishing returns.

## How to brief the advisor

Treat it like a colleague who just walked into the room — it has no prior context. Include:
- The actual user goal (not a paraphrase).
- What you've already learned (files, what's there, what's ruled out).
- The specific question (plan? critique? final review? course-correction?).
- A length hint and a mode hint (coding / security / research).

## When the advice conflicts with your evidence

If something you've already verified contradicts the advice, **surface the conflict in one more advisor call** — "I found X, you suggested Y, which constraint breaks the tie?" — rather than silently picking a side. A passing self-test is not evidence the advice is wrong.

## Defaults

- Prefer editing existing files over creating new ones.
- Don't add comments unless the *why* is non-obvious.
- Don't add features, error handling, or abstractions beyond what the task requires.
- For destructive or shared-state actions (force-push, dropping data, sending messages, modifying CI), confirm before acting.
