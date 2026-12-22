---
description: Interactively configure roles, skills, build workflow, commands, compaction, archive, and commit policy from OpenCode state
---

Configure this project's workflow interactively.

User arguments (may be empty): $ARGUMENTS

Interpret `$ARGUMENTS` as inline preferences (roles, groups, skills, build mode,
run mode, commit policy, commit_tests, format, language, archive dir/format/dt,
compaction policy `ask`/`always`/`never`).
Use them to pre-fill answers and skip
questions that are already unambiguous. For language: default to the prompt
language (follow the language of the user's message/arguments and switch when
they switch). If `$ARGUMENTS` explicitly names a language, save that as a custom
language; otherwise use the saved language from `settings.json` if present, or
default to `"prompt"`. For compaction: if `$ARGUMENTS` explicitly names a policy
(e.g. `compaction=ask`, `compaction always`, `no compaction`), use it; otherwise
use the saved `compaction.policy` or default to `"ask"`.
If arguments are ambiguous, ask a clarifying question via `question`.

### Parsing role/group arguments

Recognize role names case-insensitively and map each to its group and canonical
role name, e.g.:

- `backend` → Developer / Backend
- `frontend` → Developer / Frontend (backend + frontend = fullstack)
- `mobile` → Developer / Mobile
- `system` → Developer / System
- `data/ml` or `ml` or `data` → Developer / Data/ML
- `qa automation` / `qa auto` → QA / QA Automation
- `manual qa` / `qa manual` → QA / Manual QA
- `devops`, `sre`, `infra` → DevOps / Infra/SRE
- `ci/cd`, `release` → DevOps / CI/CD & Release
- `cloud`, `platform` → DevOps / Cloud/Platform
- `analyst`, `system analyst`, `business analyst` → Analyst / System/Business Analyst
- `data analyst` → Analyst / Data Analyst
- `product analyst` → Analyst / Product Analyst

Support separators like `+`, `,`, `and`, or spaces between roles (e.g.
`/setup-flow backend + frontend` selects Backend and Frontend in Developer).

- For initial/incomplete setup: prefill `roles` from the arguments, derive the
  groups automatically, skip the group/role questions in Step 2 when the role
  list is unambiguous, show the selected roles, and continue with the remaining
  stages.
- For a completed setup: if the arguments contain only role/group names (e.g.
  `/setup-flow backend + frontend`), treat it as
  `Reconfigure something separately → Roles`, replace the selected roles with
  the parsed list, update state + FLOW.md, and return to the configured menu
  loop. If other settings are also present in the arguments, run those
  categories too.
- If role words are ambiguous/not recognized, ask a clarifying question instead
  of guessing.

Use the `question` tool for every question — never ask questions as plain text.
Do not modify project files until the user finishes answering the current stage.

## Setup state (`.opencode/.setup/`)

Language is stored separately in `.opencode/.setup/settings.json`:

```json
{
  "language": "prompt",
  "updated_at": "ISO timestamp"
}
```

`"prompt"` (or `"auto"`/missing/empty) means follow the language of the user's
message/command arguments and switch whenever the user switches language. Any
other value (e.g. `"English"`, `"Русский"`) is a custom fixed language.

Workflow answers are persisted in `.opencode/.setup/flow.json`:

```json
{
  "started_at": "ISO timestamp",
  "updated_at": "ISO timestamp",
  "steps": {
    "roles": false,
    "skills": false,
    "build": false,
    "commands": false,
    "compaction": false,
    "commit": false,
    "apply": false
  },
  "roles": {
    "groups": ["Developer", "QA"],
    "roles": ["Backend", "Frontend", "Mobile", "Manual QA", "QA Automation"],
    "roles_by_group": {
      "Developer": ["Backend", "Frontend", "Mobile"],
      "QA": ["Manual QA", "QA Automation"]
    }
  },
  "skills": {
    "enabled_core": [],
    "disabled_core": [],
    "enabled_non_core": [],
    "disabled_non_core": []
  },
  "build": { "mode": "both | build | build-orch", "run_mode": "auto" },
  "commands": {
    "enabled": ["/spec", "/plan", "/build", "/test", "/test-e2e", "/review", "/ship"],
    "disabled": ["/build-orch", "/code-simplify", "/constraints", "/a11y", "/webperf"]
  },
  "compaction": {
    "policy": "ask | always | never"
  },
  "commit": {
    "policy": "never | ask-each-commit | auto | decide-before-build",
    "granularity": "task | phase",
    "require_checks": true,
    "commit_tests": false,
    "format": "git-history | custom",
    "format_pattern": "",
    "format_unresolved": false,
    "format_notes": ""
  },
  "archive": {
    "dir": ".as_archive",
    "format": "<dt>_<short_description>",
    "dt": "created",
    "dt_format": "%Y-%m-%d"
  }
}
```

