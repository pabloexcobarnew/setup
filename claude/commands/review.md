---
description: Run the reviewer sub-agent on the current diff or specified scope
argument-hint: [optional: specific files or "diff vs main" / "last N commits"]
---

Spawn the `reviewer` sub-agent.

**Scope:** $ARGUMENTS (default to `git diff` against `main` or the closest base branch if no arguments given)

Brief the reviewer with:
- The scope (diff range or file list).
- One-line description of what the change is meant to do (from recent commit messages or my context).
- "general review" unless I specified a focus area in the arguments.

When the reviewer returns, summarize the verdict and top findings. Don't dump the full output — point me at file:line for each issue.
