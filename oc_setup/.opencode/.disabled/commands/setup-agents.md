---
description: Interactively configure or reconfigure model and effort bindings for all agents
---

Configure all agents in this project interactively.

Run this after `/setup-flow` so the active agent roster matches the selected
roles, skills, and build mode. If roles, skills, or build mode change later,
rerun `/setup-agents` to configure newly active agents.

User arguments (may be empty): $ARGUMENTS

If arguments are provided, treat them as the user's inline request/preferences:
extract any mentioned agent IDs, model refs, providers, effort variants, or
scope (for example: reconfigure only one agent, change models for specific
roles, etc.), use them to choose the scope and pre-fill recommendations/options,
and skip questions that are already unambiguously answered.

Language follows the prompt language by default: reply in the language of the
user's message/arguments and switch when they switch. In prompt mode,
`.opencode/plugins/language-state.ts` injects the saved language from
`.as_task/language.json` as fallback for prompt-less commands (previous message
language; English if no language is saved yet); when the current message/real
arguments carry a language, call the `set_language` tool with the recognized
language name so the plugin upserts the state. If `$ARGUMENTS`
explicitly names a language (e.g. "русский", "на русском", "English", "in
German"), save it as a custom language and use it; otherwise use the saved
language from `settings.json` if present, or default to `"prompt"`.

If arguments are ambiguous, ask a clarifying question via the `question` tool.
Confirm proposed changes before applying.

Use the `question` tool for every question — never ask questions as plain text.
Do not modify config files until the user finishes answering the current stage.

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

Agent answers are persisted in `.opencode/.setup/agents.json`:

```json
{
  "started_at": "ISO timestamp",
  "updated_at": "ISO timestamp",
  "steps": {
    "providers": false,
    "models": false,
    "apply": false
  },
  "providers": ["providerID"],
  "models": {
    "agent-id": "provider/model#variant"
  }
}
```

- Create `.opencode/.setup/` if missing. Never delete anything from
  `.opencode/.setup/` and never delete the state files themselves — they record
  that setup happened and let an interrupted questionnaire resume.
- Save `agents.json` after EVERY completed stage (and after saving provider/model
  answers), using `started_at` on first write and updating `updated_at`.
- Save `settings.json` whenever the language is chosen or changed.
- `"inherit"` in `models` means no `model` field for that agent.
- Do not store secrets/API keys in state files.
- Legacy files may still have a `language` key inside `agents.json`; if
  `settings.json` is missing, migrate that value into `settings.json` and use it.
- Existing `agents.json` may lack model keys for agents newly enabled in the
  kit (for example `web-performance-auditor` or `accessibility-auditor` after
  `/setup-flow`): treat missing entries as `inherit`, preserve all existing
  entries/keys and state files, and offer to configure the new active agents on
  the next run. Never delete state files or reset existing models.

## Agents to configure

Discover and configure every active agent in `.opencode/agents/*.md` (skip
disabled agents moved to `.opencode/.disabled/agents/`).

Current kit roles (adjust if the project differs):

| Agent ID | Role |
|---|---|
| `spec-writer` | Spec generation (primary) |
| `planner` | Planning and task breakdown (primary) |
| `build-orch` | Orchestrated build (primary) |
| `build-reasoning` | Complex/safety-critical task executor (subagent) |
| `build-fast` | Mechanical task executor (subagent) |
| `tdd-engineer` | TDD implementation for `/test` (primary) |
| `e2e-engineer` | End-to-end integration verification for `/test-e2e` (primary) |
| `code-reviewer` | Five-axis code review persona (all-mode; primary for `/review`, subagent in `/ship`) |
| `security-auditor` | Security review persona (subagent) |
| `test-engineer` | Test coverage persona (subagent) |
| `web-performance-auditor` | Web performance audit persona (subagent; shipped disabled in `.opencode/.disabled/agents/`, enabled via `/setup-flow` with `/webperf`) |
| `accessibility-auditor` | Accessibility audit persona (subagent; shipped disabled in `.opencode/.disabled/agents/`, enabled via `/setup-flow` with `/a11y`) |

A model value is `provider/model` or `provider/model#variant` (variant is the
effort/thinking level such as `low`, `medium`, `high`, `max`), or `inherit`
(no `model` field — inherits the parent/session model).

## Step 0 — Language (default: prompt language)

Read `.opencode/.setup/settings.json` first (and migrate a legacy `language`
field from `agents.json` if `settings.json` is missing).

- If `$ARGUMENTS` explicitly names or requests a language: use it as a custom
  language, save/update `.opencode/.setup/settings.json`, and do NOT ask.
- Else if `settings.json` has a saved `language`: use it (`"prompt"`/`"auto"`
  follows the current user message language; any other value is fixed) and do
  NOT ask.
- Else: default to `"prompt"`, create `.opencode/.setup/` if needed and save
  `{ "language": "prompt", "updated_at": "..." }` to `settings.json`. Do NOT
  ask a language question by default.

Use the resolved language for all subsequent questions, option descriptions,
summaries, and replies. Keep provider IDs, model IDs, agent IDs, and config keys
unchanged.

## Step 1 — Load setup state and resume

Read `.opencode/.setup/agents.json` if it exists. Also find the effective project
config (`.opencode/opencode.json(c)` first, then root `opencode.json(c)`).

Show the user a compact summary of what is already saved/configured:

- whether initial setup was already completed (`steps.apply === true`),
- saved providers,
- saved model/inherit per agent,
- which stages are pending (from `steps`).

Then ask via `question`:

- If the state file exists and has pending stages:
  - `Continue from next incomplete stage (Recommended)`
  - `Start from providers` (redo providers + models + apply)
  - `Start from models` (keep providers, redo model choices + apply)
  - `Start from apply` (keep saved answers, re-apply config)
  - `Start over — clear saved answers` (overwrites the state file, does NOT delete it)
  - `Cancel`
- If the state file exists and all stages are complete:
  - `Edit providers` (redo providers + models + apply)
  - `Edit all agent models` (keep providers, redo models + apply)
  - `Edit one agent model`
  - `Re-apply saved settings` (run apply stage again)
  - `Start over`
  - `Cancel`
- If no state file exists but config already has agent bindings:
  - treat as existing config without saved setup state; show current bindings
    and offer `Continue with full setup` / `Edit one agent` / `Cancel`;
    create the state file once the user answers the providers stage.
- If no state file and no config: normal initial setup.

When starting from a stage, mark that stage and all later stages `false` in
state (keep earlier stages); keep previous answers as defaults until overwritten.

## Step 2 — Stage `providers`

Discover what OpenCode actually has:

```sh
OC=$(command -v opencode || echo "$HOME/.opencode/bin/opencode")
"$OC" models
"$OC" api get /api/provider
"$OC" api get /api/model
```

- From `/api/provider`: providers and whether they are enabled/available.
- From `/api/model`: each model's `providerID`, `id`/`modelID`, `name`,
  `enabled`/`status`, `capabilities` (`tools`, `input`, `output`), `limit`
  (`context`, `output`), `cost`, and `variants` (available effort levels).
- Only treat a provider as available if it is enabled in `/api/provider` and has
  at least one enabled chat model with `capabilities.tools === true`.
- Never print API keys or other secrets from `settings` — only summarize
  providers, model refs, properties, variants, and costs.

If resuming from `models`/`apply`, keep saved `providers` and skip this stage.

Otherwise:

- If only **one** provider is available: don't ask; explicitly tell the user in
  the resolved language that only one provider is available and that you will use
  it (show name/id).
- If multiple providers are available: ask one `question` with `multiple: true`
  to choose one or more preferred providers. Include only available providers;
  reject anything outside the list and ask again.
- All later model suggestions must come only from selected providers.

After providers are chosen, set `steps.providers = true`, save the state file,
and continue.

## Step 3 — Stage `models`

Show a compact summary of tool-capable models from selected providers with
properties: model ref (`provider/model`), name, effort variants, tools,
context/output limits, and cost. Explain why models are recommended per role:

- `spec-writer`, `planner`, `tdd-engineer`, `e2e-engineer`, `build-orch`,
  `build-reasoning`: MUST have `capabilities.tools === true`; SHOULD support
  reasoning/thinking variants (`high`/`max` or similar); prefer large context
  and strong reasoning.
- `build-fast`: MUST have tools; prefer fast/cheap models and low/no effort
  (`medium`/`low`/`none` if available).
- `code-reviewer`, `security-auditor`, `test-engineer`,
  `web-performance-auditor`, `accessibility-auditor`: MUST have tools;
  prefer strong reasoning models with medium/high effort, or `inherit`.
  `web-performance-auditor` and `accessibility-auditor` are configured only
  when active (enabled via `/setup-flow`); otherwise they stay in
  `.opencode/.disabled/agents/` and are skipped by discovery.

For each role build 3–5 options from tool-capable models, using
`provider/model#variant` only with variants that exist for that model. Put the
recommended option first with property rationale in its description; always
include `inherit`. The `question` tool adds a free-form custom answer option —
do not add a separate custom option. Tell the user they can type any
`provider/model` or `provider/model#variant`.

- If editing one agent: ask which agent, then ask model+effort for it (current
  value first, then suggestions, then `inherit`).
- Otherwise ask all active-agent questions in one `question` call, current
  values first when editing all. Agents absent from saved `models` (for example
  newly enabled personas) default to current value `inherit`.

Free-form handling:

- `inherit`/empty → save `"inherit"`.
- Unknown model typed → confirm (Use as typed / Re-enter / Cancel).
- Known model with variants but no `#variant` → ask which effort variant to use
  (discovered variant IDs + "model default (no variant)").

After all agent answers: update `models`, set `steps.models = true`, save state,
and continue.

## Step 4 — Stage `apply`

1. If the effective config file exists, back it up before writing:
   `cp -a <config> <config>.bak.$(date +%Y%m%d-%H%M%S)`
2. If no config exists, create `opencode.json` in the project root. Otherwise
   edit the effective file (`.opencode/opencode.json(c)` wins over root).
   Preserve unrelated fields: `$schema`, `model`, `provider`, `mcp`, `plugins`,
   `permissions`, existing `instructions`, non-managed agents, and non-model
   keys inside managed agent entries. For JSONC preserve comments and use
   targeted edits.
3. Ensure `$schema` is `https://opencode.ai/config.json`.
4. Ensure `instructions` contains `.opencode/AGENTS.md`.
   - If any saved agent model uses an Ollama provider, add
     `.opencode/providers/ollama.md` if that file exists.
   - If no selected model uses Ollama, remove `.opencode/providers/ollama.md`
     from `instructions` if present.
   - Preserve all other instruction entries.
5. Update the `agents` map from saved `models`:
   - model value → `"model": "<value>"`
   - `"inherit"` → remove `model` key for that agent, keep other fields
   - preserve entries for agents not being edited (including existing entries
     for agents currently disabled; never drop unknown keys or old state).
6. Write valid JSON (2-space indentation) and validate it (plain JSON:
   `python3 -m json.tool opencode.json >/dev/null`).
7. Mark `steps.apply = true` in `.opencode/.setup/agents.json`, update
   `updated_at`, and save.
8. Print a summary in the resolved language: config path, initial/resumed
   mode, backup path if created, saved providers, and resulting model/effort
   (or `inherit`) for all active agents. Mention config reloads live (`/agents`).