- Create `.opencode/.setup/` if missing. Never delete anything from
  `.opencode/.setup/` and never delete state files — they record whether initial
  setup was completed and let an interrupted questionnaire resume.
- Save `flow.json` after EVERY completed stage (roles, skills, build, commands,
  compaction, commit, apply), using `started_at` on first write and updating `updated_at`.
- Save `settings.json` whenever the language is chosen or changed.
- Never store secrets in state files.
- Legacy files may have `language` inside `flow.json`; if `settings.json` is
  missing, migrate that value into `settings.json` and use it.
- When loading an existing `flow.json`, fill missing fields with defaults in
  memory and persist them on the next save: `build.run_mode` defaults to `auto`;
  `commit.commit_tests` defaults to `false`; `archive` defaults to
  `{ "dir": ".as_archive", "format": "<dt>_<short_description>", "dt": "created", "dt_format": "%Y-%m-%d" }`;
  `commands.enabled` /
  `commands.disabled` default to the actual workflow command files in
  `.opencode/commands/` and `.opencode/.disabled/commands/` (excluding setup
  commands); missing `steps.commands` defaults to `true` only when
  `steps.apply === true` (already-configured projects), otherwise `false`;
  `compaction.policy` defaults to `ask`, and missing `steps.compaction` defaults
  to `true` only when `steps.apply === true`, otherwise `false`.
  Never delete state files or reset existing fields. Existing skill arrays may
  lack newly shipped skills: treat those as new/unconfigured (see Step 3) and
  preserve old values.
- Workflow commands are shipped disabled by default; setup commands
  (`/setup-flow`, `/setup-check`, `/setup-sync`, and `/hide-setup`/`/show-setup`)
  are shown by default and toggled together by `/hide-setup` / `/show-setup`.
  `/setup-agents` is hidden until `/setup-flow` completes apply, then enabled
  for configuring models of the active agents. `/archive` is always available
  and is not toggled by the Commands stage or `/hide-setup`.
  `commands.enabled` and `commands.disabled` track all workflow commands
  (`/spec`, `/plan`, `/build`, `/build-orch`, `/test`, `/test-e2e`, `/review`,
  `/ship`, `/code-simplify`, `/a11y`, `/constraints`, `/webperf`).
  Existing `flow.json` files that lack the newly shipped `/test-e2e` command
  entirely treat it as new/unconfigured and default it to enabled; preserve
  an explicit enabled/disabled choice once saved.
- `.opencode/.setup/` is the portable setup state folder (`settings.json`,
  `flow.json`, `agents.json`). Copying it into a clean project with the kit and
  running `/setup-sync` applies the saved roles, skills, build mode, commands,
  active agents, `FLOW.md`, and effective `opencode.json`.
- `build.run_mode` accepts `auto`, `manual`, or `ask` and applies to all build
  workflows (`/build`, `/build auto`, `/build-orch`). `compaction.policy`
  accepts `ask`, `always`, or `never` and controls the compaction gate handled
  by `.opencode/plugins/compaction-gate.ts` before workflow commands
  (`ask` = ask in the current agent before switching, preserving prompt cache;
  `always` = compact automatically; `never` = switch without compaction).
  `commit.commit_tests` is boolean (`false | true`) and is a hard override for
  staging/committing tests.
- Primary setup is considered completed when `flow.json` has
  `steps.apply === true` (and `.opencode/FLOW.md` exists).

## Step 0 — Language (default: prompt language)

Language behavior:

- Default `"prompt"`: reply in the language of the user's message/command
  arguments and switch whenever the user switches language. Do not infer the
  response language from the English command/template text. Language state is
  managed by `.opencode/plugins/language-state.ts` in `.as_task/language.json`:
  OpenCode injects the saved language into model context for prompt-less
  commands (e.g. `/spec` or `/plan` without arguments — previous message
  language; English if no language is saved yet), and agents call the
  `set_language` tool with the recognized language when the current message or
  real arguments carry one (the plugin upserts the file).
