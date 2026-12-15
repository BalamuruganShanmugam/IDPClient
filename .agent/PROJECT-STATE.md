# Project State — Bold IDP (Intelligent Document Processing)

Single source of measured truth. Agents read this at session start and update it when a task closes or a real gate run finishes. If this file and reality disagree, **this file is wrong** — fix it.

**Last updated:** 2026-12-11 · T-005 (ADO 273473): harness engine ported from bold-documents; 8 inner and 2 outer executable gates; first measured run below
**Current phase:** Phase 1 Platform Foundation (Core IDP Harness) — feature delivery with enterprise-grade task orchestration
**Current tier:** L0 · profile: react-vite · contract: v1.0 (L1 needs a diff-coverage gate)
**Harness status:** gates executable; all 8 inner gates PASS; Docker gates NOT RUN here (no Docker in the sandbox), run in CI

---

## Repository facts

| | |
|---|---|
| **Project** | Bold IDP — Intelligent Document Processing platform |
| **Package** | bold-idp (React + TypeScript monorepo) |
| **Version** | Phase 1.0 (Core IDP) |
| **Source structure** | `src/app/`, `src/features/`, `src/modules/`, `src/services/`, `src/models/`, `src/hooks/`, `src/shared/` |
| **Tests** | Vitest / Jest under `src/**/tests/` or co-located `.test.ts` / `.spec.ts` |
| **Compile** | `npm run build` (Vite output → `dist/`) |
| **Dev server** | `npm run dev` (Vite dev server, port 5173) |
| **Spec domains** | `openspec/specs/` (see `INDEX.md`) — Phase 0 and Phase 1 specs |
| **Harness** | Tier **L0** · profile `react-vite` · contract **v1.0** |
| **Of-record CLI** | `python3 .agent/tools/harness.py` / `python3 .agent/tools/task.py` only |
| **Lock fingerprint** | `.agent/harness.lock`, written by `harness.py lock` (tool versions, gate ids, config hash) |
| **Control-plane lock** | `.agent/HARNESS-LOCK.json`, written by `harness.py cp-lock` (SHA-256 of every control-plane file) |
| **Inner gates** | **8**: 00-install, 01-typecheck, 02-lint, 03-build, 04-tests, 05-syncfusion-license, 06-syncfusion-banner, 07-harness-verify |
| **Outer gates** | **2**: 08-docker-build, then 09-image-smoke (blocking, default timeout 900 s) |

---

## IDP subsystems in scope

Bold IDP is organized into 5 primary subsystems:

| Subsystem | Module path | Purpose | Status |
|---|---|---|---|
| **Classification** | `src/features/classification/` | Document type classification, confidence scoring, model validation | Phase 1 Backlog |
| **Extraction** | `src/features/extraction/` | Field extraction, value parsing, confidence per field, validation | Phase 1 Backlog |
| **Repository** | `src/modules/repository/` | Document storage, navigation, state management, filtering, sorting | Phase 1 Backlog |
| **Review** | `src/features/review/` | Human review UI, approval workflow, concurrent edits, consensus | Phase 1 Backlog |
| **Shared** | `src/models/`, `src/hooks/`, `src/services/`, `src/shared/` | Common models, hooks, utilities, document lifecycle | Phase 1 In Progress |

---

## Toolchain checkout

| Prerequisite | State | Evidence |
|---|---|---|
| `node_modules` | **PRESENT** | Run: `npm list --depth=0` |
| Python harness (v3.10+) | **CONTRACT VALID** | `python .agent/tools/harness.py validate` |
| Tools probe (npm, tsc, vitest, eslint) | **OK** | Run: `which npm tsc vitest eslint` (or `Get-Command` on Windows) |
| Git + branch setup | **OK** | `git branch --show-current` should be `IDP-<ID>` or `main` |
| Build cache | **CLEAN** | Delete `dist/`, `node_modules/.vite/` if needed for fresh build |

---

## Gate status (L1 inner lane)

**Record PASS / FAIL / NOT RUN only from real runs.** NOT RUN is never PASS.

Measured 2026-12-11 in the cloud sandbox (task T-005, `gate run --lane inner --keep-going`, about 280 s). Evidence: `.agent/evidence/T-005/`.

