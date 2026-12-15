# ONBOARDING — Bold IDP (read at session start)

Canonical entry point. Detailed material lives in [`reference/`](reference/) — open it on demand.

## 1. The 5 commands of record

```
python .agent/tools/ctx.py report                       # startup context audit
python .agent/tools/ctx.py index                        # rebuild skill/docs indexes
python .agent/tools/ctx.py focus <scope>                # narrow to a subset of files
python .agent/tools/ctx.py budget note --task T-xxx     # per-task budget ledger
python3 .agent/tools/harness.py doctor
python3 .agent/tools/harness.py gate run --lane inner --task T-xxx
python3 .agent/tools/harness.py gate run --lane all --scope full --task T-xxx
python3 .agent/tools/task.py status | next | done
```

Use `python3`. Some machines, including the cloud sandbox, have no `python` command.

## 1a. Gates (`.agent/harness.yaml`)

| Lane | Gates, in run order | When |
|---|---|---|
| inner | `00-install`, `01-typecheck`, `02-lint`, `03-build`, `04-tests`, `05-syncfusion-license`, `06-syncfusion-banner`, `07-harness-verify` | Every change |
| outer | `08-docker-build`, then `09-image-smoke` | Full verification, CI, before a PR |

- A run stops at the first failing blocking gate. `--keep-going` runs the rest.
- A missing tool or a timeout records `NOT RUN`, never `PASS`. The default gate timeout is 900 seconds.
- When a gate fails, stop and ask the user: fix or skip? (`policies/gate-failure-ask-user.md`).
- An inner-lane run alone leaves the verdict `partial`, so `task.py done` needs a full run.
- Changes to `Dockerfile`, `nginx.conf.template`, `.dockerignore` or `Jenkinsfile` are held for human approval.
- After a reviewed control-plane change, run `harness.py cp-lock`. After a gate or dependency change, run `harness.py lock`.

## 2. The 4 source-of-truth files (open only when needed)

| When | File |
|---|---|
| starting a task | `.agent/PROJECT-STATE.md` |
| routing a task | `.agent/task-loop.md` |
| editing a contract | `docs/brd/Business-Requirements.md` |
| authoring a spec | `openspec/specs/INDEX.md` |

Everything else lives in `reference/` — read on demand, not at start.

## 3. Skill discipline

- 64 skills available in **`.agent/skill-library/`**. Index: `.agent/skills/INDEX.md`.
- The agent does **not** load any skill body automatically.
- Open a skill **only when** the task description names it (or the agent decides the task is impossible without it).

## 4. Token budget (per task)

Default caps (override in `.agent/budget.yaml`):

- `max_retries`: 3
- `max_context_mb`: 3
- `warn_pct`: 70

When `ctx.py budget check` returns 3, **stop**. Summarise, then ask the user.

## 5. Tests

Vitest emits JUnit XML. The agent reads **only** `.agent/evidence/tests/summary.json` (≤25 lines). Full logs land in `.agent/evidence/tests/full.log` — read the failing test's section only.

## 6. Source scope

Use `ctx.py focus feature/<name>` to scope to a single feature folder; or `ctx.py focus app|features|services|shared|store` to scope to a top-level area.

## 7. Never invent scope

Same rule as before. If the task is bigger than you thought, emit a new task and stop.

## Naming & PR Standard

Restates `AGENTS.md` rule 10 (policy: `.agent/policies/branch-and-pr.md`). No new rules.

- Branch `IDP-<ID>`. In a Bold Create workspace the preset branch is used instead; see the policy.
- Commit `<ID>: <summary>`.
- PR title `Bug(<ID>):` / `Feature(<ID>):`.
- PR body = `.agent/pr-templates/bug.md` or `.agent/pr-templates/feature.md`, as-is.
- `<ID>` = ADO work item id or tracking issue (digits).
- Create PRs with the cloud agent's built-in integration.
