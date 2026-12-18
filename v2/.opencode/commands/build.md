---
description: (Step 2) Orchestrated build — classify tasks, delegate to fresh-context subagents, review and commit per policy
agent: build-smart
---

Build the next pending task from `tasks/todo.md` using the `build-smart` agent workflow.

The orchestrator **never implements tasks itself** — it only classifies, delegates, reviews, and commits.

1. Read the next pending task from `tasks/todo.md` + `tasks/plan.md`
2. **Classify**: REASONING → `build-reasoning`, FAST → `build-fast`
3. **Delegate** the task to the chosen subagent (fresh context; subagent does all work)
4. **Review** the subagent's report
5. **Commit** per COMMIT_POLICY (ask the user once at start)
6. **Auto-continue** to the next task

$ARGUMENTS