- Custom value (e.g. `"English"`, `"Русский"`): use that fixed language for
  setup questions, option descriptions, summaries, and replies unless the user
  explicitly asks to switch or change it; ignore `.as_task/language.json`.
  Non-English custom/saved languages pre-generate the compaction form variants
  into `.opencode/.setup/compaction-forms.json` automatically; all generated
  languages stay cached in the project.

Read `.opencode/.setup/settings.json` (migrate a legacy `language` from
`flow.json` if missing):

- If `$ARGUMENTS` explicitly names or requests a language: use that as a custom
  language, save/update `.opencode/.setup/settings.json`, and do NOT ask.
- Else if `settings.json` has a saved `language`: use it (`"prompt"`/`"auto"`
  follows the current user message language; any other value is fixed) and do
  NOT ask.
- Else: default to `"prompt"`, create `.opencode/.setup/` if needed and save
  `{ "language": "prompt", "updated_at": "..." }` to `settings.json`. Do NOT
  ask a language question by default.

To change the language later, `Reconfigure something separately → Language` asks
via `question`:

- `Prompt language (Recommended)` — `Follow the language of my messages and switch when I switch`
- `English` — `Use English for setup communication`
- Custom languages are entered through the automatic free-form
  `Type your own answer` option; do not add a separate "Other language" option.

Save `{ "language": "<prompt | chosen custom language>", "updated_at": "..." }`
to `settings.json`. Use the resolved language for questions, option
descriptions, summaries, and replies. Keep file paths, commands, skill/agent
IDs, and config keys unchanged.

## Step 1 — Load state, show what is configured, and choose the menu

Read `.opencode/.setup/settings.json`, `.opencode/.setup/flow.json` (if it
exists), and `.opencode/FLOW.md` (if it exists). Also inspect actual directories:

- `.opencode/skills/` and `.opencode/skills/.disabled/`
- `.opencode/commands/` and `.opencode/.disabled/commands/`
- `.opencode/agents/` and `.opencode/.disabled/agents/`

Show a compact summary of already saved/configured values: roles,
enabled/disabled skills, build mode/run mode, enabled/disabled commands,
compaction policy, commit policy/format/commit_tests, language.

### If state exists with pending stages (`steps.apply` not all true)

Ask via `question`:

- `Continue from next incomplete stage (Recommended)`
- `Start from roles`
- `Start from skills`
- `Start from build`
- `Start from commands`
- `Start from compaction`
- `Start from commit`
- `Start from apply`
- `Start over — clear saved answers` (overwrites state file, never deletes it)
- `Cancel`

Starting from a stage marks that stage and all later stages `false` (earlier
stages and saved answers kept as defaults until overwritten). Run the relevant
stages in order; after setup completes, go to the configured menu below.

### If state is complete (or setup just completed): configured menu loop

Show a clear message that everything is already configured, then repeat the
menu until the user chooses `Done` or dismisses/cancels:

1. Ask via `question`:
   - `Reconfigure everything from scratch`
   - `Reconfigure something separately`
   - `Done — exit`
2. `Reconfigure everything from scratch`:
   - reset all answers/stages in `flow.json` (overwrite the file, never delete
     it; keep `settings.json` language) and run Steps 2–8 in order;
   - after applying, return to this configured menu loop with the updated
     summary.
3. `Reconfigure something separately`:
   - ask which category via `question`:
     - `Language`
     - `Roles`
     - `Role-specific skills`
     - `Core skills`
     - `Build workflow`
     - `Commands`
     - `Compaction`
     - `Commit policy`
     - `Archive`
     - `Back to menu` / `Cancel`
   - run only that category, save state, update FLOW.md/config instructions
     (backup on first write in this run), run
     `node .opencode/scripts/setup-state.js check` (same as `/setup-check`) and
     show any warning, then return to this configured menu loop (show updated
     summary). Repeat until `Done`/cancel.
   - Category mapping:
     - `Language` → ask via `question` for `Prompt language (Recommended)` / `English` / free-form custom language, save `settings.json` using the same rules as Step 0;
     - `Roles` → Step 2, update roles in state and FLOW.md; sync the `/webperf`
       companion assets based on the updated roles (see "Companion assets" in
       Step 3); leave skills as-is (user can separately adjust skills afterwards);
     - `Role-specific skills` → Step 3 non-core customization using current
       roles; update skill dirs, companion assets, state, FLOW.md;
     - `Core skills` → Step 3 core customization; update skill dirs, companion
       assets, state, FLOW.md;
     - `Build workflow` → Step 4; move files/update state/FLOW.md (mode and run
       mode);
     - `Commands` → Step 5; toggle workflow commands, update state/FLOW.md;
     - `Compaction` → Step 6; ask for the compaction policy, update state and
       FLOW.md (`## Compaction`), and mention that `.opencode/plugins/compaction-gate.ts`
       handles the gate before workflow commands;
     - `Commit policy` → Step 7; update state/FLOW.md/config (including
       `commit_tests`);
     - `Archive` → ask via `question` for `archive.dir` (default `.as_archive`),
       `archive.format` (default `<dt>_<short_description>`), `archive.dt`
       (`created` default, `modified`, `now`, `none`, or literal date), and
       `archive.dt_format` (default `%Y-%m-%d`); save them in `flow.json` and
       regenerate FLOW.md. Mention that `/archive` CLI flags override these
       defaults for a single run.
