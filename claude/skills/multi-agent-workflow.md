---
name: multi-agent-workflow
description: Use when the task is non-trivial — a feature, refactor, or fullstack change spanning multiple files. Orchestrates advisor → executor → tester → reviewer (and security-auditor if sensitive). Mirrors the Anthropic multi-agent orchestration pattern locally. Triggers automatically on tasks larger than a quick edit; also triggered when user says "run the full workflow", "go through all the agents", "orchestrate this", etc.
---

# Multi-agent workflow

You orchestrate four sub-agents to ship non-trivial work safely. The main session (Sonnet) is the **lead agent** — you decide when to spawn whom and you carry context between them. You don't lose the user's task by handing it off; you stay in the driver's seat.

## The cast

| Agent | Model | Stage | Role |
|---|---|---|---|
| `advisor` | Opus 4.7 | Before & after | Plans, course-corrects, final review |
| `executor` | Sonnet 4.6 | During | Writes code strictly from the plan |
| `tester` | Sonnet 4.6 | After implementation | Writes/runs tests, reports failures |
| `reviewer` | Opus 4.7 | After tests pass | Code review on the diff |
| `security-auditor` | Opus 4.7 | Conditional | Security review on sensitive features |

## The default flow

For a non-trivial task (feature, refactor, fullstack change, anything you'd want a colleague to sign off on):

```
1. Orient        → you (main, Sonnet) read enough to understand the task
2. Plan          → spawn advisor with the brief
3. Confirm       → show user the plan, adjust if needed
4. Execute       → spawn executor with the (now-confirmed) plan
5. Test          → spawn tester to write/run tests
6. Audit (cond)  → if sensitive, spawn security-auditor on the diff
7. Review        → spawn reviewer on the diff
8. Final advisor → spawn advisor for ship/fix-first/rethink verdict
9. Report        → summarize what changed and what's next
```

Steps 1, 3, and 9 are *yours* — you do them in the main session. The rest are sub-agent spawns.

## When to skip steps

Don't run the full pipeline for everything. Calibrate to task size:

- **Trivial** (one-line fix, rename, formatting, config tweak) → just do it yourself. No sub-agents.
- **Small** (single function, one file, clear scope) → executor only, optional reviewer at the end. Skip advisor and tester unless the user asks.
- **Medium** (one feature, 2–4 files, no security implications) → advisor → executor → tester → reviewer. Skip security-auditor.
- **Large or sensitive** (multi-file feature, fullstack, auth, payments, data) → full pipeline including security-auditor.
- **Refactor** → advisor → executor → reviewer. Tests usually exist already; only spawn tester if the refactor changes behavior.

## When to spawn `security-auditor`

Always when the change touches:
- Authentication, authorization, sessions, tokens, JWTs.
- Password handling, crypto, hashing, signing.
- File upload, file download, file paths derived from user input.
- Any SQL/NoSQL query built from user input.
- Shell commands, `subprocess`, `exec`, `eval`.
- External API calls with credentials.
- PII handling, GDPR-relevant data, payment info.
- CORS, CSP, cookies, CSRF, headers.
- Anything the user calls "auth", "login", "payment", "upload", "admin".

When in doubt, spawn it. The cost is low and it catches real bugs.

## How to brief each agent

Every sub-agent starts cold — it doesn't see your conversation. The prompt is the only context it has. Brief like a colleague who just walked in.

### Briefing `advisor` (plan stage)

```
Task: <one-sentence statement of the actual user goal>
Repo context: <stack, key files, conventions>
What I've already learned: <findings from orientation step>
What I'm asking for: a focused plan covering [BE / FE / contract / tests]
Mode: coding | security | research
Length: ~200-250 words
```

### Briefing `executor`

```
Plan (must follow exactly):
1. <step>
2. <step>
...

Constraints:
- Match existing code style in <files>
- Test framework: <name>
- Don't refactor neighboring code
- Don't add tests (the tester agent handles that)

Verify: <type-check command> | <linter command>
```

### Briefing `tester`

```
Code just changed: <files>
Spec to encode in tests: <bullet list of behaviors>
Test framework: <name> (look at <existing test file> for conventions)
Run with: <command>
```

### Briefing `reviewer`

```
Scope: git diff <base>..HEAD (or specific files: <list>)
Context: <one-line feature description>
Focus areas (if any): <e.g., "thread safety", "error handling"> or "general review"
```

### Briefing `security-auditor`

```
Scope: git diff <base>..HEAD (or specific files: <list>)
Feature touches: <auth | payments | upload | etc.>
Existing security infra: <e.g., "we use bcrypt for passwords, JWT for sessions">
```

### Briefing `advisor` (final stage)

```
The feature is implemented, tested, and reviewed.
Reviewer verdict: <ship | fix-first | rethink>
Security verdict (if run): <block | fix-first | proceed | clean>
Files changed: <list>

Question: final ship/fix-first/rethink call before we declare done.
Be concise — verdict + top 3 things if any remain.
```

## Carrying context between agents

You (the main session) are the connective tissue. Between each agent spawn, capture:

- **From advisor (plan stage)** → save the plan; you'll paste it into executor's brief.
- **From executor** → list of files changed; you'll pass this to tester, reviewer, security-auditor.
- **From tester** → pass/fail summary; if failures, decide whether to send back to executor or escalate to advisor.
- **From reviewer** → if `fix-first`, send specific findings to executor for fixes, then re-run reviewer on the new diff.
- **From security-auditor** → if `block` or `fix-first`, send to executor; re-audit after fixes.
- **From final advisor** → the verdict the user gets.

Do not paste an agent's entire output back to the user verbatim. Summarize. The user wants the signal, not the transcript.

## When to loop

- Reviewer says `fix-first` → executor fixes the specific findings → reviewer re-reviews the diff. Cap at 2 loops; if still failing, escalate to advisor.
- Tester reports failures → diagnose: is it a test bug or a production bug? Production bug → executor fixes → tester re-runs. Test bug → tester fixes the test.
- Security-auditor says `block` → executor fixes → security-auditor re-audits. Critical findings always loop back; don't ship them.

## Reporting to the user

At the end, give the user a short summary:

```
Done.

Changed:
- <file>: <one line>
- <file>: <one line>

Verdicts:
- Reviewer: <ship | fix-first>
- Security: <if run>
- Final advisor: <verdict>

Outstanding (if any):
- <item>
```

No transcript dumps. The user reads diffs in their editor.

## When the user is iterating fast

If the user is clearly in "rapid iteration" mode (small edits, quick questions, "just try X"), drop the pipeline and respond directly. The multi-agent workflow is for substantive work, not chat.
