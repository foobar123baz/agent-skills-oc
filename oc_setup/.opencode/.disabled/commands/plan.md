---
description: (Step 1) Break spec into ordered tasks with reflection + per-task complexity classification
---

<!-- oc-gate: plan agent=planner -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Break the spec into an ordered task plan using the `planner` agent workflow and the `planning-and-task-breakdown` skill.

1. Read the spec (`.as_task/SPEC.md`, a `.as_task/SPEC-*.md` delta spec, or `.as_task/spec/SPEC-*.md`; check `.as_task/spec/capability-map.md` for module specs) and the existing codebase (use the `explore` subagent for large codebases)
2. Write a first draft of the plan (dependency graph, vertical slicing, tasks)
3. **REFLECT** — check for missing dependencies, call sites, safety hazards, tasks that are too large, missing edge cases, missing verification commands
4. Fix all gaps found in reflection
5. Add a **Classification** field (REASONING or FAST) to every task
6. Save `.as_task/plan.md` + `.as_task/todo.md` and present the improved plan. Record `Source spec: <path>` at the top of `.as_task/plan.md`.

If the project's agent rules or the user designate an issue tracker, create one tracker item per task and keep the plan's Task List section as an ordered index of tracker item IDs or links.

If `.as_task/plan.md` or `.as_task/todo.md` already exists with unchecked tasks for different work, stop and ask before writing — never silently overwrite an incomplete plan.

$ARGUMENTS
