# Agent Setup Guide

This file is for AI agents working with this repository/kit. For the human-facing overview and usage guide, see [`README.md`](README.md). The rules file installed into target projects is `oc_setup/.opencode/AGENTS.md` (copied to `.opencode/AGENTS.md`).

Communicate with the user in the language of their message/command arguments (not English just because these docs are English); switch immediately if they switch. If the target project's `.opencode/.setup/settings.json` has a custom `language` value (not `prompt`/`auto`/empty), use it unless the user asks to switch. In prompt mode, `.opencode/plugins/language-state.ts` injects the saved language from `.as_task/language.json` into context and provides a `set_language` tool (the model reports the recognized language from the current message/real arguments; the plugin upserts the file); prompt-less commands (e.g. `/spec` or `/plan`) fall back to the saved previous-message language, or English when no language is saved yet.

## Helping a user configure a target repository

Follow this order and ask the user before making changes that overwrite their project files.

1. **Make sure the kit is installed.**
   - The only distributable target is `oc_setup/.opencode/`; copy it to `<target>/.opencode/`.
   - Target project should then have `.opencode/scripts/setup-state.js`, `.opencode/commands/setup-flow.md`, `.opencode/plugins/compaction-gate.ts`, `.opencode/plugins/language-state.ts`, `.opencode/AGENTS.md`, etc.
   - If the kit is missing, copy `oc_setup/.opencode/` into `<target>/.opencode/`. Preserve unrelated files if `.opencode/` already exists.
   - Do not copy unrelated local test/scratch directories or other project folders — only the kit directory.

2. **Choose the setup path.**
   - **Fresh setup:** run commands in this exact order:
     1. `/setup-flow` — interactive roles, skills, build workflow/run mode, workflow commands, compaction policy, commit policy; creates `.opencode/.setup/settings.json`, `.opencode/.setup/flow.json`, `.opencode/FLOW.md`, and enables `/setup-agents`.
     2. `/setup-agents` — interactive agent model/effort binding; creates `.opencode/.setup/agents.json` and updates `opencode.json`. It only becomes available after `/setup-flow` applies.
     3. `/setup-check` — verify setup consistency (read-only).
   - **Copying setup from another project (bootstrap):**
     1. Ensure the target has the kit's `.opencode/`.
     2. Copy `.opencode/.setup/` (`settings.json`, `flow.json`, `agents.json`) from the configured project to the target's `.opencode/.setup/`.
     3. Run `/setup-sync` — applies saved state to real files: moves skills/commands/agents between active and `.disabled/` dirs, regenerates `FLOW.md`, normalizes setup JSON, creates/updates `opencode.json` with backups.
     4. Run `/setup-check` — must report `SETUP_CHECK: ok`.
   - **Repairing drift:** run `/setup-check`; if it reports fixable drift, run `/setup-sync` and check again. `/setup-sync` is **state → real** only and is idempotent.

3. **Handle missing or hidden setup commands.**
   - If setup commands are hidden, run `/show-setup` to bring back `/setup-flow`, `/setup-agents`, `/setup-check`, `/setup-sync` (then `/hide-setup` hides them again).
   - If `.opencode/.setup/` is empty or partial, `/setup-check` and `/setup-sync` report exactly which files are present and which are missing:
     - no configs: tell the user setup has not been run and offer `/setup-flow` or copying `.opencode/.setup/`;
     - partial configs: report the exact present/missing files (`settings.json`, `flow.json`, `agents.json`). Missing `flow.json` means `/setup-sync` cannot apply flow state; missing `agents.json` means agent models cannot be synced until `/setup-agents` or copied.

4. **Do not skip the readiness gate.**
   - `bash .opencode/scripts/setup-status.sh` must return `SETUP_STATUS: ready` before workflow commands are used. It requires `flow.json` with `steps.apply: true` + `FLOW.md`, and `agents.json` with `steps.apply: true` + an effective `opencode.json(c)`.
   - Workflow commands are disabled until `/setup-flow` enables them; missing workflow commands are expected before setup. `/archive` is always available (never gated by setup or hidden by `/hide-setup`). Do not manually move command files except through `/setup-flow` or `/setup-sync`.

5. **After setup, use the workflow in order.**
   ```
   /spec → /plan → /build (or /build-orch) → /test → /review → /ship
   ```
   Active specs/plans live in `.as_task/`; starting `/spec` with active work offers `/archive` or continuing in the current spec, and `/archive` moves active artifacts to the configured archive folder (see `.opencode/FLOW.md` `## Archive`).
   Optional commands become available based on roles/skills: `/code-simplify`, `/a11y`, `/webperf`, `/constraints`. Read `.opencode/FLOW.md` before building: it defines `run_mode` (`auto`/`manual`/`ask`), compaction policy (`ask`/`always`/`never`), commit policy (`never`/`ask-each-commit`/`auto`/`decide-before-build`), `commit_tests`, archive defaults (`dir`, `format`, `dt`, `dt_format`), message format, granularity, and pre-commit checks. Workflow commands carry `<!-- oc-gate: ... -->` markers processed by `.opencode/plugins/compaction-gate.ts`: the gate asks/compacts in the current agent before switching to the command agent/model, and skips asking if the user compacted manually or there is no history; do not duplicate this question yourself.
   - With `commit_tests: false` (default), never stage or commit test files; stage explicit non-test files only and leave test changes uncommitted.
   - Do not silently change `.opencode/.setup/*.json`; it is the source of truth for `/setup-sync`.

6. **Avoid destructive/incorrect actions.**
   - Never delete `.opencode/.setup/` or its state files.
   - `/setup-sync` never invents missing configs; if a user wants a fresh setup with different roles/skills, run `/setup-flow` rather than hand-editing state.
   - Preserve unrelated fields in `opencode.json(c)` and existing instruction entries; JSONC configs may require manual edits (the sync tool reports this instead of rewriting comments).
   - If the user asks to change roles, skills, or build mode later, rerun `/setup-flow` (or `/setup-sync` if they copied state), then rerun `/setup-agents` if the active agent set changed, then `/setup-check`.

## Working on this kit repository itself

- Kit source lives in `oc_setup/.opencode/`. Root `README.md` is for humans; this file is the agent runbook; `oc_setup/.opencode/AGENTS.md` is the rules file copied into target projects.
- Do not commit unrelated local test/scratch directories — only `oc_setup/.opencode/` (the kit source) and repository docs belong in this repo.
- Before finishing changes, run:
  ```bash
  node oc_setup/.opencode/scripts/sync-shared-references.js --check
  node --check oc_setup/.opencode/scripts/setup-state.js
  bash -n oc_setup/.opencode/scripts/*.sh
  ```
- For setup changes, test the bootstrap in a temporary directory: copy `oc_setup/.opencode/` to `<tmp>/.opencode/`, copy a `.opencode/.setup/` fixture from another configured project (or create a minimal temporary fixture), run `node .opencode/scripts/setup-state.js sync`, then `node .opencode/scripts/setup-state.js check`.
- Keep commit messages in the repository style (`<type>: <lowercase_imperative>`), and do not commit test files unless explicitly requested.
