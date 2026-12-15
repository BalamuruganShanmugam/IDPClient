# Delivery Harness (client) - Spec & Debugging Map

> **Status:** `implemented`
> **Last updated:** 2026-12-11
> **Analyzed files:** `.agent/harness.yaml`, `.agent/tools/harness.py`, `.agent/tools/task.py`, `.agent/tools/context_gate.py`, `scripts/check-syncfusion-license.sh`, `scripts/check-syncfusion-banner.sh`, `scripts/check-image-smoke.sh`, `Dockerfile`, `.dockerignore`
> **Spec format:** `leaf-v3`
> **Feature routing:** harness and delivery tooling only. It does not own product behaviour under `src/**`.

### Index

| § | Section | Contents |
|---|---|---|
| 1 | Purpose | What the harness owns |
| 2 | Runtime State | Evidence, lock and context files |
| 3 | How It Should Work | Requirements `R1`-`R11` |
| 4 | How It Actually Works | Flows `F1`-`F4` |
| 5 | Where to Start Debugging | Symptom to entry point |
| 6 | Public API | Commands and files other tools rely on |
| 7 | Testing Checklist | Proof for `R1`-`R11` |
| 8 | Change History | Spec revisions |
| 9 | Files, Dependencies & Invariants | Files, tools, invariants |

---

## 1. Purpose

The harness decides whether a change in the client repository is verified. An agent or a developer runs real tools through `harness.py`. The tool output, not a narrated claim, decides pass or fail. `task.py done` refuses a task without passing evidence.

It owns the gate contract (`.agent/harness.yaml`), the gate runner, the Context Gate and the evidence files. It does not ship in the client Docker image and does not change product behaviour.

The design follows the bold-documents harness: fast checks run in the inner lane, and the Docker image checks run in the outer lane as blocking gates.

---

## 2. Runtime State

| File | Written by | Read by | What it means |
|---|---|---|---|
| `.agent/evidence/<task>/gate-summary.json` | `harness.py gate run` | `task.py done`, `task.py info` | Verdict of the last gate run for the task, with commit and tree fingerprint |
| `.agent/evidence/<task>/<gate>.log` | `harness.py gate run` | people, agents | Full command output of one gate |
| `.agent/evidence/context/<task>.json` | `harness.py context pass` | `context check`, `task.py done` | Which Context Gate steps passed |
| `.agent/harness.lock` | `harness.py lock` | `doctor`, `validate` | Tool versions, gate ids, config hash, repo fingerprint |
| `.agent/HARNESS-LOCK.json` | `harness.py cp-lock` | `harness.py verify` | SHA-256 of every control-plane file |

---

## 3. How It Should Work (Requirements)

| ID | Intent | When | Must end with |
|---|---|---|---|
| **R1** | Inner lane runs the fast checks | `gate run --lane inner` | Gates run in id order: `00-install`, `01-typecheck`, `02-lint`, `03-build`, `04-tests`, `05-syncfusion-license`, `06-syncfusion-banner`, `07-harness-verify`. Docker gates do not run |
| **R2** | Outer lane checks the image | `gate run --lane outer` or `--lane all --scope full` | `08-docker-build` runs before `09-image-smoke`. Both are blocking |
| **R3** | Stop on first blocking failure | A blocking gate fails and `--keep-going` is not set | Later gates are listed as not run. The agent asks the user to fix or skip |
| **R4** | A missing tool is never a pass | The gate's tool is not on PATH | Verdict `error`, shown as `NOT RUN`, with the install hint |
| **R5** | Long builds have a limit | A gate runs longer than its `timeoutSeconds` (default 900) | Verdict `error` with `timeout after <N>s` and a hint to raise `timeoutSeconds` |
| **R6** | Done needs full evidence | `task.py done` | Refused unless the last run covers every gate, passes, matches HEAD and the working tree, and `04-tests` passed |
| **R7** | Image paths need a human | A task changes `Dockerfile`, `nginx.conf.template`, `.dockerignore` or `Jenkinsfile` | `task.py done` holds the task for human approval |
| **R8** | Harness files stay out of the image | `docker build` | `.dockerignore` excludes `.agent/`, `HarnessReferance/`, `openspec/`, `docs/` and other non-build folders |
| **R9** | INDEX navigation | Context Gate SPEC step; `harness.py verify` | SPEC accepts only a leaf-v3 `Citable specs` row of `openspec/specs/INDEX.md`; task-spec copies (`FEAT-`/`BUG-`/`TASK-` folders), `Not specs` and `Not citable` paths are refused with the spec to use instead; a new, untracked leaf needs `--user-confirmed`. `verify` fails on a missing INDEX, a dangling INDEX path, a non-leaf-v3 citable spec, a duplicate spec id, an unlisted `spec.md` or a task-spec copy |
| **R10** | Tests and spec sync at done | `task.py done` for a feature, bugfix or incident that changed a product file under `src/` | Refused when no test file changed, when the linked spec is not updated (leaf-v3 kept, `# Implementation Log` row for the task), when another `openspec/specs/**/spec.md` changed, or when a new spec is not the linked, indexed one. ISOLATION needs `REGRESSION: <test>::<name>`, SCOPE needs `TESTS: <tests>`. `--override` skips none of these; only `--approved-by` (journalled) |
| **R11** | Lock coverage | `harness.py verify` | An edit to `.agent/tools/*.py`, `.agent/skills/<name>/SKILL.md` or `.agent/pr-templates/*.md` fails as `modified since lock` until `harness.py cp-lock` |

---

## 4. How It Actually Works (Data Flows)

