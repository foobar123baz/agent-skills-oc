# OpenCode Agent Rules

## Skill Rules

- If a task matches a skill, load it with the `skill` tool — never implement directly when a skill applies
- Skills live in `.opencode/skills/<name>/SKILL.md`
- Follow skill instructions exactly, do not partially apply

## Intent → Skill Mapping

When the user's intent is clear, map it to the right skill immediately:

- New feature / functionality → `spec-driven-development` → `/plan` → `/build` (or `/build-orch` if configured)
- Planning / task breakdown → `planning-and-task-breakdown`
- Bug / failure / unexpected behavior → `debugging-and-error-recovery`
- Code review → `code-review-and-quality`
- Refactoring / simplification → `code-simplification`
- API or interface design → `api-and-interface-design`

Only route to skills that are enabled (not stored under `.opencode/skills/.disabled/`). When enabled via `/setup-flow`, also map:

- Underspecified ask / unclear intent → `interview-me`
- Setting up or enforcing a quality bar → `constraint-driven-development`
- UI work → `frontend-ui-engineering`
- Accessibility audit / a11y review → `accessibility-engineering`
- Adding logs, metrics, traces, or alerts → `observability-and-instrumentation`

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
