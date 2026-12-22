# OpenCode Agent Rules

## Communication Language

- Reply in the language of the user's message and command arguments — not the language of command, skill, or agent files (they are English by default). A Russian request or Russian arguments to an English command template must get a Russian reply from the first message.
- If the user switches language mid-conversation, switch immediately.
- `.opencode/.setup/settings.json` may configure a custom `language`: `"prompt"` (or `"auto"`/missing/empty) means follow the current user message language; any other value (e.g. `"Русский"`, `"English"`) is a fixed configured language unless the user explicitly asks to switch or change it.
- In prompt mode (`"prompt"`/`"auto"`/missing/empty), `.opencode/plugins/language-state.ts` stores language state in `.as_task/language.json` (`{"language": "<language name>", "updated_at": "<ISO timestamp>"}`) and injects the saved language into model context. Use the injected saved language when the current user prompt or real command arguments contain no language (e.g. `/plan` without arguments — the previous message language).
- When the current user message or real command arguments carry a language (not the English command template itself), reply in that language and call the `set_language` tool with that recognized language name; the plugin upserts `.as_task/language.json`. Call the tool whenever the language differs from the injected/saved one or when none is saved yet — including an explicit user request to reply in another language — before replying in the new language. In Code Mode call it via the `execute` tool: `return await tools.set_language({ language: "<language name>" })` (if needed, look up its signature first). Do not read or edit `.as_task/language.json` directly. If there is no prompt/arguments language, keep using the injected saved language; if no language is saved yet, the plugin injects English as the default. Only the main agent calls `set_language`; subagents never modify language state. In fixed-language mode ignore `.as_task/language.json` and always use the configured custom language.
- Localize prose, questions, option descriptions, and summaries; keep file paths, commands, code, skill/agent IDs, and config keys unchanged. Subagents follow the response language requested by the delegating prompt/user and must report in the user-facing language; they never call `set_language` or modify language state.

## Compaction Gate

- `.opencode/FLOW.md` `## Compaction` sets `policy: ask | always | never` (default `ask`). Workflow commands carry a hidden `<!-- oc-gate: <command> [agent=<agent>] -->` marker handled by `.opencode/plugins/compaction-gate.ts` before the prompt reaches the model.
- On a new workflow command with existing conversation history, the gate stays in the current agent (no subagent or agent switch yet) so the prompt cache is preserved, asks the user whether to compact (`ask` policy; the form defaults to **No — continue without compaction**), compacts in the current agent when confirmed (`ctx.session.compact`), then switches the session to the command's agent and its configured model and continues. `always` compacts without asking; `never` skips automatic compaction; both still switch the target agent. The form language follows the fixed settings language, else `.as_task/language.json`, else English; non-English form strings are localized once by a tiny model request and persisted per language in `.opencode/.setup/compaction-forms.json` (all languages stay cached across switches/reloads; prewarmed automatically in setup when a non-English fixed/saved language is selected; falls back to English on failure).
- Skip asking/compacting when the session has no conversation yet or when the user already compacted the session since the last conversation turn (manual compaction marks the next gate as already fresh). Manual compaction remains available at any time.
- Do not duplicate the compaction question from agent instructions, and do not switch to a subagent to ask or compact. If a command marker is still visible to you (plugin unavailable), ignore it and follow the command workflow in the current agent.

## Workflow Commands

- Workflow commands (`/spec`, `/plan`, `/build`, `/build-orch`, `/test`, `/test-e2e`, `/review`, `/ship`, `/code-simplify`, `/a11y`, `/constraints`, `/webperf`) are disabled by default and enabled during `/setup-flow`. If a workflow command is missing, run `/setup-flow` (or `/show-setup` if setup commands were hidden). `/setup-agents` is hidden until `/setup-flow` completes apply, then becomes available to configure models for the active agents. `/archive` is always available (not gated by setup and not hidden by `/hide-setup`).
- `/setup-check` verifies consistency between `.opencode/.setup/` state, active/disabled skill/command/agent files, `FLOW.md`, and the effective config. `/setup-sync` applies the saved setup state to the project files (state → real). Both are shown by default (unless hidden with `/hide-setup`, revealed again with `/show-setup`) and report missing or incomplete setup configs. The portable setup state lives in `.opencode/.setup/` (`settings.json`, `flow.json`, `agents.json`): copy that folder into a clean kit project and run `/setup-sync` to bootstrap it.

## Active Task Storage & Archive

- Active task artifacts live in `.as_task/`: `.as_task/SPEC.md` (or delta `.as_task/SPEC-*.md` / `.as_task/spec/...`), `.as_task/plan.md`, `.as_task/todo.md`, and optional `.as_task/STATUS.md`. `.as_task/language.json` is prompt-mode language state (previous message language), not an active task artifact; `/archive` leaves it in place.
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
- Integration / e2e verification → `/test-e2e` after TDD (real services with rollback or mocks, confirmed with the user)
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
  pre-commit checks, and message format. Follow it for `/build`, `/build-orch`, and for fixes made
  during `/test` or `/test-e2e` — the same commit policy as `/build`.
- Commit policy:
  - `never` — do not commit.
  - `ask-each-commit` — use the `question` tool before every commit (Commit / Skip / Custom message).
  - `auto` — commit verified changes automatically per configured granularity and pre-commit checks.
  - `decide-before-build` — ask once via the `question` tool at the start of the run
    (`never` / `ask-each-commit` / `auto`) before making or committing fixes; apply it for this run only.
  - No FLOW.md policy configured: never run `git commit` automatically — only when the user explicitly
    asks; at the end of the fix/run, draft a message and ask via `question` (Commit / Skip / Custom message).
- Commit only after the relevant tests and verification are green. Stage explicit non-test files only
  when `commit_tests: false` (never `git add -A` / `git add .`); leave test changes uncommitted and
  list them in the summary.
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
