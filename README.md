# oc_setup

**This repository is a modified fork of [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills), adapted as a setup kit for [OpenCode](https://opencode.ai).**

The upstream project provides production-grade engineering skills, slash commands, and specialist personas, but it is **not natively adapted for OpenCode**: its primary targets are Claude Code, Codex, and Gemini CLI / Antigravity (with additional setup notes for Cursor, GitHub Copilot, Windsurf, and others). Upstream ships no native `.opencode/` agent/command adapter or setup/config tooling for OpenCode — its OpenCode guidance is limited to manually copying skills and writing your own `AGENTS.md`. This fork keeps the skill content and adds an OpenCode-native agent/command/skill layout, interactive setup, role-based presets, portable setup state, consistency checks, `/archive` task rotation, and orchestrated build commands.

## AI agents

If you are an AI agent helping to configure a repository that uses this kit, read [`AGENTS.md`](AGENTS.md) for the ordered setup runbook and guardrails. You can stop reading this file here; everything below is human-facing usage and maintenance documentation.

## Features of this fork

- **26 skills in one kit** — 8 core skills are enabled by default; 18 optional skills ship under `.disabled/` and are enabled based on the selected role or manually in setup.
- **Role-based setup** — `/setup-flow` walks through your group/role (Developer, QA, DevOps, Analyst, or custom), proposes the matching skill set, chooses the build workflow and run mode, enables workflow commands, and configures commit policy and test-commit behavior.
- **Agent model/effort setup** — `/setup-agents` discovers the active agents and binds `provider/model#variant` or `inherit` per agent, updating `opencode.json` and saving state in `.opencode/.setup/agents.json`.
- **Safe defaults** — workflow commands are disabled until setup; `/setup-flow`, `/setup-agents`, `/setup-check`, and `/setup-sync` are the entry points. `/hide-setup` hides the setup commands and `/show-setup` brings them back.
- **Portable setup state** — `.opencode/.setup/` (`settings.json`, `flow.json`, `agents.json`) is the source of truth. Copy it to a clean project with the kit and run `/setup-sync` to enable the required skills, commands, and agents and regenerate `FLOW.md` and `opencode.json`.
- **Consistency tooling** — `/setup-check` is a read-only check of setup state versus project files/config; `/setup-sync` applies saved state to real files (state → real). Both report missing or incomplete setup configs.
- **Orchestrated build** — `/build` (single agent) and `/build-orch` (delegates REASONING/FAST tasks to fresh-context subagents) support `run_mode`: `auto`, `manual`, or `ask`.
- **Active task storage & `/archive`** — active specs and plans live under `.as_task/` (`SPEC.md`, `SPEC-*.md`, `spec/`, `plan.md`, `todo.md`, `STATUS.md`). `/spec` detects an existing active task and offers to archive it or continue in the current spec. `/archive` is always available and moves active artifacts to the directory and name format configured in `.opencode/FLOW.md` `## Archive` (defaults: `.as_archive/<dt>_<short_description>`, `dt: created`; supports `modified`, `now`, `none`, literal dates, and omitting `<dt>`).
- **Compaction gate** — `.opencode/FLOW.md` records the compaction policy (`ask` default, `always`, or `never`). Before a new workflow command, `.opencode/plugins/compaction-gate.ts` asks in the **current** agent (no subagent or agent switch yet, so the prompt cache is preserved) whether to compact; on yes it compacts in the current agent, then switches the session to the command's agent and its configured model. The form defaults to No and is localized into the fixed/saved language (any language) via a tiny model request cached persistently per language in `.opencode/.setup/compaction-forms.json` (prewarmed in setup; previously generated languages are kept across switches and reloads), falling back to English on failure. It skips asking when the session is empty or when the user already compacted manually since the previous conversation turn. Manual compaction remains available at any time.
- **Commit policy controls** — `.opencode/FLOW.md` records commit policy (`never`, `ask-each-commit`, `auto`, `decide-before-build`), message format, and `commit_tests` (hard override; defaults to `false` so test files are not committed unless explicitly allowed). Fixes made by `/test` and `/test-e2e` follow the same commit policy as `/build`.
- **Optional audit commands** — `/a11y`, `/webperf`, `/constraints`, and `/code-simplify` are enabled with their companion skills/agents depending on the selected roles and setup choices.
- **Specialist personas** — `spec-writer`, `planner`, `tdd-engineer`, `e2e-engineer`, `build-orch`, `build-reasoning`, `build-fast`, `code-reviewer`, `security-auditor`, `test-engineer`, plus optional `accessibility-auditor` and `web-performance-auditor`.
- **End-to-end verification** — `/test-e2e` inspects changed integration paths, confirms with the user what is real vs mocked, and verifies real services with state rollback or mocks/fakes instead of trusting green unit tests alone.

## Requirements

- [OpenCode](https://opencode.ai) (commands, agents, and skills use OpenCode's `.opencode/` layout)
- `node` (setup-state tooling and shared-reference sync)
- `bash` (setup status/toggle scripts)

## Quick start for humans

### 1. Copy the kit into your project

Copy the kit's `.opencode/` directory into the root of the project you want to configure:

```bash
cp -a /path/to/this-repo/oc_setup/.opencode /path/to/your-project/.opencode
```

If your project already has `.opencode/`, merge the kit files in and keep your existing unrelated files/config.

### 2. Run the interactive setup

Open the project in OpenCode and run:

```
/setup-flow
```

`/setup-flow` asks for roles, skills, build workflow/run mode, workflow commands, compaction policy, archive directory/format/date settings, and commit policy. Communication language defaults to the language of your messages (`prompt`) and can be set to a custom language in the flow. In prompt mode, `.opencode/plugins/language-state.ts` injects the saved language into model context as a fallback for prompt-less commands such as `/spec` or `/plan` (previous message language instead of the English command template; English when no language is saved yet), and exposes a `set_language` tool: the model only reports the language it recognized from the current message/real arguments, and the plugin upserts `.as_task/language.json`. The file is kept when `/archive` rotates task artifacts. It writes:

- `.opencode/.setup/settings.json` — language (`prompt` by default = follow your messages and switch when you switch; or a custom language)
- `.opencode/.setup/flow.json` — roles, skills, build, commands, compaction, archive, commit settings
- `.opencode/FLOW.md` — the human-readable flow/config file (including `## Compaction` and `## Archive` defaults)

It also updates the project's `opencode.json` instructions. You can pass role preferences inline, for example `/setup-flow backend + frontend` or `/setup-flow qa automation`.

### 3. Configure agent models

After `/setup-flow` applies, `/setup-agents` becomes available. Run:

```
/setup-agents
```

It discovers the currently active agents (which depend on your roles, skills, and build mode), lets you choose providers/models/effort variants per agent, writes `.opencode/.setup/agents.json`, and updates the `agents` map and instructions in the effective `opencode.json(c)`. Re-run `/setup-agents` whenever roles, skills, or build mode change the active agent roster.

### 4. Verify setup

```
/setup-check
```

This is read-only and reports any drift between `.opencode/.setup/`, active/disabled skill/command/agent files, `FLOW.md`, and `opencode.json`. If setup was not run yet, it reports that no setup configs exist; if only some of the three config files exist, it lists what is present and what is missing.

If there is drift that can be applied safely (for example after manually copying files), run:

```
/setup-sync
```

### 5. Use the workflow

Once both `/setup-flow` and `/setup-agents` have been applied, setup is complete and the workflow commands enabled by your setup are available. Typical lifecycle:

```
/spec → /plan → /build (or /build-orch) → /test → /test-e2e (when needed) → /review → /ship
```

Active specs/plans live in `.as_task/`. Starting `/spec` while an active spec or plan exists asks whether to archive it or continue in the current spec. `/archive [short_description] [--dir ...] [--format ...] [--dt created|modified|now|none|<date>]` moves active artifacts to the configured archive folder (defaults from `.opencode/FLOW.md` `## Archive`: `.as_archive/<dt>_<short_description>`; short description is clamped to the first 4 words). See the Archive section in `.opencode/FLOW.md` and `skills/spec-driven-development/SKILL.md`.

Optional commands enabled by your roles/skills include `/code-simplify`, `/a11y`, `/webperf`, and `/constraints`.

`/build` accepts a one-run run-mode override (`/build auto`, `/build manual`, `/build ask`) without changing the saved default. `/build-orch` delegates tasks to subagents. Before a new workflow command (for example `/spec` → `/plan`), the compaction gate stays in the current agent to ask whether to compact (preserving prompt cache), compacts if confirmed, then switches to the command's agent/model; manual compaction skips the next question.

## Portable setup (bootstrap another project)

The setup state lives in its own folder: `.opencode/.setup/`. To reuse a configured setup in a fresh project:

1. Copy the kit's `.opencode/` into the new project.
2. Copy `.opencode/.setup/` (`settings.json`, `flow.json`, `agents.json`) from the configured project into the new project's `.opencode/.setup/`.
3. Open the new project in OpenCode and run:

```
/setup-sync
/setup-check
```

`/setup-sync` is one-way: **saved setup state → real project files**. It enables/disables skills, workflow commands, and agents, updates `FLOW.md`, normalizes setup state files, and creates/updates the effective `opencode.json` (with backups). It never invents missing state files; if configs are missing or incomplete it reports exactly which files are absent.

## Setup commands vs workflow commands

Setup commands are shown by default and can be hidden with `/hide-setup` / restored with `/show-setup`:

| Command | Purpose |
|---|---|
| `/setup-flow` | Interactive roles/skills/build/commands/compaction/commit setup; creates `FLOW.md` |
| `/setup-agents` | Interactive agent model/effort setup (available after `/setup-flow` applies) |
| `/setup-check` | Read-only consistency check of setup state vs real project files/config |
| `/setup-sync` | Apply saved setup state to real project files (skills/commands/agents/FLOW/config) |
| `/hide-setup` | Hide the setup commands (`/setup-flow`, `/setup-check`, `/setup-sync`, `/setup-agents`) |
| `/show-setup` | Restore hidden setup commands |

`/archive` is always available regardless of setup (not disabled before setup and not hidden by `/hide-setup`):

| Command | Purpose |
|---|---|
| `/archive` | Move active spec/plan from `.as_task/` to the configured archive folder |

Workflow commands are disabled initially and enabled by `/setup-flow` (customizable in the Commands stage):

| Command | Purpose |
|---|---|
| `/spec` | Write a structured spec (offers archive/continue when `.as_task/` has active work) |
| `/plan` | Break the spec into ordered tasks |
| `/build` | Implement tasks incrementally in the current agent |
| `/build-orch` | Orchestrated build using fresh-context subagents |
| `/test` | TDD workflow / bug reproduction |
| `/test-e2e` | End-to-end integration verification (real services with rollback or mocks) |
| `/review` | Five-axis code review |
| `/ship` | Pre-launch review and go/no-go decision |
| `/code-simplify` | Simplify recently changed code (when skill enabled) |
| `/a11y` | Accessibility audit (when accessibility skill enabled) |
| `/constraints` | Define/enforce `CONSTRAINTS.md` quality bar (when skill enabled) |
| `/webperf` | Web performance audit (for web roles) |

## Repository layout

```
oc_setup/.opencode/        # the distributable OpenCode kit
  agents/                  # primary/subagent personas
  commands/                # active default commands (setup + hide/show)
  .disabled/commands/      # disabled workflow commands (enabled by setup)
  skills/                  # 8 core skills enabled by default
  skills/.disabled/        # 18 optional skills
  .disabled/agents/        # optional specialist agents
  references/              # shared checklists/references synced into skills
  plugins/                 # compaction-gate.ts (compaction + agent/model gate), language-state.ts (language state + set_language tool)
  scripts/                 # setup-status, setup-state, toggle, reference sync
  AGENTS.md                # rules loaded in projects using the kit
README.md                  # this human guide
AGENTS.md                  # setup runbook for AI agents
```

## Maintaining this fork

From the repository root:

```bash
node oc_setup/.opencode/scripts/sync-shared-references.js --check
node --check oc_setup/.opencode/scripts/setup-state.js
bash -n oc_setup/.opencode/scripts/*.sh
```

After changing shared references in `oc_setup/.opencode/references/`, run `node oc_setup/.opencode/scripts/sync-shared-references.js` to update the copies inside skills. Test bootstrap changes against a temporary clean copy of `oc_setup/.opencode/` with a copied `.opencode/.setup/` directory. The distributable target is `oc_setup/.opencode/`; any local test/scratch directories used during development are outside the kit and are not part of the repository.

## Upstream

Based on [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) by Addy Osmani (MIT License). The upstream project supplies the original skills, workflows, and engineering guidance; this fork adds the OpenCode setup layer, gating, orchestration agents, and state tooling described above.
