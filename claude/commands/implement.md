---
description: Run the full multi-agent pipeline on a task (advisor → executor → tester → reviewer, + security-auditor if sensitive)
argument-hint: <task description>
---

Run the full multi-agent workflow for this task:

**Task:** $ARGUMENTS

Follow the orchestration described in `~/.claude/skills/multi-agent-workflow.md`:

1. **Orient** — read enough of the repo to understand the stack, key files, and conventions.
2. **Plan** — spawn the `advisor` sub-agent with a focused brief asking for a plan.
3. **Confirm** — present the plan to me before executing. If it's straightforward, proceed; if any decision needs my input, ask.
4. **Execute** — spawn the `executor` sub-agent with the confirmed plan.
5. **Test** — spawn the `tester` sub-agent to write and run tests.
6. **Security audit** — if the task touches auth, payments, uploads, user data, shell commands, or anything network-facing, spawn the `security-auditor` on the diff.
7. **Review** — spawn the `reviewer` sub-agent on the diff.
8. **Final advisor** — spawn the `advisor` for a final ship/fix-first/rethink verdict.
9. **Report** — give me a short summary: files changed, verdicts, anything outstanding.

Loop on failed steps per the skill's looping rules (cap at 2 retries before escalating to advisor).
