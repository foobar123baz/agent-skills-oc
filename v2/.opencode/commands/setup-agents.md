---
description: Interactively configure or reconfigure model and effort bindings for all agents
---

Configure all agents in this project interactively.

User arguments (may be empty): $ARGUMENTS

If arguments are provided, treat them as the user's inline request/preferences:
extract any mentioned agent IDs, model refs, providers, effort variants, or
scope (for example: reconfigure only one agent, change models for specific
roles, etc.), use them to choose the scope and pre-fill recommendations/options,
and skip questions that are already unambiguously answered.

Also take the setup language from `$ARGUMENTS` when possible:
- if `$ARGUMENTS` explicitly names or describes a language (e.g. "русский",
  "на русском", "English", "in German"), use that language and skip the Step 0
  language question;
- if `$ARGUMENTS` is clearly written in a natural language (e.g. Russian text),
  infer and use that language and skip the question;
- if no language can be determined from `$ARGUMENTS` (empty or only IDs/model
  names), ask the Step 0 language question first.

If arguments are ambiguous, ask a clarifying question via the `question` tool.
Confirm proposed changes before applying.

Use the `question` tool for every question — never ask questions as plain text.
Do not modify any files until the user finishes answering.

## Agents to configure

Always cover all 8 agents in `.opencode/agents/`:

| Agent ID | Role |
|---|---|
| `spec-writer` | Spec generation (primary) |
| `planner` | Planning and task breakdown (primary) |
| `build-smart` | Build orchestrator (primary) |
| `build-reasoning` | Complex/safety-critical task executor (subagent) |
| `build-fast` | Mechanical task executor (subagent) |
| `code-reviewer` | Five-axis code review persona (subagent) |
| `security-auditor` | Security review persona (subagent) |
| `test-engineer` | Test coverage persona (subagent) |

A model value is `provider/model` or `provider/model#variant` (variant is the
effort/thinking level such as `low`, `medium`, `high`, `max`), or `inherit`
(no `model` field — inherits the parent/session model).

## Step 0 — Ask setup language first

Skip this step only if the setup language was determined from `$ARGUMENTS`
(see above). Otherwise this must be the very first question, before anything
else. Use the `question` tool:

- header: `Language (or type your own)`
- question: `Which language should I use for this setup? Choose English, or pick the free-form "Type your own answer" option and enter your language (e.g. Русский, Deutsch).`
- options:
  - `English` — `Use English for all questions and summaries`
- Do NOT add a separate "Other language" option — the question tool adds the
  free-form `Type your own answer` option automatically. If the free-form answer
  is empty, ask again using the same question.

Use the chosen language for all subsequent questions, option descriptions,
summaries, and replies. Keep provider IDs, model IDs, agent IDs, and config keys
unchanged.

## Step 1 — Discover what OpenCode actually has

Do not assume any provider or model. Inspect the live OpenCode state:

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
- Do not print API keys or other secrets from `settings` — only summarize
  providers, model refs, properties, variants, and costs.

## Step 2 — Let the user choose providers (multi-select)

- If only **one** provider is available in OpenCode: do not ask a provider
  question. Explicitly tell the user in the chosen language that only one
  provider is available and that you will use it (show its name/id), then
  continue.
- If there are multiple available providers: ask a single `question` with
  `multiple: true` so the user can choose one or more preferred providers.
  - Include **only** the available providers discovered in Step 1 as options.
    Never offer unavailable providers.
  - Each option description should include the provider name/id and useful
    details such as number of tool-capable models and a couple of example
    models with variants.
  - If the user types a provider that is not in the available list, reject it
    and ask again using only the available options.
- All model suggestions in later steps must come only from the selected
  providers.

## Step 3 — Show model properties and explain role requirements

Before asking for agent models, show a compact summary of the available
tool-capable models from the selected providers with their properties:
model ref (`provider/model`), name, effort variants, tool support, context/output
limits, and cost (input/output). This makes clear why a model is recommended.

Requirements by role:

- `spec-writer`, `planner`, `build-smart`, `build-reasoning`:
  MUST have `capabilities.tools === true`; SHOULD support reasoning/thinking
  variants (`high`/`max` or similar); prefer large context and strong reasoning.
