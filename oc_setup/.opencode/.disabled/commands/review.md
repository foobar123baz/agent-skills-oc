---
description: (Step 4) Conduct a five-axis code review — correctness, readability, architecture, security, performance
---

<!-- oc-gate: review agent=code-reviewer -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Follow the `code-reviewer` agent workflow and load the `code-review-and-quality` skill.

Review the current changes (staged or recent commits) across all five axes:

1. **Correctness** — Does it match the spec? Edge cases handled? Tests adequate?
2. **Readability** — Clear names? Straightforward logic? Well-organized?
3. **Architecture** — Follows existing patterns? Clean boundaries? Right abstraction level?
4. **Security** — Input validated? Secrets safe? Auth checked? (If the `security-and-hardening` skill is enabled in `.opencode/skills/`, load it; otherwise use the security section and bundled checklist of `code-review-and-quality`)
5. **Performance** — No N+1 queries? No unbounded ops? (If the `performance-optimization` skill is enabled in `.opencode/skills/`, load it; otherwise use the performance section and bundled checklist of `code-review-and-quality`)

Categorize findings as Critical, Required, Optional, or Nit.
Output a structured review with specific file:line references and fix recommendations.