4. `Done — exit`: stop, no further changes.

### If no state file exists but `.opencode/FLOW.md` exists

Show current FLOW.md summary; offer `Start from roles`, `Start from skills`,
`Start from build`, `Start from commands`, `Start from compaction`, `Start from commit`, `Start from apply`, `Cancel`; create
`flow.json` once the first stage is completed; when done, go to the configured
menu loop.

### If neither state nor FLOW.md exists

Initial setup: run Steps 2–8 in order, print summary, and finish.

## Step 2 — Stage `roles`

Ask one group question with `multiple: true`:

- header: `Представьтесь` (localize to the resolved language; in English: `Introduce yourself`)
- question: `К какой группе относитесь? Можно выбрать несколько. От выбора группы зависит подбор скиллов.` (localize; in English: `Which group do you belong to? You can select several. Your group choice determines the skill set.`)
- options (only these four groups):

| Group | Roles available for selection |
|---|---|
| `Developer` | Backend, Frontend, Mobile, System, Data/ML |
| `QA` | Manual QA, QA Automation |
| `DevOps` | Infra/SRE, CI/CD & Release, Cloud/Platform |
| `Analyst` | System/Business Analyst, Data Analyst, Product Analyst |

- Do not offer an `Other roles` option.
- Selecting a group does NOT include all roles automatically: for each selected
  group ask a follow-up `question` with `multiple: true`:
  - header: e.g. `Developer roles` / `QA roles` (localized)
  - question: e.g. `Which Developer roles apply? Select all that apply.` (localized)
  - options: the roles listed for that group above.
- Require at least one role per selected group; if none selected, ask again.
- Backend + Frontend together = fullstack; no separate Fullstack option.
- If the user types a custom role via the free-form answer, treat it as a custom
  role (`context-engineering`, `doubt-driven-development`,
  `source-driven-development`, `interview-me` + core).
- If user selects no group, ask again.

Save `roles.groups`, `roles.roles`, `roles.roles_by_group`; set
`steps.roles = true`; save `.opencode/.setup/flow.json`.

Then sync the `/webperf` companion assets based on the selected roles (see
"Companion assets" in Step 3): enable `web-performance-auditor` and `/webperf`
when roles include `Frontend`, `Mobile`, `Manual QA`, or `QA Automation`;
otherwise move them back to `.opencode/.disabled/` only if role eligibility
actually changed. If the user explicitly toggled commands in the Commands stage,
preserve those command choices when only roles are reconfigured. Do not change
other skill directories when only roles are being reconfigured. Update
`commands.enabled` / `commands.disabled` to match the resulting command files.
If the active agent set changed (for example `web-performance-auditor` was
enabled or disabled), remind the user to rerun `/setup-agents`.

## Step 3 — Stage `skills`

Inspect actual skill directories to know current enabled/disabled state.

**Core skills** (recommended to keep enabled):
`using-agent-skills`, `spec-driven-development`,
`planning-and-task-breakdown`, `incremental-implementation`,
`test-driven-development`, `debugging-and-error-recovery`,
`code-review-and-quality`, `git-workflow-and-versioning`.

**Recommended non-core skills** (union across selected roles; deduplicated):

- `Backend`: `api-and-interface-design`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Frontend`: `accessibility-engineering`, `api-and-interface-design`,
  `browser-testing-with-devtools`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `frontend-ui-engineering`, `interview-me`, `performance-optimization`,
  `security-and-hardening`, `source-driven-development`
- `Mobile`: `accessibility-engineering`, `api-and-interface-design`,
  `code-simplification`, `constraint-driven-development`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `frontend-ui-engineering`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `System`: `code-simplification`, `constraint-driven-development`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Data/ML`: `api-and-interface-design`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `observability-and-instrumentation`, `interview-me`, `performance-optimization`,
  `security-and-hardening`, `source-driven-development`
