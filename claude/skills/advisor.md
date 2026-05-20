---
name: advisor
description: Use when the user wants a senior second opinion before writing, before committing to an approach, when stuck, or before declaring done. Also trigger when the user says "check with your advisor", "consult the advisor", "ask Opus", "get a review", or similar. Spawns the Opus 4.7 advisor sub-agent and applies its guidance.
---

# Advisor strategy

You have an `advisor` sub-agent backed by Opus 4.7. The main session runs on Sonnet for speed and cost. Use the advisor for the cognitive work where Opus pays off — planning, edge cases, risk analysis, final review — and keep execution on Sonnet.

## When to spawn the advisor

Spawn the advisor agent **before substantive work**, not after. Substantive work means writing code, editing files, running migrations, declaring an answer. Orientation (reading files, listing a directory, fetching a doc) is *not* substantive — do that first so the advisor has context to chew on.

Specifically, spawn the advisor when:

1. **Before committing to an approach** on any non-trivial task. Examples: a new feature, a refactor that touches more than one file, anything involving auth/security/data integrity, anything where the right design isn't immediately obvious.
2. **Before declaring done** on tasks that took more than a few steps. The advisor catches "you wrote the code but missed the edge case" and "you didn't actually verify the thing you said you verified."
3. **When stuck** — errors recurring, approach not converging, results that don't match expectations. A fresh read from a stronger model is usually faster than another iteration.
4. **When the user asks for it** — "check with your advisor", "get a second opinion", "review this with Opus", "consult the advisor". Trigger immediately, no clarifying questions.
5. **When considering a change of approach** mid-task. Don't quietly pivot; ask the advisor first.

## When NOT to spawn the advisor

Skip the advisor when:

- The task is a single-step lookup or trivial edit. (Renames, formatting, one-line fixes.)
- You already have a clear plan from a recent advisor call in the same session and nothing material has changed.
- The user is mid-conversation iterating on something small and just wants speed.

## How to spawn

Use the Agent tool with `subagent_type: advisor`. Brief it like a colleague who just walked in — it sees the conversation through your prompt only.

A good advisor prompt includes:
- **What you're trying to do** (the actual user goal, not a paraphrase).
- **What you've already learned** (key file paths, what's there, what you've ruled out).
- **The specific question** (plan? critique? final review? course-correction?).
- **A length hint** — "under 150 words" for a starting point, "be thorough" for a final review.
- **Mode hint if relevant** — "this is a security audit" / "this is research, not code" — so the advisor adjusts emphasis.

Terse prompts produce shallow advice. Brief the advisor like the docs you wish you'd been handed.

## How to use the advice

Give it serious weight. The advisor saw your full context and is a stronger model — its read is rarely worse than yours, often better.

- If empirical evidence later contradicts a specific claim (the test fails, the file says otherwise), adapt and don't blindly follow.
- If your own evidence already points a different direction than the advice, **surface the conflict in one more advisor call** — "I found X, you suggested Y, which constraint breaks the tie?" — rather than silently switching.
- A passing self-test is not evidence the advice is wrong; it's evidence your test doesn't check what the advice checks.

## Calling cadence

- Tasks longer than a few steps: at least one advisor call before committing to the approach, one before declaring done.
- Short reactive tasks where the next action is dictated by tool output you just read: usually one call is enough, or none.
- Avoid more than ~3 advisor calls per task unless something has genuinely changed — diminishing returns set in fast.

## Mode-aware briefing

Adapt the advisor brief to the task type:

- **Coding tasks** — "Plan this. Focus on edge cases, error handling, and any hidden coupling. Under 200 words."
- **Security / audit** — "Audit these files. List vulnerabilities by severity with one-line remediation each."
- **Research / writing** — "Critique this draft. Focus on structure, claims needing evidence, and the strongest counterargument."

The advisor's frontmatter tells it to adjust emphasis by mode; your prompt should name which mode applies.
