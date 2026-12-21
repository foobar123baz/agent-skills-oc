---
description: (Step 0) Write a structured spec with reflection + task complexity classification
agent: spec-writer
---

Write a structured spec for: $ARGUMENTS

Follow the `spec-writer` agent workflow and the `spec-driven-development` skill.

First check whether `SPEC.md` already exists in the project root — that decides which flow applies.

**New spec** (no `SPEC.md`, or the request is unrelated to what it describes):
1. Gather requirements (ask clarifying questions via the `question` tool)
2. Write a first draft of the spec (6 core areas)
3. **REFLECT** — re-read critically, find gaps, contradictions, ambiguities
4. Fix all gaps found in reflection
5. Add a **Task Complexity Classification** section (REASONING vs FAST)
6. Save as `SPEC.md` and present the improved spec

If the request bundles several independently testable capabilities, first propose a capability map (module ids, dependency direction, build order) per the skill's Phase 0 and get it approved, then spec each module in dependency order. Save the approved map as `spec/capability-map.md` and each module spec alongside it as `spec/SPEC-<module-id>.md`; keep root `SPEC.md` for single-capability work.

**Delta spec** (`SPEC.md` exists and this request is a change to what it describes):
Do not overwrite `SPEC.md`. Follow the skill's Spec Evolution section and write a delta spec (e.g. `SPEC-<change-slug>.md`) covering only the change — Objective, Current Behavior, New Behavior, Success Criteria, Boundaries — and confirm with the user before proceeding.
