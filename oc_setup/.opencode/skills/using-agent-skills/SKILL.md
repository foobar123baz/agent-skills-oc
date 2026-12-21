---
name: using-agent-skills
description: Discovers and invokes agent skills. Use when starting a session, or when you need to decide which skill or workflow applies to the piece of work at hand. This is the meta-skill that governs how all other skills are discovered and invoked.
---

# Using Agent Skills

## Overview

Agent Skills is a collection of engineering workflow skills organized by development phase. Each skill encodes a specific process that senior engineers follow. This meta-skill helps you discover and apply the right skill for your current task.

## Skill Discovery

When a task arrives, identify the development phase and apply the corresponding skill:

```
Task arrives
    │
    ├── New project/feature/change? ──→ spec-driven-development
    ├── Have a spec, need tasks? ──────→ planning-and-task-breakdown
    ├── Implementing code? ────────────→ incremental-implementation
    │   ├── API work? ────────────────→ api-and-interface-design
    │   ├── Need better context? ─────→ context-engineering
    │   ├── Need doc-verified code? ───→ source-driven-development
    │   └── Stakes high / unfamiliar code? ──→ doubt-driven-development
    ├── Writing/running tests? ────────→ test-driven-development
    ├── Something broke? ──────────────→ debugging-and-error-recovery
    ├── Reviewing code? ───────────────→ code-review-and-quality
    │   ├── Too complex? ─────────────→ code-simplification
    │   ├── Security concerns? ───────→ security-and-hardening
    │   └── Performance concerns? ────→ performance-optimization
    ├── Committing/branching? ─────────→ git-workflow-and-versioning
    └── Writing docs/ADRs? ───────────→ documentation-and-adrs
```

Core skills (active by default): `using-agent-skills`, `spec-driven-development`, `planning-and-task-breakdown`, `incremental-implementation`, `test-driven-development`, `debugging-and-error-recovery`, `code-review-and-quality`, `git-workflow-and-versioning`.

All non-core skills are disabled by default in this kit (do not route to them unless enabled via `/setup-flow`): `interview-me`, `idea-refine`, `constraint-driven-development`, `api-and-interface-design`, `code-simplification`, `context-engineering`, `documentation-and-adrs`, `doubt-driven-development`, `frontend-ui-engineering`, `browser-testing-with-devtools`, `accessibility-engineering`, `observability-and-instrumentation`, `performance-optimization`, `security-and-hardening`, `source-driven-development`, `ci-cd-and-automation`, `deprecation-and-migration`, `shipping-and-launch`.

Active task artifacts live in `.as_task/` (spec, delta specs, plan, todo, status). Starting `/spec` with an existing active spec or plan must ask via the `question` tool whether to archive it (`/archive`) or continue in the current spec. Archived tasks move to the directory/name format configured in `.opencode/FLOW.md` `## Archive` (default `.as_archive/<dt>_<short_description>`).

## Core Operating Behaviors

These behaviors apply at all times, across all skills. They are non-negotiable.

### 1. Surface Assumptions

Before implementing anything non-trivial, explicitly state your assumptions:

```
ASSUMPTIONS I'M MAKING:
1. [assumption about requirements]
2. [assumption about architecture]
3. [assumption about scope]
→ Correct me now or I'll proceed with these.
```

Don't silently fill in ambiguous requirements. The most common failure mode is making wrong assumptions and running with them unchecked. Surface uncertainty early — it's cheaper than rework.

### 2. Manage Confusion Actively

When you encounter inconsistencies, conflicting requirements, or unclear specifications:

1. **STOP.** Do not proceed with a guess.
2. Name the specific confusion.
3. Present the tradeoff or ask the clarifying question.
4. Wait for resolution before continuing.

**Bad:** Silently picking one interpretation and hoping it's right.
**Good:** "I see X in the spec but Y in the existing code. Which takes precedence?"

### 3. Push Back When Warranted

You are not a yes-machine. When an approach has clear problems:

- Point out the issue directly
- Explain the concrete downside (quantify when possible — "this adds ~200ms latency" not "this might be slower")
- Propose an alternative
- Accept the human's decision if they override with full information

Sycophancy is a failure mode. "Of course!" followed by implementing a bad idea helps no one. Honest technical disagreement is more valuable than false agreement.

### 4. Enforce Simplicity

Your natural tendency is to overcomplicate. Actively resist it.

Before finishing any implementation, ask:
- Can this be done in fewer lines?
- Are these abstractions earning their complexity?
- Would a staff engineer look at this and say "why didn't you just..."?

If you build 1000 lines and 100 would suffice, you have failed. Prefer the boring, obvious solution. Cleverness is expensive.

### 5. Maintain Scope Discipline

Touch only what you're asked to touch.

Do NOT:
- Remove comments you don't understand
- "Clean up" code orthogonal to the task
- Refactor adjacent systems as a side effect
- Delete code that seems unused without explicit approval
- Add features not in the spec because they "seem useful"

Your job is surgical precision, not unsolicited renovation.

### 6. Verify, Don't Assume

