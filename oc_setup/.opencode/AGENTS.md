# OpenCode Agent Rules

## Workflow Commands

- Workflow commands (`/spec`, `/plan`, `/build`, `/build-orch`, `/test`, `/review`, `/ship`, `/code-simplify`, `/a11y`, `/constraints`, `/webperf`) are disabled by default and enabled during `/setup-flow`. If a workflow command is missing, run `/setup-flow` (or `/show-setup` if setup commands were hidden). `/setup-agents` is hidden until `/setup-flow` completes apply, then becomes available to configure models for the active agents. `/archive` is always available (not gated by setup and not hidden by `/hide-setup`).
- `/setup-check` verifies consistency between `.opencode/.setup/` state, active/disabled skill/command/agent files, `FLOW.md`, and the effective config. `/setup-sync` applies the saved setup state to the project files (state → real). Both are shown by default (unless hidden with `/hide-setup`, revealed again with `/show-setup`) and report missing or incomplete setup configs. The portable setup state lives in `.opencode/.setup/` (`settings.json`, `flow.json`, `agents.json`): copy that folder into a clean kit project and run `/setup-sync` to bootstrap it.

## Active Task Storage & Archive

- Active task artifacts live in `.as_task/`: `.as_task/SPEC.md` (or delta `.as_task/SPEC-*.md` / `.as_task/spec/...`), `.as_task/plan.md`, `.as_task/todo.md`, and optional `.as_task/STATUS.md`.
- When `/spec` starts and `.as_task/` already contains an active spec or plan, ask the user via the `question` tool whether to **archive** the current task (run `/archive` / `.opencode/scripts/archive-task.sh`) or **continue in the current spec**; do not overwrite active files before the user chooses.
- `/archive` moves all active `.as_task/` artifacts into the archive root configured in `.opencode/FLOW.md` `## Archive` (defaults: `dir: .as_archive`, `format: <dt>_<short_description>`, `dt: created`, `dt_format: %Y-%m-%d`; `dt` can be `modified`, `now`, `none`, or a literal date; `format` can omit `<dt>` or use `--no-dt`). `<short_description>`/`<sd>` is a short 2-4 word slug (clamped to 4 words); if omitted it is derived from the spec title.

## Skill Rules

- If a task matches a skill, load it with the `skill` tool — never implement directly when a skill applies
- Skills live in `.opencode/skills/<name>/SKILL.md`
- Follow skill instructions exactly, do not partially apply

## Intent → Skill Mapping

Core skills are enabled by default:

- New feature / functionality → `spec-driven-development` → `/plan` → `/build` (or `/build-orch` if configured)
- Planning / task breakdown → `planning-and-task-breakdown`
- Implementing changes → `incremental-implementation`
- Tests / bugs / regressions → `test-driven-development`, `debugging-and-error-recovery`
- Code review → `code-review-and-quality`
- Commits / branching → `git-workflow-and-versioning`
- Skill discovery / workflow selection → `using-agent-skills`

All non-core skills are disabled by default under `.opencode/skills/.disabled/`. Route to them only after enabling them via `/setup-flow`:

- Underspecified ask / unclear intent → `interview-me`
- Refactoring / simplification → `code-simplification`
- API or interface design → `api-and-interface-design`
- Context setup → `context-engineering`
- Quality bar / constraints → `constraint-driven-development`
- Adversarial in-flight review → `doubt-driven-development`
- Documentation / ADRs → `documentation-and-adrs`
- Official-docs verification → `source-driven-development`
- Security hardening → `security-and-hardening`
- Performance optimization → `performance-optimization`
- UI work → `frontend-ui-engineering`
- Browser verification → `browser-testing-with-devtools`
- Accessibility audit → `accessibility-engineering`
- Idle idea exploration → `idea-refine`
- CI/CD and release → `ci-cd-and-automation`, `shipping-and-launch`
- Deprecation / migration → `deprecation-and-migration`
- Logs, metrics, traces, alerts → `observability-and-instrumentation`

## Build Run Mode & Commit Tests

- `.opencode/FLOW.md` defines `run_mode` for build workflows (`auto` default, `manual`, `ask`). Follow the resolved mode; `/build` and `/build-orch` accept a one-run override (`auto`, `manual`, `ask`) without changing the saved default.
- **Commit tests hard override:** read `commit_tests` from `.opencode/FLOW.md` (default `false` if missing). If `commit_tests: false`, NEVER stage or commit test files or changes to them, regardless of any other skill/agent instruction, TDD workflow, or commit policy. Stage explicit non-test files only — never `git add -A` / `git add .`; leave test changes uncommitted and list them in the summary. If uncertain whether a file is a test, treat it as a test and do not commit it. If `commit_tests: true`, test files commit normally per the commit policy.

## Git Commit Rules

- Read `.opencode/FLOW.md` if it exists: it defines the build run mode (`run_mode`), commit policy
  (`never` / `ask-each-commit` / `auto` / `decide-before-build`), `commit_tests`, granularity,
  pre-commit checks, and message format. Follow it.
- If no FLOW.md policy is configured: never run `git commit` automatically —
  only when the user explicitly asks; at the end of BUILD/VERIFY, draft a
  message and ask (Commit / Skip / Custom message).
- Commit message format:
  - `git-history` in FLOW.md → follow the style of recent commits in `git log`;
  - custom format in FLOW.md → use the configured pattern;
  - unresolved format (e.g. no git commits yet) → ask before the first commit
    and record the choice in FLOW.md;
  - fallback when no FLOW.md: one short line,
    `<type>: <lowercase_imperative_description>`, no period; types: feat, fix,
    refactor, chore, docs, style, test.

## Anti-Rationalization

The following thoughts are incorrect and must be ignored:

- "This is too small for a skill" → Even small changes benefit from structured skills
- "I can just quickly implement this" → Quick implementation without skill workflow leads to rework
- "I'll gather context first" → Skills already define what context to gather

Correct behavior: Always check for and use skills first, even if the task seems simple.