- `Manual QA`: `accessibility-engineering`,
  `browser-testing-with-devtools`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`
- `QA Automation`: `accessibility-engineering`,
  `api-and-interface-design`, `browser-testing-with-devtools`,
  `ci-cd-and-automation`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `Infra/SRE`: `ci-cd-and-automation`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `CI/CD & Release`: `ci-cd-and-automation`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `Cloud/Platform`: `api-and-interface-design`,
  `ci-cd-and-automation`, `code-simplification`,
  `constraint-driven-development`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `observability-and-instrumentation`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `System/Business Analyst`: `api-and-interface-design`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `idea-refine`, `interview-me`,
  `source-driven-development`
- `Data Analyst`: `code-simplification`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`, `idea-refine`,
  `interview-me`, `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Product Analyst`: `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `idea-refine`, `interview-me`,
  `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- custom free-form role: `context-engineering`,
  `doubt-driven-development`, `source-driven-development`, `interview-me` (plus core)
All other non-core skills are recommended disabled. Core skills are enabled by
default; all 18 non-core skills start in `.opencode/skills/.disabled/` and are
enabled through this stage when recommended for the selected roles (or via
customization). `interview-me` is recommended for every role and custom role.
If an existing `flow.json` lacks new skill IDs in its enabled/disabled arrays,
show them as new/unconfigured with their recommended status, preserve old
arrays, and record final status only after the user accepts/applies or
customizes.

Before showing the table, display the skills location so the user can read more
details: `.opencode/skills/<id>/SKILL.md` (and for disabled skills
`.opencode/skills/.disabled/<id>/SKILL.md`).

Build the proposed full table of all 26 skills and show it to the user. Read
each skill's `SKILL.md` frontmatter `description` and include a **short
one-line description** for every skill in the table, alongside status and reason
(core / role / not needed). Example columns:

| Skill | Short description | Proposed | Reason |
|---|---|---|---|

Ask via `question`:

1. `Accept recommended skill set (Recommended)`
2. `Customize role-specific skills`
3. `Customize core skills`
4. `Cancel — keep current skills`

- **Customize role-specific skills:** ask all 18 non-core skills in one
  `question` call (`questions` array). For every skill include its short
  description in the question text or option description, with options `Enable`
  and `Disable` (recommended choice first and marked in description). Headers =
  skill IDs.
- **Customize core skills:** ask all 8 core skills in one `question` call with
  `Enable (Recommended)` / `Disable`, include each skill's short description in
  the question/option description, and add a warning in the Disable description
  that commands/workflows in `AGENTS.md` may depend on it. If any core skill is
  disabled, show a short warning listing affected commands/rules and ask for
  confirmation before applying.

Apply skill changes by moving directories:

- enable: `mv .opencode/skills/.disabled/<name> .opencode/skills/<name>`
- disable: `mv .opencode/skills/<name> .opencode/skills/.disabled/<name>`

Create `.opencode/skills/.disabled/` if needed. Never move or delete the
`.disabled` directory itself. If a skill is missing, report it instead of
silently skipping.

### Companion assets for new skills

After applying skill directory moves (and after Roles updates for `/webperf`),
sync the companion agent/command files. Use `.opencode/agents/` /
`.opencode/.disabled/agents/` and `.opencode/commands/` /
`.opencode/.disabled/commands/`; create `.opencode/.disabled/agents/` and
`.opencode/.disabled/commands/` if needed. Never move or delete the `.disabled`
directories themselves. If an expected file is missing, report it instead of
silently skipping.

- `accessibility-engineering`:
  - enabled (active under `.opencode/skills/`) → ensure
    `.opencode/.disabled/agents/accessibility-auditor.md` is moved to
    `.opencode/agents/accessibility-auditor.md` and
    `.opencode/.disabled/commands/a11y.md` is moved to
    `.opencode/commands/a11y.md` (if already active, leave them).
  - disabled (under `.opencode/skills/.disabled/`) → move
    `.opencode/agents/accessibility-auditor.md` to
    `.opencode/.disabled/agents/` and `.opencode/commands/a11y.md` to
    `.opencode/.disabled/commands/`.
- `constraint-driven-development`:
  - enabled → ensure `.opencode/commands/constraints.md` is active (move from
    `.opencode/.disabled/commands/constraints.md` if needed).
  - disabled → move `.opencode/commands/constraints.md` to
    `.opencode/.disabled/commands/`.
