---
description: Run the tester sub-agent to write and run tests for recent changes
argument-hint: [optional: specific files or feature to test]
---

Spawn the `tester` sub-agent.

**Scope:** $ARGUMENTS (default to the files changed in the current diff)

Before spawning, briefly note:
- The behaviors that should be tested (golden path + edge cases + failure modes).
- The test framework the project uses (check `package.json` / `pyproject.toml` / equivalent).
- The command to run the relevant tests.

When the tester returns, summarize: tests added, pass/fail count, any failures with the suspected cause. If failures suggest a production bug (not a test bug), ask me whether to send back to the executor for a fix.