### F1 - Inner lane

1. `harness.py gate run --lane inner --task T-xxx` loads `harness.yaml` and selects inner gates, sorted by id.
2. Each gate runs its `command` from the repository root with a timeout.
3. The parser (`exitcode`, `tsc`, `junit`) turns the output into metrics. The threshold decides pass or fail.
4. The runner writes `<gate>.log` and `gate-summary.json`. Outer gates appear under `gatesNotRun`, so the verdict is `partial`.
5. If `04-tests` failed, the runner prints the ask-the-user block from `policies/gate-failure-ask-user.md`.

### F2 - Full verification

1. `harness.py gate run --lane all --scope full --task T-xxx` runs the inner gates, then `08-docker-build`, then `09-image-smoke`.
2. `08-docker-build` runs `docker build -f Dockerfile -t bold-idp-client:harness .`.
3. `09-image-smoke` starts that image with a placeholder API upstream, then requires `GET /` to return 200 with the app shell and `nginx -t` to pass. The placeholder upstream is not contacted.
4. The verdict is `pass` only when every gate passed.

### F3 - Context Gate

`harness.py context start <type>` prints the routed workflow. The steps `ORIENT`, `ROUTE`, `REQUIREMENT`, `SPEC`, `SCOPE` or `ISOLATION`, and `LOCKED` must pass in order before `src/**` is read.

### F4 - Control-plane verify

`harness.py verify` (gate `07-harness-verify`) checks file hashes against `HARNESS-LOCK.json`, the gate contract, cross-references in frontmatter, that every Context Gate type routes to a workflow file, that every repository script a gate calls exists, and that the state files exist.

---

## 5. Where to Start Debugging (Entry Points)

| Symptom | Start at | Flow |
|---|---|---|
| A gate shows `NOT RUN` | `<gate>.log`, then the gate's `installHint` | F1 |
| `07-harness-verify` fails with "modified since lock" | `harness.py verify` output. Review the diff, then `harness.py cp-lock` | F4 |
| `task.py done` refuses with "stale" | Re-run the gates after the last edit | F1, F2 |
| Docker gate times out | Raise `timeoutSeconds` on `08-docker-build` | F2 |
| Smoke gate fails | `09-image-smoke.log`. The script prints the container log | F2 |

---

## 6. Public API

| Surface | Contract |
|---|---|
| `harness.py gate run --lane inner\|outer\|all --scope diff\|full --task <id> [--gate <id>] [--keep-going]` | Exit 0 only when the verdict is `pass` |
| `harness.py validate`, `lock`, `doctor`, `verify`, `cp-lock`, `tier`, `explain`, `gate list` | As in the bold-documents harness |
| `harness.py context start\|pass\|check\|status` | Unchanged |
| `gate-summary.json` | Keys `task`, `commit`, `tree`, `lane`, `scope`, `verdict`, `gatesNotRun`, `gates[]` with `id` and `verdict` |

---

## 7. Testing Checklist

| Proof | Requirement |
|---|---|
| `gate list` shows 8 inner and 2 outer gates in the order of R1 and R2 | R1, R2 |
| A run with a failing gate stops and lists later gates as not run | R3 |
| A run without Docker shows `08-docker-build` as `NOT RUN (tool not found)` | R4 |
| `task.py done` refuses a `partial` verdict | R6 |
| `docker build` context does not contain `.agent/` | R8 |
| `.agent/tools/tests/test_spec_index.py`, `test_context_gate.py`, `test_verify_spec_navigation.py` (`python3 -m unittest discover -s .agent/tools/tests`) | R9 |
| `.agent/tools/tests/test_task_done.py`; task-loop dry run in a `/tmp` clone refuses a `src/` change with no test and an edit to another spec | R10 |
| `test_verify_spec_navigation.py` lock cases: an edit to `tools/*.py` or a `SKILL.md` after `cp-lock` fails `verify` | R11 |

---

## 8. Change History

| Date | Change |
|---|---|
| 2026-12-11 | First version: executable gates, bold-documents Docker model (T-005, ADO 273473) |
| 2026-12-14 | R9 INDEX navigation, R10 tests and spec sync at done, R11 lock coverage (TASK-0001, ADO 273473) |

---

## 9. Files, Dependencies & Invariants

### Main files

- `.agent/harness.yaml` - the gate contract
- `.agent/tools/harness.py`, `parsers.py`, `hyaml.py` - engine ported from bold-documents
- `.agent/tools/task.py`, `context_gate.py`, `ctx.py` - task state and Context Gate
- `scripts/check-syncfusion-license.sh`, `scripts/check-syncfusion-banner.sh`, `scripts/check-image-smoke.sh`

### Depends on

Python 3, Node.js and npm, Docker Engine for the outer lane, and git.

### Invariants

- A gate without `command`, `parser` and `threshold` is not a gate. `validate` fails on it.
- `NOT RUN` is never `PASS`.
- Thresholds only move up. Lowering one needs `harness.py lock --lower-floor` with a reason.

### Environment notes

The cloud sandbox has `python3` but no `python` and no Docker. Use `python3` in commands. Outer-lane gates run in Jenkins or on a machine with Docker.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-005 | 2026-12-11 | Created the spec with the harness implementation (ADO 273473) |
| TASK-0001 | 2026-12-14 | INDEX.md three tables and SPEC-gate checks, ISOLATION/SCOPE test lines, done refuses no-test and out-of-spec changes, verify spec navigation and lock coverage, missing policies, PR templates, workflow frontmatter (ADO 273473). Sections 3, 7, 8 |