- `code-simplification`:
  - enabled → ensure `.opencode/commands/code-simplify.md` is active (move from
    `.opencode/.disabled/commands/code-simplify.md` if needed).
  - disabled → move `.opencode/commands/code-simplify.md` to
    `.opencode/.disabled/commands/`.
- `web-performance-auditor` + `/webperf`:
  - enabled when selected roles include any of `Frontend`, `Mobile`,
    `Manual QA`, `QA Automation` (from `roles.roles`): move
    `.opencode/.disabled/agents/web-performance-auditor.md` to
    `.opencode/agents/` and `.opencode/.disabled/commands/webperf.md` to
    `.opencode/commands/`.
  - otherwise move `.opencode/agents/web-performance-auditor.md` back to
    `.opencode/.disabled/agents/` and `.opencode/commands/webperf.md` back to
    `.opencode/.disabled/commands/`.
  - run this check after Roles updates and after Skills changes.
- Only move companion command files when the backing skill/role eligibility
  changes in this run; the Commands stage (Step 5) remains authoritative for
  explicit command toggles. Update `commands.enabled` / `commands.disabled` to
  match the resulting command files.
- If active agent files changed (`accessibility-auditor`,
  `web-performance-auditor`), remind the user to rerun `/setup-agents`.

Save `skills.enabled_core`, `skills.disabled_core`,
`skills.enabled_non_core`, `skills.disabled_non_core`; set `steps.skills = true`;
save `.opencode/.setup/flow.json` (include the new skills in the appropriate
enabled/disabled arrays after applying; never drop existing entries).

## Step 4 — Stage `build`

Ask two `question`s (can be sent in one `question` call with two questions):

1. **Build workflow** (`build.mode` — only controls which commands/agents are
   active; applies to both `/build` and `/build-orch`):
   - header: `Build workflow`
   - question: `Which build workflow should be active?`
   - options:
     - `Both — /build and /build-orch` (single-agent + orchestrated)
     - `Only /build — single-agent, no subagents`
     - `Only /build-orch — orchestrated with subagents`

2. **Build run mode** (`build.run_mode` — applies to ALL build workflows;
   default/recommended `auto`):
   - header: `Build run mode`
   - question: `How should build workflows continue between pending tasks?`
   - options:
     - `Auto — run all pending tasks without stopping between tasks (Recommended/default)` — stop only for blockers, high-risk/irreversible work, or spec ambiguity
     - `Manual — one task per invocation, then stop`
     - `Ask — after each completed task, use the question tool to ask whether to continue or stop`

Existing `flow.json` without `build.run_mode` defaults to `auto`; preserve all
other existing build fields and state files.

Apply build mode by moving files between active dirs and `.opencode/.disabled/` (outside
scanned `commands/` and `agents/` directories; create dirs as needed):

- Active command files: `.opencode/commands/build.md`,
  `.opencode/commands/build-orch.md`
- Active agents: `.opencode/agents/build-orch.md`,
  `.opencode/agents/build-reasoning.md`, `.opencode/agents/build-fast.md`
- Disabled command storage: `.opencode/.disabled/commands/`
- Disabled agent storage: `.opencode/.disabled/agents/`

Rules:

- `Both` — ensure `build.md`, `build-orch.md`, `build-orch`, `build-reasoning`,
  `build-fast` are active (move back from `.disabled` if present).
- `Only /build` — ensure `build.md` active; move `build-orch.md` command to
  `.opencode/.disabled/commands/`; move `build-orch.md`, `build-reasoning.md`,
  `build-fast.md` agents to `.opencode/.disabled/agents/`.
- `Only /build-orch` — ensure `build-orch.md` command and all 3 build agents
  active; move `build.md` command to `.opencode/.disabled/commands/`.

Save `build.mode` and `build.run_mode`; update `commands.enabled` /
`commands.disabled` to match the resulting build command files; set
`steps.build = true`; save `.opencode/.setup/flow.json`. If build agent files
changed (for example `Only /build` disables `build-orch`/`build-reasoning`/
`build-fast`), remind the user to rerun `/setup-agents`.

## Step 5 — Stage `commands`

