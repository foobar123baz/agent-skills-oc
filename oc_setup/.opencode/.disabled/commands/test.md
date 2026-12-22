---
description: (Step 3) Run TDD workflow — write failing tests, implement, verify. For bugs, use the Prove-It pattern.
---

<!-- oc-gate: test agent=tdd-engineer -->
!`d="$PWD"; while [ "$d" != "/" ] && [ ! -f "$d/.opencode/scripts/setup-status.sh" ]; do d=$(dirname "$d"); done; if [ -f "$d/.opencode/scripts/setup-status.sh" ]; then bash "$d/.opencode/scripts/setup-status.sh" "$d"; else echo "SETUP_STATUS: not_configured — run /setup-flow before using this command."; fi`

If that output starts with `SETUP_STATUS: not_configured`, stop immediately and tell the user to run the missing setup command(s) named in that line (`/setup-flow` and/or `/setup-agents`) first — do not start this command's workflow.


Follow the `tdd-engineer` agent workflow and load the `test-driven-development` skill.

For new features:
1. Write tests that describe the expected behavior (they should FAIL)
2. Implement the code to make them pass
3. Refactor while keeping tests green

For bug fixes (Prove-It pattern):
1. Write a test that reproduces the bug (must FAIL)
2. Confirm the test fails
3. Implement the fix
4. Confirm the test passes
5. Run the full test suite for regressions

Green unit tests are not proof for integration changes. When the change crosses
a service/API/DB/queue/CLI/UI boundary, verify the integration path with
`/test-e2e` (real services with rollback or mocks, confirmed with the user).

Fixes follow the same commit policy as `/build` (see `.opencode/FLOW.md`):
resolve `never` / `ask-each-commit` / `auto` / `decide-before-build` (ask once
via `question` at the start if `decide-before-build`), commit only verified
fixes, use the configured message format, and obey `commit_tests: false` — never
stage or commit test files; leave them uncommitted and list them.
