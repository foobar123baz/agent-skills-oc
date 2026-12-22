---
description: (Step 3) Verify integration changes end-to-end — real services with state rollback or mocks, after confirming what is real and what is mocked
---

<!-- oc-gate: test-e2e agent=e2e-engineer -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Follow the `e2e-engineer` agent workflow.

Verify the changed or added integration paths end-to-end. Passing unit tests
are not proof — exercise the real wiring, contracts, and side effects:

1. Find the integration changes in `$ARGUMENTS`, staged/unstaged changes,
   recent commits, and the active task (`.as_task/`). List changed boundaries:
   API/HTTP, DB/migrations, queues/events, external services, CLI, config, or
   UI/backend flows.
2. Inspect the existing e2e/integration harness, fixtures, docker-compose,
   scripts, and env config.
3. Use the `question` tool to confirm with the user what is real vs mocked in
   the target environment, where config lives, how real-service state is
   isolated and rolled back, and whether mocks should be temporary or kept.
   Do not guess and do not ask for secrets inline.
4. Run concrete scenarios against real services with verified rollback, or
   against mocks/fakes at external boundaries (not mocking the code under
   test). Restore all state and verify cleanup.
5. If a scenario exposes a real defect in the changed integration code, fix
   it with the TDD/Prove-It loop, re-run the scenario and relevant checks, then
   handle the commit with the same policy as `/build`: resolve
   `never` / `ask-each-commit` / `auto` / `decide-before-build` (ask once via
   `question` at the start if `decide-before-build`), use the configured message
   format, and obey `commit_tests: false` — never stage or commit test files;
   leave them uncommitted and list them. Environment/mock/config failures are
   reported as `BLOCKED`, not "fixed" in code.
6. Report `PASS | FAIL | PARTIAL | BLOCKED` with evidence, commands run,
   what was real vs mocked, state-restore status, fixes/commits, and gaps.

Scope / arguments: $ARGUMENTS