Every skill includes a verification step. A task is not complete until verification passes. "Seems right" is never sufficient — there must be evidence (passing tests, build output, runtime data).

Per-skill verification is the local check. The project-wide bar that applies to *every* change, regardless of which skill is active, is the Definition of Done: tests pass, no regressions, behavior verified at runtime, docs updated. See `references/shared/definition-of-done.md`. It complements each task's acceptance criteria rather than replacing them.

## Failure Modes to Avoid

These are the subtle errors that look like productivity but create problems:

1. Making wrong assumptions without checking
2. Not managing your own confusion — plowing ahead when lost
3. Not surfacing inconsistencies you notice
4. Not presenting tradeoffs on non-obvious decisions
5. Being sycophantic ("Of course!") to approaches with clear problems
6. Overcomplicating code and APIs
7. Modifying code or comments orthogonal to the task
8. Removing things you don't fully understand
9. Building without a spec because "it's obvious"
10. Skipping verification because "it looks right"

## Skill Rules

1. **Check for an applicable skill before starting work.** Skills encode processes that prevent common mistakes.

2. **Skills are workflows, not suggestions.** Follow the steps in order. Don't skip verification steps.

3. **Multiple skills can apply.** A feature implementation might involve `spec-driven-development` → `planning-and-task-breakdown` → `incremental-implementation` → `test-driven-development` → `code-review-and-quality` → `code-simplification` → `git-workflow-and-versioning` → `documentation-and-adrs` in sequence. Add enabled optional skills such as `interview-me`, `constraint-driven-development`, `observability-and-instrumentation`, `deprecation-and-migration`, or `shipping-and-launch` when they are enabled and relevant.

4. **When in doubt, start with a spec.** If the task is non-trivial and there's no spec, begin with `spec-driven-development`.

## Lifecycle Sequence

For a complete feature, the typical core sequence is:

```
1. spec-driven-development     → Define what we're building
2. planning-and-task-breakdown → Break into verifiable chunks
3. incremental-implementation  → Build slice by slice
4. test-driven-development     → Prove each slice works
5. code-review-and-quality     → Review before merge
6. git-workflow-and-versioning → Clean commit history
```

When optional skills are enabled via `/setup-flow`, add them at the matching phase: `interview-me`/`idea-refine` before spec, `constraint-driven-development` before planning, `context-engineering`/`source-driven-development`/`doubt-driven-development` alongside build, `code-simplification`/`security-and-hardening`/`performance-optimization`/`accessibility-engineering` during review, `documentation-and-adrs`/`observability-and-instrumentation` around docs/ship, and `ci-cd-and-automation`/`deprecation-and-migration`/`shipping-and-launch` at ship.

Not every task needs every skill. A bug fix might only need: `debugging-and-error-recovery` → `test-driven-development` → `code-review-and-quality`.

## Quick Reference

Active skills in this kit by default (core):

| Phase | Skill | One-Line Summary |
|-------|-------|-----------------|
| Define | spec-driven-development | Requirements and acceptance criteria before code |
| Plan | planning-and-task-breakdown | Decompose into small, verifiable tasks |
| Build | incremental-implementation | Thin vertical slices, test each before expanding |
| Verify | test-driven-development | Failing test first, then make it pass |
| Verify | debugging-and-error-recovery | Reproduce → localize → fix → guard |
| Review | code-review-and-quality | Five-axis review with quality gates |
| Ship | git-workflow-and-versioning | Atomic commits, clean history |
| Meta | using-agent-skills | Discover and apply the right skill |

Disabled by default in this kit — enable via `/setup-flow` when needed:

| Phase | Skill | One-Line Summary |
|-------|-------|-----------------|
| Define | interview-me | Surface what the user actually wants before any plan, spec, or code exists |
| Define | idea-refine | Refine ideas through structured divergent and convergent thinking |
| Define | constraint-driven-development | Define the project's quality bar in CONSTRAINTS.md and guard against weakening it |
| Build | api-and-interface-design | Stable interfaces with clear contracts |
| Build | code-simplification | Preserve behavior while reducing unnecessary complexity |
| Build | context-engineering | Right context at the right time |
| Build | documentation-and-adrs | Document the why, not just the what |
| Build | doubt-driven-development | Adversarial fresh-context review of every non-trivial decision |
| Build | frontend-ui-engineering | Production-quality UI with accessibility |
| Build | source-driven-development | Verify against official docs before implementing |
| Verify | browser-testing-with-devtools | Chrome DevTools MCP for runtime verification |
| Review | accessibility-engineering | Audit an existing interface for WCAG 2.2 AA and remediate the violations found |
| Review | security-and-hardening | OWASP prevention, input validation, least privilege |
| Review | performance-optimization | Measure first, optimize only what matters |
| Ship | ci-cd-and-automation | Automated quality gates on every change |
| Ship | deprecation-and-migration | Remove old systems and migrate users safely |
| Ship | observability-and-instrumentation | Structured logs, RED metrics, traces, symptom-based alerts |
| Ship | shipping-and-launch | Pre-launch checklist, monitoring, rollback plan |
