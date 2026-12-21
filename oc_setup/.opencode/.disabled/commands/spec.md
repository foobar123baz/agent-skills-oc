---
description: (Step 0) Write a structured spec with reflection + task complexity classification
---

<!-- oc-gate: spec agent=spec-writer -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.

## Active task check

Before writing anything, check `.as_task/` for active task artifacts: `.as_task/SPEC.md`, `.as_task/SPEC-*.md`, `.as_task/spec/`, `.as_task/plan.md`, `.as_task/todo.md`, or `.as_task/STATUS.md`.

If any active spec or plan exists, ask the user via the `question` tool:
1. `Archive current task and start new` — run the archive flow (`bash .opencode/scripts/archive-task.sh`, same as `/archive`; reads `.opencode/FLOW.md` `## Archive`), then continue as a new spec.
2. `Continue in current spec` — continue in the active task: treat the request as a change/delta or update the active spec per Spec Evolution; do not overwrite `.as_task/SPEC.md`.

Do not create or overwrite files in `.as_task/` until the user answers.

## Optional intent interview

If the `interview-me` skill is enabled (`.opencode/skills/interview-me/SKILL.md` exists, not under `.disabled/`) and the request is underspecified (missing who / why / success / binding constraint), load and follow `interview-me` first. Wait for explicit intent confirmation, then continue with this spec workflow. If the ask is clear or `interview-me` is disabled, skip it and ask clarifying questions as usual.

Write a structured spec for: $ARGUMENTS

Follow the `spec-writer` agent workflow and the `spec-driven-development` skill.

First check whether `.as_task/SPEC.md` already exists — that decides which flow applies.

**New spec** (no `.as_task/SPEC.md`, or the request is unrelated to what it describes):
1. Gather requirements (ask clarifying questions via the `question` tool)
2. Write a first draft of the spec (6 core areas)
3. **REFLECT** — re-read critically, find gaps, contradictions, ambiguities
4. Fix all gaps found in reflection
5. Add a **Task Complexity Classification** section (REASONING vs FAST)
6. Save as `.as_task/SPEC.md` and present the improved spec

If the request bundles several independently testable capabilities, first propose a capability map (module ids, dependency direction, build order) per the skill's Phase 0 and get it approved, then spec each module in dependency order. Save the approved map as `.as_task/spec/capability-map.md` and each module spec alongside it as `.as_task/spec/SPEC-<module-id>.md`; keep `.as_task/SPEC.md` for single-capability work.

**Delta spec** (`.as_task/SPEC.md` exists and this request is a change to what it describes):
Do not overwrite `.as_task/SPEC.md`. Follow the skill's Spec Evolution section and write a delta spec (e.g. `.as_task/SPEC-<change-slug>.md`) covering only the change — Objective, Current Behavior, New Behavior, Success Criteria, Boundaries — and confirm with the user before proceeding.
