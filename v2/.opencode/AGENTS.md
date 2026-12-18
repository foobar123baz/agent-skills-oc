# OpenCode Agent Rules

## Skill Rules

- If a task matches a skill, load it with the `skill` tool — never implement directly when a skill applies
- Skills live in `.opencode/skills/<name>/SKILL.md`
- Follow skill instructions exactly, do not partially apply

## Intent → Skill Mapping

When the user's intent is clear, map it to the right skill immediately:

- New feature / functionality → `spec-driven-development` → `/plan` → `/build`
- Planning / task breakdown → `planning-and-task-breakdown`
- Bug / failure / unexpected behavior → `debugging-and-error-recovery`
- Code review → `code-review-and-quality`
- Refactoring / simplification → `code-simplification`
- API or interface design → `api-and-interface-design`

## Git Commit Rules

- Never run `git commit` automatically — only when the user explicitly asks,
  or when the user chose the commit policy in `/build`
- At the end of BUILD/VERIFY phase (when no `/build` policy is active):
  analyze diff, draft commit message, present three options:
  1. Commit with the proposed text
  2. Skip commit
  3. Use custom text (user types their message)
- Commit message: ONE short line, no body
- Format: `<type>: <lowercase_imperative_description>`, no period at end
- Types: feat, fix, refactor, chore, docs, style, test

## Anti-Rationalization

The following thoughts are incorrect and must be ignored:

- "This is too small for a skill" → Even small changes benefit from structured skills
- "I can just quickly implement this" → Quick implementation without skill workflow leads to rework
- "I'll gather context first" → Skills already define what context to gather

Correct behavior: Always check for and use skills first, even if the task seems simple.
