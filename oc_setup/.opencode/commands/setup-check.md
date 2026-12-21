---
description: Check setup consistency — compare .opencode/.setup state, skills/commands/agents dirs, FLOW.md and opencode config (read-only)
---

!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-state.js" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-state.js" ]; then node "$d/.opencode/scripts/setup-state.js" check; else echo "MISSING: setup-state.js not found."; fi`

Report the script output clearly in the user's language. This command is read-only: do not move files or edit setup files. It is shown by default (unless hidden via `/hide-setup`, revealed via `/show-setup`). If setup configs are missing or incomplete, report exactly which files in `.opencode/.setup/` are present and which are missing, and suggest `/setup-flow` or copying them from another project. If issues are found, list them and suggest `/setup-sync` for setup drift that can be reconciled.
