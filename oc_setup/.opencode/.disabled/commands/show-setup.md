---
description: Show setup commands (/setup-flow, /setup-check, /setup-sync, /setup-agents) again (switch to /hide-setup)
---

!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/toggle-setup-commands.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/toggle-setup-commands.sh" ]; then bash "$d/.opencode/scripts/toggle-setup-commands.sh" show "$d"; else echo "MISSING: toggle-setup-commands.sh not found."; fi`

Report the result above to the user clearly in the user's language. If the setup commands were already visible, say so explicitly. Do not run any other workflow.