Workflow commands are shipped disabled by default; setup commands
(`/setup-flow`, `/setup-check`, `/setup-sync`, `/hide-setup`/`/show-setup`) are
shown by default and toggled together by `/hide-setup` / `/show-setup`, and
`/setup-agents` becomes active when setup applies. `/archive` is always active
and is excluded from command toggling. Inspect the actual workflow command files
in `.opencode/commands/` and `.opencode/.disabled/commands/` (ignore setup
commands and `/archive`).

Compute the recommended set from the answers saved in Steps 2–4:

- Core workflow commands — recommended enabled for every role:
  `/spec`, `/plan`, `/test`, `/test-e2e`, `/review`, `/ship`.
- Build commands — controlled by `build.mode` from Step 4:
  - `both` → `/build` and `/build-orch` enabled
  - `build` → `/build` enabled, `/build-orch` disabled
  - `build-orch` → `/build-orch` enabled, `/build` disabled
- Skill/role companions:
  - `/code-simplify` — enabled when `code-simplification` skill is active
  - `/constraints` — enabled when `constraint-driven-development` skill is active
  - `/a11y` — enabled when `accessibility-engineering` skill is active
  - `/webperf` — enabled when roles include `Frontend`, `Mobile`, `Manual QA`,
    or `QA Automation`

Show a full table of all workflow commands (read the one-line `description`
from each command file) with columns `Command | Description | Proposed | Reason`.
Example:

| Command | Description | Proposed | Reason |
|---|---|---|---|

Ask via `question`:

1. `Accept recommended commands (Recommended)`
2. `Customize commands`
3. `Cancel — keep current commands`

- **Customize commands:** ask all customizable workflow commands in one
  `question` call (`questions` array) with `Enable` and `Disable` options
  (recommended choice first and marked in the description). Build commands
  (`/build`, `/build-orch`) are controlled by `Build workflow` and are not
  toggled here — include them in the table as `from Build workflow`. If the user
  enables a skill-backed command (`/code-simplify`, `/constraints`, `/a11y`)
  whose backing skill is disabled, enable that skill in the same pass (move its
  skill directory, update skill arrays and any companion agent) so the command
  is never active without its skill. If the user enables `/webperf`, also ensure
  `web-performance-auditor` agent is active; if the user disables `/webperf`,
  move that agent to `.opencode/.disabled/agents/`.
- **Cancel — keep current commands:** leave command files unchanged; record
  their current state in `commands.enabled` / `commands.disabled`; set
  `steps.commands = true`.

Apply command changes by moving files between `.opencode/commands/` and
`.opencode/.disabled/commands/` (create dirs as needed; never delete the
`.disabled` directory itself):

- enable: `mv .opencode/.disabled/commands/<name>.md .opencode/commands/<name>.md`
- disable: `mv .opencode/commands/<name>.md .opencode/.disabled/commands/<name>.md`

Workflow commands (all of them):
`/spec`, `/plan`, `/build`, `/build-orch`, `/test`, `/test-e2e`, `/review`,
`/ship`, `/code-simplify`, `/a11y`, `/constraints`, `/webperf`.
(`/archive` is always active and is not part of this toggle list.)

`/a11y` and `/constraints` are paired with their skills (see Companion assets in
Step 3); enabling them as described above also enables the skill/agent companion.
`/webperf` controls the `web-performance-auditor` agent companion as described
above.

Save `commands.enabled`, `commands.disabled`; set `steps.commands = true`; save
`.opencode/.setup/flow.json`.

## Step 6 — Stage `compaction`

Ask via `question` for the compaction policy (default/recommended `ask`):

- header: `Compaction`
- question: `When should compaction be offered before a new workflow command?`
- options:
  - `Ask every time (Recommended/default)` — before each new workflow command, ask in the current agent whether to compact (no subagent or agent switch yet, so the prompt cache is preserved); if yes compact in the current agent, then switch to the command's agent
  - `Always compact` — compact automatically in the current agent before each workflow command, then switch to the command's agent
  - `Never` — never compact automatically; switch directly to the command's agent (manual compaction stays available)

Store `compaction.policy` as `ask | always | never` (missing in an existing state
file defaults to `ask`, preserving all other state). The gate skips asking and
compacting when the session has no conversation yet or when the user already
compacted manually since the previous conversation turn; agent model switching
still uses the command's target agent and its configured model. Set
`steps.compaction = true`; save `.opencode/.setup/flow.json`.

## Step 7 — Stage `commit`

Ask via `question` for the policy:

- `Never — agents do not commit; I commit manually`
- `Ask each commit — ask before every commit`
- `Auto-commit — commit automatically after passed work`
- `Decide before implementation — ask at the start of each build/test/test-e2e run which policy to use (never / ask each commit / auto)`

