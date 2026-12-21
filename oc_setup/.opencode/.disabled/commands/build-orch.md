---
description: (Step 2) Orchestrated build — classify tasks, delegate to fresh-context subagents, review and commit per FLOW.md policy and run mode
---

<!-- oc-gate: build-orch agent=build-orch -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Build pending tasks from `.as_task/todo.md` using the `build-orch` agent workflow.

The orchestrator **never implements tasks itself** — it only classifies, delegates, reviews, and commits.

1. Read `.opencode/FLOW.md` if present for `run_mode`, commit policy, `commit_tests`, message format, granularity, and pre-commit checks. Resolve run mode: saved `run_mode` (default `auto`) overridden for this run by `$ARGUMENTS` if it contains `auto`/`all`, `manual`, or `ask`; strip the mode token and treat any remainder as task/scope context.
2. Read the spec context (`.as_task/SPEC.md`, a `.as_task/SPEC-*.md` delta spec, or `.as_task/spec/SPEC-*.md`; when `.as_task/spec/capability-map.md` exists, use the approved map to find the module spec(s)) and the next pending task from `.as_task/todo.md` + `.as_task/plan.md` (respect `Source spec:`).
3. **Classify**: REASONING → `build-reasoning`, FAST → `build-fast`
4. **Delegate** the task to the chosen subagent (fresh context; subagent does all work; subagent must not commit)
5. **Review** the subagent's report
6. **Commit** per the resolved commit policy and `commit_tests` hard override: if `commit_tests: false`, never stage or commit test files or changes to them; stage explicit non-test files only (no `git add -A`/`git add .`), leave test changes uncommitted, and list them in the summary.
7. **Continue per run mode**:
   - `manual` → stop after one completed task
   - `ask` → use the `question` tool after each completed task to ask whether to continue to the next task or stop
   - `auto` → continue automatically to the next pending task until none remain or a stop condition is hit (stop for blockers, high-risk/irreversible changes, or spec ambiguity as before)

Arguments (mode override and/or task context): $ARGUMENTS
