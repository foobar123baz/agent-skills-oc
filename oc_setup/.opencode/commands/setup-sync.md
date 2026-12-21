---
description: Sync project files with saved setup state (.opencode/.setup) — skills, commands, agents, FLOW.md, opencode config
---

!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-state.js" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-state.js" ]; then node "$d/.opencode/scripts/setup-state.js" sync; else echo "MISSING: setup-state.js not found."; fi`

This command is shown by default (unless hidden via `/hide-setup`, revealed via `/show-setup`). Report the script output clearly in the user's language: applied changes, backups, and any remaining issues that need manual action (for example, JSONC config or missing `.opencode/.setup/agents.json`). If no setup configs exist or some are missing, tell the user exactly which `.opencode/.setup/` files are missing.

`.opencode/.setup/` is the portable setup state folder (`settings.json`, `flow.json`, `agents.json`). Copy it from another project into a clean project that has the kit, then run `/setup-sync` to apply the saved roles, skills, build mode, commands, active agents, `FLOW.md`, and effective `opencode.json` instructions/agent models.
