---
description: Run the security-auditor sub-agent on the current diff or specified scope
argument-hint: [optional: specific files or "diff vs main"]
---

Spawn the `security-auditor` sub-agent.

**Scope:** $ARGUMENTS (default to `git diff` against `main` or the closest base branch)

Brief the auditor with:
- The diff scope.
- What the feature touches (auth, payments, uploads, user data, etc.) — infer from the diff if not specified.
- Any existing security infra the project relies on (check `package.json` for libs like bcrypt, jsonwebtoken, helmet, etc.).

When the auditor returns, summarize: total findings by severity, the verdict (`block | fix-first | proceed | clean`), and the critical findings with file:line. If `block`, recommend looping the criticals back to the executor before merging.
