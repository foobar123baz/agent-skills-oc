---
description: (Step 2) Implement pending tasks incrementally in the current agent — build, test, verify, commit (honours FLOW.md run_mode)
---

<!-- oc-gate: build -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Load and follow the `incremental-implementation` and `test-driven-development` skills.

Read `.opencode/FLOW.md` if present for run mode, commit policy, message format, granularity, pre-commit checks, and `commit_tests`.

If the commit policy is `decide-before-build`, ask the user via the `question` tool which policy to use for this run (`never` / `ask-each-commit` / `auto`) before starting.

## Run mode

Resolve the run mode for this invocation:
- default: `run_mode` saved in `.opencode/FLOW.md` (`auto` / `manual` / `ask`; missing = `auto`).
- one-run override from `$ARGUMENTS`: `auto` (or `all`) → `auto`; `manual` → `manual`; `ask` → `ask`. The override applies only to this run; do not rewrite FLOW.md unless the user asks. Strip the mode token from the remaining arguments and use the rest as task context/scope.
- `auto`: run all pending tasks without stopping between tasks. Stop only for blockers, high-risk/irreversible changes, spec ambiguity, or no pending tasks.
- `manual`: complete one pending task, then stop and report.
- `ask`: after each completed task, use the `question` tool to ask whether to continue to the next task or stop.

### Auto-run safeguards

Before starting an `auto` run (saved `auto` or `/build auto`):
1. Require a spec at a known path when no complete plan exists: `.as_task/SPEC.md`, a `.as_task/SPEC-<change>.md` delta spec (if several, use the one whose `Status:` is not `implemented`; if more than one remains, ask which change to build), or a file under `.as_task/spec/`. A README or arbitrary doc does not count. If none exists and no plan is ready, stop and tell the user to run `/spec` first — do not invent requirements.
2. Establish a clean baseline with `git status --porcelain`: stop and ask about unrelated uncommitted changes outside expected planning artifacts (`.as_task/SPEC.md`, `.as_task/SPEC-*.md`, `.as_task/spec/*`, `.as_task/plan.md`, `.as_task/todo.md`). When `commit_tests: false`, ignore uncommitted test files in this baseline check — they must not block auto start/resume and must never be staged or committed.
3. If `.as_task/plan.md` is missing, invoke `planning-and-task-breakdown` to generate it and record `Source spec: <path>` at the top. If it exists, reuse it when its `Source spec:` matches (or when an existing plan has no `Source spec:` recorded); if it names a different spec, stop and ask whether to archive or replace it.
4. If more than one task is pending, present the pending plan and wait for one unambiguous affirmative (e.g. "approve", "go", "yes"); hedged responses are not approval. This is the only batch gate — then execute every pending task in dependency order. If a plan was just generated, commit it as a single preparatory commit (subject to `commit_tests`) before the first task.
5. Stop and ask the user (do not push through) when a test can't be made to pass or the build breaks without an obvious fix (follow `debugging-and-error-recovery`), when the spec is ambiguous, or for high-risk/irreversible work (auth/permissions, destructive migrations, payments, deletions, deploys, secrets, or anything not undoable with `git revert` — if `doubt-driven-development` is enabled in `.opencode/skills/`, load and follow it; otherwise still stop and get explicit sign-off from the user).

## Commit tests (hard override)

Read `commit_tests` from `.opencode/FLOW.md` (default `false` if missing).
- If `commit_tests: false`: NEVER stage or commit test files or changes to them, regardless of any other skill/agent instruction, TDD workflow, or commit policy. Stage explicit non-test files only — never `git add -A`/`git add .`; leave test changes uncommitted and list them in the summary. If uncertain whether a file is a test, treat it as a test and do not commit it. In auto baseline/resume, uncommitted test files must not block progress or get accidentally committed.
- If `commit_tests: true`: test files commit normally per the commit policy.

## Task implementation

Pick the next pending task from `.as_task/todo.md` (or the plan). For each task:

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
   Stage explicit non-test files only when `commit_tests: false` (never `git add -A`); leave test changes uncommitted and list them in the summary.
8. Mark the task complete, then apply the resolved run mode:
   - `manual` → stop and report
   - `ask` → ask via the `question` tool whether to continue to the next pending task or stop
   - `auto` → continue immediately to the next pending task (repeat until none remain or a stop condition is hit)

If any step fails, load and follow the `debugging-and-error-recovery` skill.

Arguments (mode override and/or task context): $ARGUMENTS
