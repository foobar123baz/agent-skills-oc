---
description: Archive the active spec and plan from .as_task using the configured archive dir and name format
---

Archive the active task artifacts in `.as_task/` (spec, plan, todo, status, and any active spec variants) into the archive directory configured in `.opencode/FLOW.md` under `## Archive`.

Arguments: $ARGUMENTS

Defaults: `dir: .as_archive`, `format: <dt>_<short_description>`, `dt: created`, `dt_format: %Y-%m-%d`.

1. Check `.opencode/FLOW.md` `## Archive` for `dir`, `format`, `dt`, `dt_format`. CLI arguments override those defaults:
   - `/archive [short_description]` — short description is 2-4 words (longer values are clamped to the first 4 words); if omitted, derive a short slug from the active spec title.
   - `--dir <dir>` — archive root relative to the project root.
   - `--format <template>` — supports `<dt>`, `<short_description>`, and `<sd>`; omit `<dt>` or use `--no-dt` to archive without a date prefix.
   - `--dt created|modified|now|none|<literal date>` — `created` is the default; `modified` uses the spec file's mtime; `now` uses today; `none` omits the date; any other value is used verbatim.
   - `--dt-format <strftime>` — date format for `created`/`modified`/`now`.
2. If a short description is missing and the spec title is unavailable or ambiguous, ask the user with the `question` tool for a 2-4 word description before running the script.
3. Run the helper script with safely quoted arguments:
   `bash .opencode/scripts/archive-task.sh ...`
4. Report the moved source files and the destination path in the user's language. If `.as_task/` is empty, tell the user there is no active spec/plan to archive. `.as_task/language.json` is prompt-mode language state and stays in `.as_task/` (not archived).
