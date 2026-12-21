---
description: (Step 2) Implement the next task incrementally in the current agent — build, test, verify, commit
---

Load and follow the `incremental-implementation` and `test-driven-development` skills.

Read `.opencode/FLOW.md` if present for commit policy, message format, granularity, and pre-commit checks.
If the commit policy is `decide-before-build`, ask the user via the `question` tool which policy to use for this run (`never` / `ask-each-commit` / `auto`) before starting.

Pick the next pending task from `tasks/todo.md` (or the plan). For each task:

1. Read the task's acceptance criteria
2. Load relevant context (existing code, patterns, types)
3. Follow the project's `AGENTS.md` rules
4. Write a failing test for the expected behavior (RED)
5. Implement the minimum code to pass the test (GREEN)
6. Run the project's verification commands: tests, lint/type checks, build
7. Commit per the resolved commit policy:
   - `never` → do not commit
   - `ask-each-commit` → ask the user via the `question` tool before committing
   - `auto` → commit automatically (respect configured granularity and pre-commit checks)
   Follow the commit message format from `.opencode/FLOW.md` (`git-history` → match recent commits; custom format → use its template; unresolved with no history → ask before the first commit and save it to `FLOW.md`)
8. Mark the task complete and move to the next one

If any step fails, load and follow the `debugging-and-error-recovery` skill.

$ARGUMENTS
