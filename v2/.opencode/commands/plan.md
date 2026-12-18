---
description: (Step 1) Break spec into ordered tasks with reflection + per-task complexity classification
agent: planner
---

Break the spec into an ordered task plan using the `planner` agent workflow and the `planning-and-task-breakdown` skill.

1. Read `SPEC.md` and the existing codebase (use the `explore` subagent for large codebases)
2. Write a first draft of the plan (dependency graph, vertical slicing, tasks)
3. **REFLECT** — check for missing dependencies, call sites, safety hazards, tasks that are too large, missing edge cases, missing verification commands
4. Fix all gaps found in reflection
5. Add a **Classification** field (REASONING or FAST) to every task
6. Save `tasks/plan.md` + `tasks/todo.md` and present the improved plan

$ARGUMENTS
