---
description: Interactively configure roles, skills, build workflow, and commit policy from OpenCode state
---

Configure this project's workflow interactively.

User arguments (may be empty): $ARGUMENTS

Interpret `$ARGUMENTS` as inline preferences (roles, groups, skills, build mode,
commit policy, format, language). Use them to pre-fill answers and skip
questions that are already unambiguous. For language: if `$ARGUMENTS` names or
clearly uses a language, use it and update saved language; otherwise use the
saved language if present; if no language is saved, ask Step 0 first.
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
  "language": "English",
  "updated_at": "ISO timestamp"
}
```

Workflow answers are persisted in `.opencode/.setup/flow.json`:

```json
{
  "started_at": "ISO timestamp",
  "updated_at": "ISO timestamp",
  "steps": {
    "roles": false,
    "skills": false,
    "build": false,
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
  "build": { "mode": "both | build | build-orch" },
  "commit": {
    "policy": "never | ask-each-commit | auto | decide-before-build",
    "granularity": "task | phase",
    "require_checks": true,
    "format": "git-history | custom",
    "format_pattern": "",
    "format_unresolved": false,
    "format_notes": ""
  }
}
```

- Create `.opencode/.setup/` if missing. Never delete anything from
  `.opencode/.setup/` and never delete state files — they record whether initial
  setup was completed and let an interrupted questionnaire resume.
- Save `flow.json` after EVERY completed stage (roles, skills, build, commit,
  apply), using `started_at` on first write and updating `updated_at`.
- Save `settings.json` whenever the language is chosen or changed.
- Never store secrets in state files.
- Legacy files may have `language` inside `flow.json`; if `settings.json` is
  missing, migrate that value into `settings.json` and use it.
- Primary setup is considered completed when `flow.json` has
  `steps.apply === true` (and `.opencode/FLOW.md` exists).

## Step 0 — Setup language (optional if already saved)

- If `$ARGUMENTS` explicitly specifies a language: use it and save/update
  `.opencode/.setup/settings.json`; do NOT ask.
- Else if `.opencode/.setup/settings.json` has a saved `language` (or a legacy
  `language` from `flow.json` migrated to it): use it and do NOT ask.
- Else ask the very first question via `question`:

  - header: `Language (or type your own)`
  - question: `Which language should I use for this setup? Choose English, or pick the free-form "Type your own answer" option and enter your language (e.g. Русский, Deutsch).`
  - options:
    - `English` — `Use English for all questions and summaries`
  - Do NOT add a separate "Other language" option — the question tool adds the
    free-form `Type your own answer` option automatically. If the free-form
    answer is empty, ask again using the same question.
  - After the answer, create `.opencode/.setup/` if needed and save
    `{ "language": "<chosen>", "updated_at": "..." }` to `settings.json`.

Use the chosen/saved language for questions, option descriptions, summaries, and
replies. Keep file paths, skill IDs, agent IDs, and config keys unchanged.

## Step 1 — Load state, show what is configured, and choose the menu

Read `.opencode/.setup/settings.json`, `.opencode/.setup/flow.json` (if it
exists), and `.opencode/FLOW.md` (if it exists). Also inspect actual directories:

- `.opencode/skills/` and `.opencode/skills/.disabled/`
- `.opencode/commands/` and `.opencode/.disabled/commands/`
- `.opencode/agents/` and `.opencode/.disabled/agents/`

Show a compact summary of already saved/configured values: roles,
enabled/disabled skills, build mode, commit policy/format, language.

### If state exists with pending stages (`steps.apply` not all true)

Ask via `question`:

- `Continue from next incomplete stage (Recommended)`
- `Start from roles`
- `Start from skills`
- `Start from build`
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
     it; keep `settings.json` language) and run Steps 2–6 in order;
   - after applying, return to this configured menu loop with the updated
     summary.
3. `Reconfigure something separately`:
   - ask which category via `question`:
     - `Language`
     - `Roles`
     - `Role-specific skills`
     - `Core skills`
     - `Build workflow`
     - `Commit policy`
     - `Back to menu` / `Cancel`
   - run only that category, save state, update FLOW.md/config instructions
     (backup on first write in this run), and then return to this configured
     menu loop (show updated summary). Repeat until `Done`/cancel.
   - Category mapping:
     - `Language` → ask the Step 0 language question again, save `settings.json`;
     - `Roles` → Step 2, update roles in state and FLOW.md; leave skills as-is
       (user can separately adjust skills afterwards);
     - `Role-specific skills` → Step 3 non-core customization using current
       roles; update skill dirs, state, FLOW.md;
     - `Core skills` → Step 3 core customization; update skill dirs, state,
       FLOW.md;
     - `Build workflow` → Step 4; move files/update state/FLOW.md;
     - `Commit policy` → Step 5; update state/FLOW.md/config.
4. `Done — exit`: stop, no further changes.

### If no state file exists but `.opencode/FLOW.md` exists

Show current FLOW.md summary; offer `Start from roles`, `Start from skills`,
`Start from build`, `Start from commit`, `Start from apply`, `Cancel`; create
`flow.json` once the first stage is completed; when done, go to the configured
menu loop.

### If neither state nor FLOW.md exists

Initial setup: run Steps 2–6 in order, print summary, and finish.

## Step 2 — Stage `roles`

Ask one group question with `multiple: true`:

- header: `Представьтесь` (localize to the setup language; in English: `Introduce yourself`)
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
  `source-driven-development` + core).
- If user selects no group, ask again.

Save `roles.groups`, `roles.roles`, `roles.roles_by_group`; set
`steps.roles = true`; save `.opencode/.setup/flow.json`.

## Step 3 — Stage `skills`

Inspect actual skill directories to know current enabled/disabled state.

**Core skills** (recommended to keep enabled):
`using-agent-skills`, `spec-driven-development`,
`planning-and-task-breakdown`, `incremental-implementation`,
`test-driven-development`, `debugging-and-error-recovery`,
`code-review-and-quality`, `git-workflow-and-versioning`.

**Recommended non-core skills** (union across selected roles; deduplicated):

- `Backend`: `api-and-interface-design`, `code-simplification`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `performance-optimization`,
  `security-and-hardening`, `source-driven-development`,
  `deprecation-and-migration`
- `Frontend`: `api-and-interface-design`,
  `browser-testing-with-devtools`, `code-simplification`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `frontend-ui-engineering`,
  `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Mobile`: `api-and-interface-design`, `code-simplification`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `frontend-ui-engineering`,
  `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `System`: `code-simplification`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Data/ML`: `api-and-interface-design`, `code-simplification`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `performance-optimization`,
  `security-and-hardening`, `source-driven-development`
- `Manual QA`: `browser-testing-with-devtools`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`
- `QA Automation`: `api-and-interface-design`,
  `browser-testing-with-devtools`, `ci-cd-and-automation`,
  `code-simplification`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `performance-optimization`,
  `security-and-hardening`, `shipping-and-launch`,
  `source-driven-development`
- `Infra/SRE`: `ci-cd-and-automation`, `code-simplification`,
  `context-engineering`, `deprecation-and-migration`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `CI/CD & Release`: `ci-cd-and-automation`, `code-simplification`,
  `context-engineering`, `deprecation-and-migration`,
  `documentation-and-adrs`, `doubt-driven-development`,
  `performance-optimization`, `security-and-hardening`,
  `shipping-and-launch`, `source-driven-development`
- `Cloud/Platform`: `api-and-interface-design`,
  `ci-cd-and-automation`, `code-simplification`, `context-engineering`,
  `deprecation-and-migration`, `documentation-and-adrs`,
  `doubt-driven-development`, `performance-optimization`,
  `security-and-hardening`, `shipping-and-launch`,
  `source-driven-development`
- `System/Business Analyst`: `api-and-interface-design`,
  `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `idea-refine`,
  `source-driven-development`
- `Data Analyst`: `code-simplification`, `context-engineering`,
  `documentation-and-adrs`, `doubt-driven-development`, `idea-refine`,
  `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- `Product Analyst`: `context-engineering`, `documentation-and-adrs`,
  `doubt-driven-development`, `idea-refine`,
  `performance-optimization`, `security-and-hardening`,
  `source-driven-development`
- custom free-form role: `context-engineering`,
  `doubt-driven-development`, `source-driven-development` (plus core)

All other non-core skills are recommended disabled.

Before showing the table, display the skills location so the user can read more
details: `.opencode/skills/<id>/SKILL.md` (and for disabled skills
`.opencode/skills/.disabled/<id>/SKILL.md`).

Build the proposed full table of all 22 skills and show it to the user. Read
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

- **Customize role-specific skills:** ask all 14 non-core skills in one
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

Save `skills.enabled_core`, `skills.disabled_core`,
`skills.enabled_non_core`, `skills.disabled_non_core`; set `steps.skills = true`;
save `.opencode/.setup/flow.json`.

## Step 4 — Stage `build`

Ask one `question`:

- header: `Build workflow`
- question: `Which build workflow should be active?`
- options:
  - `Both — /build and /build-orch` (single-agent + orchestrated)
  - `Only /build — single-agent, no subagents`
  - `Only /build-orch — orchestrated with subagents`

Apply by moving files between active dirs and `.opencode/.disabled/` (outside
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

Save `build.mode`; set `steps.build = true`; save `.opencode/.setup/flow.json`.

## Step 5 — Stage `commit`

Ask via `question` for the policy:

- `Never — agents do not commit; I commit manually`
- `Ask each commit — ask before every commit`
- `Auto-commit — commit automatically after passed work`
- `Decide before implementation — ask at the start of each build run which policy to use (never / ask each commit / auto)`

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

If policy is `Decide before implementation`, build agents ask at the start of
each run via `question`: `Never` / `Ask each commit` / `Auto-commit`; format,
granularity, and pre-commit checks come from FLOW.md.

Save `commit` fields; set `steps.commit = true`; save `.opencode/.setup/flow.json`.

## Step 6 — Stage `apply`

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
commands: /build, /build-orch (or the single active one)

## Commit policy
policy: never | ask-each-commit | auto | decide-before-build
granularity: task | phase
require_checks: true | false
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
4. Set `steps.apply = true`, update `updated_at`, save
   `.opencode/.setup/flow.json`.
5. Print a summary in the chosen setup language: roles, active/disabled skills,
   build mode, commit policy/format/granularity/pre-commit checks, changed file
   paths, backup path if any. Mention config reloads live.
