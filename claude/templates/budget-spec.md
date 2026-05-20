# Budget Spec Template

Format for prompts handed off to `claude-budget`. The budget session runs on Qwen3 Coder 480B (free, no Pro subscription used). Quality depends entirely on spec granularity — vague spec → garbage output. Be ruthlessly explicit.

The main Pro session uses this template when delegating. The user copies the filled-in spec into a `claude-budget` terminal.

---

## Template (fill in every section, delete the `[...]` hints)

```
# Task: <one-line goal in imperative form>

## Context
- Working directory: <absolute path>
- Tech stack: <language, framework, key libs — only what's relevant>
- Existing files to read for style/conventions BEFORE writing:
  - <path/to/file1>
  - <path/to/file2>

## Files to create or modify
1. **<absolute path>** — <new | modify>
   - <one-line purpose>
2. **<absolute path>** — <new | modify>
   - <one-line purpose>

## Exact requirements

### File 1: <path>
- Public interface:
  ```<lang>
  <function signatures, types, or class shapes — verbatim>
  ```
- Behavior:
  - <bullet 1: what input X produces output Y>
  - <bullet 2: edge case handling>
- Imports/dependencies allowed: <explicit list — no others>

### File 2: <path>
[...same structure...]

## Verification steps (run these, paste results when done)
1. <exact command, e.g. `npm run typecheck`>
2. <exact command, e.g. `pytest tests/test_feedback.py -v`>
3. <exact command, e.g. `grep -n "TODO" src/feedback.ts` — should return 0 lines>

## Anti-patterns — DO NOT do these
- Do NOT add error handling for cases not specified above.
- Do NOT add tests (separate task).
- Do NOT refactor neighboring code.
- Do NOT add comments unless the WHY is non-obvious.
- Do NOT add features beyond the requirements above.
- If you discover the spec is wrong (file doesn't exist, library missing, signature mismatch), STOP and report the conflict in one sentence. Do NOT improvise.

## Output format
When done, paste back to me:
1. List of files changed (path + new/modified).
2. Verification step results (pass/fail for each).
3. Any conflicts encountered.
4. Nothing else — no summary, no explanation of what you did.
```

---

## Why this format works for budget models

| Pattern | Reason |
|---|---|
| Absolute paths, no relatives | Budget models guess paths poorly under context pressure |
| Verbatim signatures | Removes interpretation latitude; output matches design |
| Explicit "imports allowed" | Prevents random `lodash`/`requests`/etc. that don't exist in the project |
| Verification commands provided | Budget model executes them; main Pro session reads results, doesn't trust narrative |
| Anti-patterns explicit | Budget models default to "helpful additions" — must be banned explicitly |
| "Stop and report conflict" rule | Prevents silent drift when spec is wrong |
| Bounded output format | No essay-style summaries; just facts to feed back to Pro session |

## Workflow loop

```
[Pro session]                    [Budget session]              [User]
─────────────                    ────────────────              ──────
plans + writes spec  ───────────────────────────────────────►  copies spec
                                 receives spec, executes
                                 reports back  ◄──────────────  pastes result
reviews result      ◄───────────────────────────────────────
   │
   ├── if pass → continue to next step / mark done
   │
   └── if fail → writes corrected spec  ───►  loops again
```

Iterate until pass. Cap loops at 3 per task — if budget can't get it after 3 well-specced attempts, the task isn't suited for budget delegation; do it in Pro session.