| Gate ID | Lane | Command | State | Notes |
|---|---|---|---|---|
| **00-install** | inner | `npm ci --no-audit --no-fund` | PASS | |
| **01-typecheck** | inner | `npm run type-check` | PASS | Fixed 7 errors: added `ReprocessScope`, `getReprocessCandidateCount` and group support (server routes already exist); `SftpSourceDialog` reads `hostKey` |
| **02-lint** | inner | `npm run lint` | PASS | 0 errors, 132 warnings (unused vars, `any`, hook deps). New `eslint.config.mjs` (ESLint 9, flat config) |
| **03-build** | inner | `vite build` | PASS | 31 s |
| **04-tests** | inner | `vitest run` (JUnit) | PASS | 1330 tests, 0 failed, 214 s. Vitest now collects only `src/**`. The 28 failing existing tests were removed at the user's request (see debt GATE-TESTS) |
| **05-syncfusion-license** | inner | `scripts/check-syncfusion-license.sh` | PASS | No committed key. Note: no `registerLicense` call in `src/` |
| **06-syncfusion-banner** | inner | `scripts/check-syncfusion-banner.sh` | PASS | |
| **07-harness-verify** | inner | `harness.py verify` | PASS | |
| **08-docker-build** | outer | `docker build -t bold-idp-client:harness .` | NOT RUN | No Docker in the sandbox; runs in CI |
| **09-image-smoke** | outer | `scripts/check-image-smoke.sh` | NOT RUN | Needs the image from 08 |

### How to run the gates

```text
python3 .agent/tools/harness.py gate run --lane inner --task T-xxx                 # day-to-day
python3 .agent/tools/harness.py gate run --lane all --scope full --task T-xxx      # full, adds Docker
python3 .agent/tools/harness.py gate run --gate 04-tests --task T-xxx              # one gate
```

---

## Task index (task.py state machine)

Run to see current state:

```text
python .agent/tools/task.py status
```

Expected output structure:

```
Project: Bold IDP
Tier: L1 · Profile: react-idp · Contract: v1.0
Backlog: N | Todo: N | Active: 0 (max 1) | Verifying: N | Review: N | Done: 0 | Archived: N
Next ID: T-001
```

| Task State | Meaning | Count | Notes |
|---|---|---|---|
| **Backlog** | Not yet ready to pick | — | Use `task.py add --backlog` for ideas |
| **Todo** | Ready to pick (dependencies met) | — | Use `task.py add` to create; then `task.py next` to pick |
| **Active** | Currently in progress (maxActive=1) | 0 | Use `task.py pick` / `task.py next` to activate a todo |
| **Verifying** | Awaiting gate evidence (test/lint/coverage) | — | Auto-transition from active after gate run |
| **Review** | Awaiting human approval (PR review) | — | Use `task.py review <id>` to submit for review |
| **Done** | Completed, merged, archived | 0 | Use `task.py done <id>` to mark (requires gate evidence or override) |
| **Blocked** | Manually blocked (dep unmet, waiting for user decision) | — | Use `task.py block <id>` / `task.py unblock <id>` |

### Key constraints

- **maxActive = 1:** Only one task can be active at a time. If you pick a task while another is active, you must first finish, block, or park the current one.
- **Dependency resolution:** A task with unmet dependencies cannot be picked. Use `task.py info <id>` to see dependency status.
- **Context gate lock:** A task cannot be marked done without CONTEXT READY (unless `--override`). Use `python .agent/tools/harness.py context check --task <T-id>` to verify.
- **Gate evidence:** A task cannot be marked done without a passing full run (unless `--override`; failing tests need `--approved-by`). Run `harness.py gate run --lane all --scope full --task <T-id>`; evidence is `.agent/evidence/<T-id>/gate-summary.json`.

---

## Known debt