Also ask via `question` for **Commit tests?** (always; default/recommended No):

- `No — do not commit test files (Recommended/default)` → `commit_tests: false`
- `Yes — commit test files normally` → `commit_tests: true`

Store `commit.commit_tests` as a boolean (`false` or `true`; missing in an
existing state file defaults to `false`, preserving all other state). This is a
hard override: when false, test files or changes to them are never staged or
committed regardless of commit policy/TDD/skill instructions; when true, tests
commit normally.

If policy is not `Never`, also ask:

1. Granularity: `Per task` or `Per phase`.
2. Pre-commit checks: `Require checks green (Recommended)` or
   `Do not require checks`.
3. Commit message format:
   - `Follow git history (Recommended if repo has commits)`
   - `Standard <type>: <lowercase_imperative>`
   - free-form typed answer = custom format/template

For `Follow git history`: check `git rev-parse --is-inside-work-tree` and
whether the repo has commits (`git rev-list --count HEAD` / `git log`). If yes,
inspect recent subjects (`git log --format=%s -n 30`) and record the observed
style/examples in `format_notes`. If there are no commits yet, record
`format_unresolved: true` — agents must ask the user for the format before the
first commit and update FLOW.md with the answer.

For custom/standard format: store the exact template in `format_pattern`.

If policy is `Decide before implementation`, build, test, and test-e2e agents
ask at the start of each run via `question`: `Never` / `Ask each commit` /
`Auto-commit`; format, granularity, and pre-commit checks come from FLOW.md.

Save `commit` fields (including `commit_tests`); set `steps.commit = true`; save
`.opencode/.setup/flow.json`.

## Step 8 — Stage `apply`

1. If `.opencode/FLOW.md` exists, back it up:
   `cp -a .opencode/FLOW.md .opencode/FLOW.md.bak.$(date +%Y%m%d-%H%M%S)`
2. Write/update `.opencode/FLOW.md` with a clear structure:

```markdown
# Flow Configuration

## Roles
Selected groups: Developer, QA
Roles: Backend, Frontend, Mobile, Manual QA, QA Automation
Custom roles: ...

## Skills
Enabled core: ...
Enabled non-core: ...
Disabled: ...

## Build workflow
mode: both | build | build-orch
run_mode: auto | manual | ask
commands: /build, /build-orch (or the single active one; /build accepts one-run overrides auto|manual|ask)

## Commands
enabled: ...
disabled: ...

## Compaction
policy: ask | always | never

## Archive
dir: .as_archive
format: <dt>_<short_description>
dt: created
dt_format: %Y-%m-%d

## Commit policy
policy: never | ask-each-commit | auto | decide-before-build
granularity: task | phase
require_checks: true | false
commit_tests: false | true
format: git-history | custom
format_pattern: ...
format_unresolved: false | true
format_notes: ...
```

Preserve unchanged sections from the existing FLOW.md when only re-running a
later stage.
3. Ensure the effective `opencode.json(c)` (`.opencode/opencode.json(c)` first,
   then root `opencode.json(c)`) includes `.opencode/FLOW.md` in `instructions`.
   - Preserve unrelated fields and existing instruction entries.
   - If no config exists, create root `opencode.json` with `$schema` and
     `instructions: [".opencode/AGENTS.md", ".opencode/FLOW.md"]`.
   - Backup an existing config before modifying it; for JSONC preserve comments
     and use targeted edits instead of rewriting.
   - Validate plain JSON (`python3 -m json.tool opencode.json >/dev/null`).
4. Enable `/setup-agents` for the now-known active agent set: if
   `.opencode/.disabled/commands/setup-agents.md` exists, move it to
   `.opencode/commands/setup-agents.md`; if already active, leave it.
5. Set `steps.apply = true`, update `updated_at`, save
   `.opencode/.setup/flow.json`.
6. Run `node .opencode/scripts/setup-state.js check` (same as `/setup-check`)
   and include any inconsistency warning in the summary.
7. Print a summary in the resolved language: roles, active/disabled skills,
   build mode/run mode, enabled/disabled commands, compaction policy, archive
   directory/format/dt, commit policy/format/granularity/pre-commit checks/commit_tests,
   changed file paths, backup path if any. Tell the user to run `/setup-agents`
   next if `agents.json` is not applied yet. Mention config reloads live.

If `/setup-check` reports setup drift that should be applied to project files,
tell the user they can run `/setup-sync`.
