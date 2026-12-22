# Orchestration Patterns

Reference catalog of agent orchestration patterns this kit endorses, plus anti-patterns to avoid. Read this before adding a new slash command that coordinates multiple personas, or before introducing a new persona that "wraps" existing ones.

The governing rule: **the user (or a slash command) is the orchestrator. Personas do not invoke other personas.** Skills are mandatory hops inside a persona's workflow.

---

## Endorsed patterns

### 1. Direct invocation (no orchestration)

Single persona, single perspective, single artifact. The default and the cheapest option.

```
user → code-reviewer (subagent) → report → user
```

**Use when:** the work is one perspective on one artifact and you can describe it in one sentence.

**Examples:**
- "Review this PR" → `code-reviewer`
- "Find security issues in `auth.ts`" → `security-auditor`
- "What tests are missing for the checkout flow?" → `test-engineer`
- "Implement this test-first" → `tdd-engineer`
- "Verify this API change end-to-end" → `e2e-engineer`

**Cost:** one round trip. The baseline you should always compare orchestrated patterns against.

---

### 2. Single-persona slash command

A slash command that wraps one persona or agent with the project's skills. Saves the user from re-explaining the workflow every time.

```
/review  → code-reviewer agent + code-review-and-quality skill → report
/test    → tdd-engineer agent + test-driven-development skill → tests + fix
/test-e2e → e2e-engineer agent → real/mocked e2e verification report
/spec    → spec-writer primary agent → .as_task/SPEC.md
```

**Use when:** the same single-persona invocation happens repeatedly with the same setup.

**Examples in this kit:** `/spec`, `/plan`, `/test`, `/test-e2e`, and `/review` select dedicated primary agents through the workflow command's gate marker `agent=<agent>` (or command frontmatter `agent:` where no gate is used); `/build` runs in the current session, `/build-orch` selects the `build-orch` primary agent; `/code-simplify` loads its skill in the current session.

**Cost:** same as direct invocation. The slash command is just a saved prompt.

**Anti-signal:** if the slash command's body is mostly "decide which persona to call," delete it and let the user call the persona directly.

---

### 3. Parallel fan-out with merge