- `build-fast`: MUST have tools; prefer fast/cheap models and low/no effort
  (`medium`/`low`/`none` if available) for mechanical tasks.
- `code-reviewer`, `security-auditor`, `test-engineer`: MUST have tools;
  prefer strong reasoning models with medium/high effort, or `inherit`.

As the model helping with setup, give an explicit recommendation for every
agent, explaining which properties drove it (tools, variants/effort, context,
cost/speed).

## Step 4 — Detect initial vs repeated setup

Find the effective project config: `.opencode/opencode.json(c)` first, then
`opencode.json(c)` in the project root. Read it if it exists and check whether
its `agents` map has bindings for any of the 8 agents above.

- **Initial setup** — no config file, or no agent bindings configured yet.
- **Repeated setup (reconfigure)** — a config file exists with agent bindings.
  Tell the user which mode was detected.

## Step 5 — Propose options and ask questions

For each role, build 3–5 suggested options from the tool-capable models of the
selected providers, using `provider/model#variant` only with variants that
exist for that model (omit `#variant` if the model has no variants). Put the
recommended option first and include its properties/rationale in the option
description (e.g. `tools, high/max effort, 200k context, low cost`). Always
include an `inherit` option. The `question` tool automatically adds a free-form
custom answer option — do not add a separate "custom" option. Tell the user
they can also type any `provider/model` or `provider/model#variant` manually.

### Initial setup

Ask all 8 role questions in one `question` call (`questions` array), with the
recommended option first and alternatives + `inherit` after it.

### Repeated setup

1. Show a compact table of current bindings for all 8 agents (`model` or
   `inherit`) and the config file path.
2. Ask what to change:
   - `Edit all agents`
   - `Edit one agent`
   - `Cancel — keep current config`
3. Edit one agent:
   - Ask which agent (include its current model in each option description).
   - Ask model+effort for that agent, with its current value first, then
     recommendations from the selected providers, then `inherit`.
4. Edit all agents:
   - Ask all 8 role questions in one `question` call, current values first.
5. Cancel: stop without changing files.

### Free-form and follow-up handling

- If the answer is `inherit`/empty → remove the agent's `model` field.
- If the user types a model not in the discovered list, don't block: ask a
  short confirmation (Use as typed / Re-enter / Cancel).
- If the typed/selected model matches a discovered model that has variants and
  the answer has no `#variant`, ask which effort variant to use, offering the
  model's variant IDs plus "model default (no variant)".

## Step 6 — Apply changes

1. If a config file already exists, back it up before writing:
   `cp -a <config> <config>.bak.$(date +%Y%m%d-%H%M%S)`
2. If no config exists, create `opencode.json` in the project root. Otherwise
   edit the existing file in place (`.opencode/opencode.json(c)` wins over
   root). Preserve all unrelated fields: `$schema`, `model`, `provider`, `mcp`,
   `plugins`, `permissions`, existing `instructions`, non-managed agents, and
   non-model keys inside managed agent entries. For JSONC files preserve comments
   and use targeted edits instead of rewriting the whole file.
3. Ensure `$schema` is `https://opencode.ai/config.json`.
4. Ensure `instructions` contains `.opencode/AGENTS.md`.
   - If any selected agent model uses an Ollama provider, add
     `.opencode/providers/ollama.md` if that file exists.
   - If no selected model uses Ollama, remove `.opencode/providers/ollama.md`
     from `instructions` if present.
   - Preserve all other instruction entries.
5. Update the `agents` map:
   - model answer → set `"model": "<provider/model#variant>"`
   - `inherit` → remove the `model` key for that agent, keeping other fields
   - preserve entries for agents not being edited
6. Write valid JSON (2-space indentation) and validate it (for plain JSON, e.g.
   `python3 -m json.tool opencode.json >/dev/null`).
7. Print a short summary in the chosen setup language: config path,
   initial/repeated mode, backup path if created, and resulting model/effort
   (or `inherit`) for all 8 agents. Mention config reloads live and can be
   checked with `/agents`.
