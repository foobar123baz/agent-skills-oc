---
description: (Step 2) Orchestrated build — classify tasks, delegate to fresh-context subagents, review and commit per policy
agent: build-orch
---

Build the next pending task from `tasks/todo.md` using the `build-orch` agent workflow.

The orchestrator **never implements tasks itself** — it only classifies, delegates, reviews, and commits.

1. Read `.opencode/FLOW.md` if present for commit policy, message format, granularity, and pre-commit checks
2. Read the next pending task from `tasks/todo.md` + `tasks/plan.md`
3. **Classify**: REASONING → `build-reasoning`, FAST → `build-fast`
4. **Delegate** the task to the chosen subagent (fresh context; subagent does all work)
5. **Review** the subagent's report
6. **Commit** per the resolved commit policy
7. **Auto-continue** to the next task

$ARGUMENTS