Multiple personas operate on the same input concurrently, each producing an independent report. A merge step (in the main agent's context) synthesizes them into a single decision.

```
                    ┌─→ code-reviewer    ─┐
/ship → fan out  ───┼─→ security-auditor ─┤→ merge → go/no-go + rollback
                    └─→ test-engineer    ─┘
```

**Use when:**
- The sub-tasks are genuinely independent (no shared mutable state, no ordering dependency)
- Each sub-agent benefits from its own context window
- The merge step is small enough to stay in the main context
- Wall-clock latency matters

**Examples in this kit:** `/ship`.

In OpenCode V2, subagents always run in the background. Start the fan-out with
multiple `subagent` tool calls in a single assistant turn; the calls return
immediately and the parent receives each child's report when it goes idle.

**Cost:** N parallel sub-agent contexts + one merge turn. Higher than direct invocation, but faster wall-clock and produces better reports because each sub-agent stays focused on its single perspective.

**Validation checklist before adopting this pattern:**
- [ ] Can I run all sub-agents at the same time without ordering issues?
- [ ] Does each persona produce a different *kind* of finding, not just the same finding from a different angle?
- [ ] Will the merge step fit in the main agent's remaining context?
- [ ] Is the user's wait time long enough that parallelism is actually noticeable?

If any answer is "no," fall back to direct invocation or a single-persona command.

---

### 4. Sequential pipeline as user-driven slash commands

The user runs slash commands in a defined order, carrying context (or commit history) between them. There is no orchestrator agent — the user IS the orchestrator.

```
user runs:  /spec  →  /plan  →  /build (or /build-orch)  →  /test  →  /test-e2e (when needed)  →  /review  →  /ship
```

**Use when:** the workflow has dependencies (each step needs the previous step's output) and human judgment between steps adds value.

**Examples in this kit:** the entire DEFINE → PLAN → BUILD → VERIFY → REVIEW → SHIP lifecycle.

**Cost:** one context per step. Free for the orchestration layer because there is no orchestrator agent.

In OpenCode V2 a command can switch the current session to a primary agent
(`agent:` in command frontmatter), or run in a fresh child session with
`subagent: true`. Use a new session per stage when you want fully isolated
contexts.

**Why not automate it:** an LLM "lifecycle orchestrator" would (a) lose nuance between steps because it has to summarize for hand-off, (b) skip the human checkpoints that catch wrong-direction work early, and (c) double the token cost via paraphrasing turns.

---

### 5. Research isolation (context preservation)

When a task requires reading large amounts of material that shouldn't pollute the main context, spawn a research sub-agent that returns only a digest.

```
main agent → research sub-agent (reads 50 files) → digest → main agent continues
```

**Use when:**
- The main session needs to stay focused on a downstream task
- The investigation result is much smaller than the input it consumes
- The decision quality benefits from the main agent having room to think after

**Examples:** "Find every call site of this deprecated API across the monorepo," "Summarize what these 30 ADRs say about caching."

**Cost:** one isolated sub-agent context. Worth it any time the alternative is loading hundreds of files into the main context.

**In OpenCode V2, use the built-in `explore` subagent** rather than defining a custom research persona. `explore` is a read-only subagent-mode agent purpose-built for codebase search and analysis. Define a custom research subagent only when `explore` doesn't fit (e.g. you need a domain-specific system prompt the model wouldn't infer).

---

## OpenCode V2 compatibility

This catalog is harness-agnostic, but it is written for OpenCode V2. Here is how each pattern maps onto OpenCode V2's primitives — and where the platform helps enforce our rules.

### Where personas live

Custom agents go in `.opencode/agents/<id>.md` (project) or
`~/.config/opencode/agents/<id>.md` (global). Markdown agents are discovered
automatically; the file path gives the agent ID unless frontmatter sets `name`.
The Markdown body becomes the agent's system prompt.

Set `mode` explicitly:

- `primary` — runs as the main agent for a session (e.g. `spec-writer`, `planner`, `tdd-engineer`, `e2e-engineer`, `build-orch`)
- `subagent` — can only be launched as a child session via the `subagent` tool (e.g. `build-reasoning`, `build-fast`, `security-auditor`, `test-engineer`)
- `all` — either (e.g. `code-reviewer`: `/review` primary agent and `/ship` subagent)

### Subagents and background execution

OpenCode V2 launches child sessions with the `subagent` tool. Supply the agent
ID, a short description, and a complete prompt. Subagents always run in the
background: the call returns immediately with a `sessionID`, and the parent
receives a message when the child goes idle (and again after later rounds of
work). Pass the child's `sessionID` to continue that conversation.

- Only agents with `mode: subagent` (or `all`) can be launched via `subagent`.
- Access is controlled by permissions: action `subagent`, resource = agent ID
  (for example `{ "action": "subagent", "resource": "build-reasoning", "effect": "allow" }`).
- Nested subagents are possible up to the configured depth (`experimental.subagent_depth`);
  keep orchestration depth at one in this kit.
- OpenCode V2 has no built-in peer-to-peer Agent Teams. For collaborative
  investigation, run independent subagents in parallel and let the parent
  synthesize results and launch targeted follow-up calls.

### Platform-enforced rules

OpenCode V2 gives you configuration hooks to enforce this catalog's rules:

- **Only subagent-mode agents can be launched via `subagent`** — primary agents
  cannot be misused as hidden workers.
- **Permissions restrict `subagent` launches per agent ID.** To prevent a
  persona from spawning other agents, add
  `{ "action": "subagent", "resource": "*", "effect": "deny" }` to its
  permissions.
- **Deep trees are limited by `experimental.subagent_depth`.** Do not rely on it
  alone; keep the one-level convention and deny `subagent` on leaf personas.
- Personas are still expected to recommend follow-up passes in their reports
  rather than invoking another persona directly.

### Built-in agents to know about

Before defining a custom agent, check whether a built-in covers the role:

| Built-in | Mode | Purpose |
|----------|------|---------|
| `build` | primary | Default coding agent |
| `plan` | primary | Planning agent; read-only on normal project files |
| `explore` | subagent | Read-only codebase search and analysis. Use this for Pattern 5 (research isolation). |
| `general` | subagent | Multi-step research and work with broad tool access |

Hidden `compaction`, `title`, and `summary` agents perform maintenance and cannot
be selected directly. Don't redefine built-ins; layer your specialist personas
(`spec-writer`, `planner`, `tdd-engineer`, `e2e-engineer`, `build-orch`,
`code-reviewer`, `security-auditor`, `test-engineer`) on top of them.

### Agent configuration fields

Markdown agents in OpenCode V2 use frontmatter fields such as:

- `description` — shown when choosing/launching agents
- `mode` — `primary`, `subagent`, or `all`
- `model` — optional `provider/model` or `provider/model#variant`
- `permissions` — ordered rules `{ action, resource, effect }` with
  `allow`/`ask`/`deny`; use for tool access and `subagent` restrictions
- `steps` — maximum model steps
- `hidden` — hide from normal agent listings
- `color`, `disabled`, `request`

Put the system prompt in the Markdown body (or use `system` in JSON config).
Claude-specific fields such as `tools`, `disallowedTools`, `mcpServers`,
`hooks`, `permissionMode`, `skills`, `memory`, `maxTurns`, `background`,
`effort`, and `isolation` are not OpenCode V2 agent fields — use `permissions`,
`mode`, and `model` instead.

### Spawning multiple subagents in parallel

In OpenCode V2, parallel fan-out (Pattern 3) means issuing **multiple `subagent`
tool calls in a single assistant turn**. Each child runs in the background and
reports back when done. `/ship` calls this out explicitly; any new orchestrator
command should do the same.

---

## Worked example: competing-hypothesis investigation with fresh-context subagents

This example shows when to fan out independent investigations instead of using
`/ship`'s verdict-oriented review. The two patterns look similar from a distance
— both spawn several agents — but the value comes from a different place.

### The scenario

> *Checkout occasionally hangs for ~30 seconds before completing. It happens roughly once every 50 sessions. No errors in logs. Started after last week's release.*

Plausible root causes (mutually exclusive, all fit the symptoms):

1. A race condition in the new payment-confirmation flow
2. An auth check that occasionally falls through to a slow synchronous network call
3. A missing index on a query that scales with cart size
4. A flaky third-party API where the SDK retries silently before timing out

A single agent will pick the first plausible theory and stop investigating. A `/ship`-style review fans out by perspective, but all reviewers see the same artifact and their reports never challenge each other — so a wrong theory can survive.

Instead, launch independent subagents with fresh contexts, one focused on each
hypothesis, and instruct each to **try to disprove** its assigned hypothesis and
report evidence. The parent merges findings and launches follow-up subagents on
the surviving theory.

### Why this is *not* a `/ship` job

| | `/ship` (review fan-out) | Hypothesis fan-out |
|--|--------------------------|--------------------|
| Sub-agents see | The same diff, different lenses | Different hypotheses and evidence to check |
| Output | Three independent reports → one merge | Evidence for/against each hypothesis → elimination → root cause |
| Right when | You want a verdict on a known artifact | You want to *find* the artifact among hypotheses |

`/ship` is a verdict; hypothesis fan-out is an investigation.

### Setup

No special environment flags are needed. The personas/agents used must have
`mode: subagent` (or `all`). If you want dedicated investigators, add custom
agents under `.opencode/agents/` with read-only permissions.

### The trigger prompt

Ask the main agent in natural language:

```
Users report checkout hangs for ~30 seconds intermittently after last
week's release. No errors in logs.

Investigate with competing hypotheses. Launch four independent subagents
in parallel via the subagent tool — one per hypothesis:

  1. race condition in the new payment-confirmation flow
  2. auth check falling through to a slow synchronous network call
  3. missing index on a cart-size query
  4. flaky third-party API whose SDK retries silently

Ask each subagent to try to disprove its hypothesis and return concrete
evidence. Also launch test-engineer to propose tests that would
distinguish between the hypotheses. After reports come back, merge the
evidence and launch targeted follow-ups on the strongest surviving theory.
```

The `subagent` calls return `sessionID`s immediately; the parent can keep
working or wait for reports, then pass a child's `sessionID` to continue the
same conversation with a sharper follow-up question.

### What happens

1. Each subagent runs in its own fresh context and explores the codebase from its assigned hypothesis angle.
2. Each returns a concise report with evidence for or against its hypothesis.
3. The parent merges the reports, eliminates disproved theories, and launches targeted follow-up subagents (or continues existing child sessions by `sessionID`) on the survivor.
4. `test-engineer` proposes a focused integration test for the leading theory, which the parent or a worker runs to verify before declaring consensus.
5. The parent synthesizes the converged finding and presents it to you.

Unlike a team-chat setup, subagents do not message each other directly in
OpenCode V2; the parent is the coordinator and relays questions between them.

### Cost expectation

Several subagent contexts plus one or two follow-up rounds cost noticeably more
than the same personas spawned as a single `/ship` fan-out. The justification is
*quality of conclusion* — for production debugging where the wrong fix is
expensive, the extra tokens are a bargain. For a routine PR review, stick with
`/ship`.

### Anti-pattern in this scenario

Do **not** rebuild this as a `/debug` slash command that blindly fans out review
personas and merges their independent reports — that is just `/ship` with a
different name and loses the adversarial, hypothesis-per-agent framing. If this
workflow keeps coming up, document the trigger prompt as a snippet rather than
wrapping a mis-specified fan-out in a slash command.

### When *not* to fan out for hypotheses

- Production-bound verdict on a known diff → use `/ship`.
- One specialist perspective on one artifact → direct invocation.
- Sequential lifecycle (spec → plan → build) → user-driven slash commands (Pattern 4).
- Read-heavy research with a small digest → built-in `explore` subagent.

Reach for hypothesis fan-out only when independent investigators **need** to
challenge each other's theories through the parent to produce the right answer.

---

## Anti-patterns

### A. Router persona ("meta-orchestrator")

A persona whose job is to decide which other persona to call.

```
/work → router-persona → "this needs a review" → code-reviewer → router (paraphrases) → user
```

**Why it fails:**
- Pure routing layer with no domain value
- Adds two paraphrasing hops → information loss + roughly 2× token cost
- The user already knew they wanted a review; they could have called `/review` directly
- Replicates the work that slash commands and intent mapping in `AGENTS.md` already do

**What to do instead:** add or refine slash commands. Document intent → command mapping in `AGENTS.md`.

---

### B. Persona that calls another persona

A `code-reviewer` that internally invokes `security-auditor` when it sees auth code.

**Why it fails:**
- Personas were designed to produce a single perspective; chaining them defeats that
- The summary the calling persona passes loses context the called persona needs
- Failure modes multiply (which persona's output format wins? whose rules apply?)
- Hides cost from the user

**What to do instead:** have the calling persona *recommend* a follow-up audit in its report. The user or a slash command runs the second pass.

---

### C. Sequential orchestrator that paraphrases

An agent that calls `/spec`, then `/plan`, then `/build` (or `/build-orch`), etc. on the user's behalf.

**Why it fails:**
- Loses the human checkpoints that catch wrong-direction work
- Each hand-off summarizes context — accumulated drift over a long pipeline
- Doubles token cost: orchestrator turn + sub-agent turn for every step
- Removes user agency at exactly the points where judgment matters most

**What to do instead:** keep the user as the orchestrator. Document the recommended sequence in `AGENTS.md` and let users invoke commands directly.

---

### D. Deep persona trees

`/ship` calls a `pre-ship-coordinator` that calls a `quality-coordinator` that calls `code-reviewer`.

**Why it fails:**
- Each layer adds latency and tokens with no decision value
- Debugging becomes a multi-level investigation
- The leaf personas lose context to multiple summarization steps

**What to do instead:** keep the orchestration depth at most 1 (slash command → personas). The merge happens in the main agent.

---

## Decision flow

When considering a new orchestrated workflow, walk this flow:

```
Is the work one perspective on one artifact?
├── Yes → Direct invocation. Stop.
└── No  → Will the same composition repeat?
         ├── No  → Direct invocation, ad hoc. Stop.
         └── Yes → Are sub-tasks independent?
                  ├── No  → Sequential slash commands run by user (Pattern 4).
                  └── Yes → Parallel fan-out with merge (Pattern 3).
                           Validate against the checklist above.
                           If any check fails → fall back to single-persona command (Pattern 2).
```

---

## When to add a new pattern to this catalog

Add a new entry only after:

1. You've used the pattern at least twice in real work
2. You can name a concrete artifact in this kit that demonstrates it
3. You can explain why an existing pattern wouldn't have worked
4. You can describe its anti-pattern shadow (what people will mistakenly build instead)

Premature catalog entries become aspirational documentation that no one follows.