| ID | Item | Status | Owner | Blocker? |
|---|---|---|---|---|
| **HARNESS-PHASE1** | Engine ported from bold-documents (T-005): lock, doctor, verify, cp-lock, tier, explain, ratchet work | Done | Agent | No |
| **GATE-CONFIG** | 8 inner + 2 outer executable gates in harness.yaml (T-005) | Ready | — | No |
| **GATE-TESTS** | 28 tests removed at the user's request because they failed: rule-based review (7), SchemaPackageEditor classifier and rules (7), ReviewCompletionFlow (5), EnterpriseReviewWorkspacePage header (2), SchemaCatalogGrid (2), SchemaCreationExperience (2), structuredReviewForm (1), SFTP test-and-save (1), inputResizeGuard (1). Their behaviour has no test now | Open | Re-add tests | No |
| **LINT-WARNINGS** | 132 lint warnings; `no-unused-vars` and `no-explicit-any` are warnings in `eslint.config.mjs`. Raise to error after cleanup | Open | TBD | No |
| **SF-LICENSE-REG** | No `registerLicense` call in `src/`; decide whether the build needs a key | Open | User decision | No |
| **TASK-LOOP** | 7-phase workflow documented (this file + task-loop.md) | Ready | — | No |
| **CONTEXT-GATE** | Context gating enforcement (ORIENT→ROUTE→REQUIREMENT→SPEC→SCOPE→LOCKED) | Ready | — | No |
| **CLASSIFICATION-FEATURE** | Implement document classification + confidence scoring (Phase 1 Feature) | Backlog | TBD | No (Phase 1 feature) |
| **EXTRACTION-FEATURE** | Implement field extraction + validation (Phase 1 Feature) | Backlog | TBD | No (Phase 1 feature) |
| **REPOSITORY-FEATURE** | Implement document repository + navigation (Phase 1 Feature) | Backlog | TBD | No (Phase 1 feature) |
| **REVIEW-FEATURE** | Implement human review workflow (Phase 1 Feature) | Backlog | TBD | No (Phase 1 feature) |
| **PHASE2-GATES** | Outer gates (mutation-test, a11y-scan, storybook-build); skill implementations | Backlog | Phase 2 | No (Phase 2) |
| **PHASE2-TOOLING** | Stryker (mutation), Axe (a11y), Storybook integration | Backlog | Phase 2 | No (Phase 2) |

---

## Open decisions / parked

See [`.agent/DECISIONS-REQUIRED.md`](DECISIONS-REQUIRED.md) for the decision parking lot. Current items blocking Phase 1 feature kickoff:

| ID | Decision | Blocking? | Status |
|---|---|---|---|
| **D-001** | Deployment mode (Server-side vs. Standalone/WASM) | YES | `open` |
| **D-002** | Document state machine (simplified vs. full lifecycle) | YES | `open` |
| **D-003** | Reviewer roles (single approver vs. consensus) | YES | `open` |
| **D-004** | Field confidence reporting (per-field vs. per-doc) | NO | `open` |
| **D-005** | Classification output (single vs. top-N candidates) | YES | `open` |
| **D-006** | API contract finalization (locked v1.0 vs. iterate) | YES | `open` |
| **D-007** | E2E test coverage strategy | NO | `open` |
| **D-008** | Concurrent review edits (last-write vs. merge vs. lock) | YES | `open` |
| **D-009** | Export formats (PDF only vs. multi-format) | NO | `open` |
| **D-010** | Custom classifier plugins (Phase 1 vs. Phase 2) | NO | `open` |

---

## Modes (product context)

Bold IDP supports multiple deployment and runtime modes:

| Mode | Configuration | Use case | Validation |
|---|---|---|---|
| **Standalone (Browser)** | Document upload via UI; all processing in-browser (if WASM available) | Single-user, quick trials, offline-first | Memory constraints, WASM availability |
| **Server-side (API)** | Documents sent to backend service; classification/extraction happens server-side | Multi-user, production, persistent storage | Backend endpoint reachability, CORS, API contract |
| **Hybrid** | Mixed (some processing in-browser, some server-side) | Transitional, phased adoption | API contract + WASM availability |

Current Phase 1 focus: **Server-side** (API-first, pending **D-001** decision).

---

## Architecture layer summary

The Bold IDP architecture (from `docs/architecture/`) follows:

```
┌─────────────────────────────────────────────────────────┐
│                   Presentation Layer                    │
│          (React UI — Classification, Extraction,         │
│           Repository, Review, shared components)         │
└────────────────┬────────────────────────────────────────┘
                 │
┌────────────────v────────────────────────────────────────┐
│                  Feature/Module Layer                    │
│  Classification │ Extraction │ Repository │ Review │     │
│     (+Model)    │  (+Hooks)   │  (Router)  │ (Flow) │     │
└────────────────┬────────────────────────────────────────┘
                 │
┌────────────────v────────────────────────────────────────┐
│                   Service Layer                          │
│        API client, document lifecycle, auth, etc.        │
└────────────────┬────────────────────────────────────────┘
                 │
┌────────────────v────────────────────────────────────────┐
│          Backend API (out of scope Phase 1)              │
│     Classification, Extraction, Storage services         │
└─────────────────────────────────────────────────────────┘
```

---

## How to refresh this file

After control-plane edits:

```text
python .agent/tools/harness.py validate
python .agent/tools/harness.py verify
python .agent/tools/harness.py doctor
```

After a product task closes:

```text
python .agent/tools/task.py status
python .agent/tools/harness.py gate run --lane inner
```

Then:
- Update gate status table (copy results from `.agent/evidence/gate-runs/` timestamps).
- Update task index counts.
- Bump **Last updated** timestamp.
- Record PASS/FAIL/NOT RUN honestly (NOT RUN is never PASS).

---

## Enterprise readiness checklist

✅ = Ready | ⏳ = In Progress | ⬜ = Planned (Phase 2+)

| Criterion | Status | Notes |
|---|---|---|
| Context gating (ORIENT→ROUTE→...→LOCKED) | ✅ | context_gate.py fully functional; enforces before src/** reads |
| Task state machine (1:1 max active, dependencies) | ✅ | task.py fully functional; maxActive=1, dependency DAG validated |
| Evidence-based verification (tool output → verdict) | ✅ | harness.py gate run, parser.py artifact extraction, threshold evaluation |
| Immutable audit trail (journal.jsonl) | ✅ | task.py records every state transition; cannot be edited |
| Zero external dependencies (stdlib only Python) | ✅ | hyaml.py + parsers.py custom; no PyYAML / pytest deps |
| Naming & PR standard (IDP-<ID>, branch/commit/PR rules) | ✅ | AGENTS.md documents enforcement; branch `IDP-<ID>` |
| Spec-first workflow (leaf-v3 gates) | ✅ | task-loop.md phases 2–3 enforce spec before code |
| Test-first gate (RED → GREEN proof) | ✅ | task-loop.md phase 3; tests derive from spec, not code |
| Risk-gated approvals (human checkpoints) | ⏳ | context_gate.py + task.py ready; human decision paths defined in DECISIONS-REQUIRED.md |
| Phase 1 feature kickoff (Classification / Extraction / Repository / Review) | ⏳ | Harness ready; feature tasks in backlog; gates configured |

---

## Quick commands (cheat sheet)

```text
# Session setup
python .agent/tools/task.py status
python .agent/tools/harness.py doctor

# Pick a task
python .agent/tools/task.py next

# Context gating (before reading src/**)
python .agent/tools/harness.py context start <type> --task <T-id>
python .agent/tools/harness.py context pass ORIENT --task <T-id> --evidence "..."
python .agent/tools/harness.py context pass ROUTE --task <T-id> --evidence "ROUTED: ..."
python .agent/tools/harness.py context pass REQUIREMENT --task <T-id> --evidence "..." --user-confirmed "yes"
python .agent/tools/harness.py context pass SPEC --task <T-id> --evidence "openspec/specs/phase1/core-idp/spec.md"
python .agent/tools/harness.py context pass SCOPE --task <T-id> --evidence "..." --user-confirmed "confirmed"
python .agent/tools/harness.py context check --task <T-id>

# Run gates
python .agent/tools/harness.py gate run --lane inner

# Mark done
python .agent/tools/task.py done <id>

# Emit follow-up task
python .agent/tools/task.py add --type feature --description "..." --needs <id>

# Dispose branch
git branch -D <branch-name>
git push origin --delete <branch-name>
```

---

**Version:** Bold IDP · Phase 1 · Tier L1 · Contract v1.0 · Last measured: 2026-10-21
