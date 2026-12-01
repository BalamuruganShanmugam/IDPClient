# Task Loop — Bold IDP (Intelligent Document Processing)

One loop for every factory session. Host-agnostic. Proof is always the Python harness.

Referenced by [`.agent/ONBOARDING.md`](AGENTS.md). Workflows plug into phases 2–5; nothing bypasses CLOSE.

This file orchestrates the **7-phase workflow** for all Bold IDP work: bug fixes, features, refactors, API changes, and phase completions. Each task enters at ORIENT and exits at CLOSE. The task state machine (`task.py`) enforces one task at a time (`maxActive=1`), preserves the immutable audit trail, and validates gate evidence before marking done.

---

## 0. ORIENT

**Goal:** Understand the current project state, establish naming, resolve the active task lane, and verify the harness health.

1. **Read the control plane:**
   - Read [`.agent/ONBOARDING.md`](AGENTS.md) (foundational rules; if not read this session, required now).
   - Read [`.agent/PROJECT-STATE.md`](PROJECT-STATE.md) — measured gates, phase status, tier, debt, parked decisions.
   - Read [`.agent/DECISIONS-REQUIRED.md`](DECISIONS-REQUIRED.md) — parking lot for human decisions.

2. **Check project health:**

   ```text
   python .agent/tools/harness.py doctor
   python .agent/tools/task.py status
   ```

   - `doctor` must be HEALTHY (except known L1 empty-outer WARN for outer gates if not yet implemented).
   - `task.py status` shows: counts for each state (backlog/todo/active/verifying/review/done), harness tier, profile, and the nextId counter.

3. **Resolve the task ID (ADO or GitHub issue):**

   - Run: `git branch --show-current`
   - If the current branch is **not** `IDP-<ID>`, it must become that.
   - `<ID>` = ADO work item ID (digits only, e.g., `12345`) **or** GitHub issue number (e.g., `456`).
   - Apply the **Naming & PR Standard** from [`.agent/ONBOARDING.md`](AGENTS.md):
     - Branch: `IDP-<ID>`
     - Commit: `<ID>: <summary>`
     - PR Title: `Bug(<ID>):` / `Feature(<ID>):` / `Refactor(<ID>):` / `ClassViewer(<ID>):` / `ExtViewer(<ID>):` / `DocRepo(<ID>):`
     - PR Body: use template from `.agent/pr-templates/<type>.md` as-is.
   - If `<ID>` is unknown, **ask the user once** (do not assume or invent).

4. **Manage the active lane:**

   - Run: `python .agent/tools/task.py list --status active`
   - If **another task is already active**, **ask the user**:
     - *"Task T-NNN is active. Finish it, block it, or park it?"*
     - **Never** block, defer, or abandon a task yourself to free the lane.
   - Policy: [`policies/change-scope.md`](policies/change-scope.md) — scope creep → EMIT new task.

5. **Verify the harness health:**

   - If `doctor` prints **NOT HEALTHY** (or ERROR, except known L1 WARN):
     - **Stop and ask the user:** *"Harness doctor failed: [error]. Skip or fix?"*
     - Policy: [`policies/gate-failure-ask-user.md`](policies/gate-failure-ask-user.md) — never auto-fix.
   - If `node_modules` is absent:
     - Treat compile, tests, coverage as **NOT RUN** (not PASS).
     - Recommend picking the toolchain task first (or equivalent dependency setup).
   - If Python harness contract is invalid:
     - Run: `python .agent/tools/harness.py validate`
     - Report all violations; do not proceed.

6. **Confirm Bold IDP domain context:**

   - Verify the branch is under `src/app/`, `src/features/`, `src/modules/`, or `src/services/` (product code).
   - Confirm which IDP subsystem: **Classification**, **Extraction**, **Repository**, **Review**, or **Shared**.
   - Note: Classification = document classification & confidence scoring. Extraction = field/value extraction & validation. Repository = document storage & navigation. Review = human review UI/workflow. Shared = common utilities, models, hooks.

**Exit:** you know the active task (or task lane is free), doctor is HEALTHY, harness contract is valid, and `<ID>` is resolved. No `src/**` read yet.

---

## Context Gate (every workflow, before any `src/**` read)

**Policy:** [`policies/context-before-source.md`](policies/context-before-source.md). The agent must understand the **complete goal** before opening source. This gate is enforced by `context_gate.py` and blocks `src/**` reads until the gate is LOCKED.

**Gate sequence (print each line as it passes):**

```text
GATE ORIENT: ok               (phase 0, above ✓)
ROUTED: <type> → <workflow>   (phase 1, section 1 below)
GATE REQUIREMENT: captured    (phase 1.5, verbatim ask, expected behaviour, mode)
GATE SPEC: leaf-v3 | <path>   (phase 2 GROUND, INDEX.md → one leaf, R#/F#/§)
GATE ISOLATION: confirmed     (bugs only; skills/bug-isolation, chat)  |  GATE SCOPE: confirmed (features/api-change/refactor)
GATE CONTEXT: LOCKED          (Context Pack printed; src/** now readable)
```

**Before `GATE CONTEXT: LOCKED`:**
- Do **not** open, search, or list `src/**`.
- Do **not** run `npm install`, `npm run build`, or any test runner.
- Do **not** read `.env`, `harness.yaml`, or configuration without gate permission.

**After `GATE CONTEXT: LOCKED`:**
- You have captured the complete goal.
- All decisions about scope, requirement, spec path, and isolation are on the record.
- Proceed to GROUND (phase 2).
- Evidence is stored in `.agent/evidence/context/{task}.json`.

**Enforcement:** Run at session start:

```text
python .agent/tools/harness.py context start <type> --task <T-id>
python .agent/tools/harness.py context check --task <T-id>
```

If `context check` exits 0 → CONTEXT READY. Otherwise, work stops until the gate is completed.

---

## 1. ROUTE

**Goal:** Classify the user ask (or next `task.py pick`) into exactly one workflow type. Never assume when in doubt — resolve or ask.

### 1.1 Resolve the input first (before classifying)

| Input | Resolution |
|---|---|
| ADO work item id / link | Fetch via the task-specific tool or manual review. **Read the work-item TYPE field** (Bug / Feature / Task / User Story) and its description. The ADO type is evidence. |
| Plain description / Slack / chat | Parse directly; use the exact wording of the ask. |
| `task.py pick` | The picked task's recorded type; re-verify against the ask to ensure consistency. |
| Ambiguous or compound ask | **STOP — ask the user one question at a time.** |

### 1.2 Type key (evidence → workflow type)

| Evidence | Type | Workflow File | IDP Domain |
|---|---|---|---|
| ADO `Bug` or GitHub issue; observed ≠ expected; crash / regression / incorrect extraction / missing review state | **bugfix** | [`workflows/bugfix.md`](workflows/bugfix.md) | Classification / Extraction / Repository / Review |
| ADO `Feature` / `Task` / `User Story`; net-new capability; "users should be able to…"; new classification model / extraction field / repository view / review workflow | **feature** | [`workflows/feature.md`](workflows/feature.md) | Any subsystem |
| Contract change to public API (signature / type / behaviour); breaking change to a component export or hook interface | **api-change** | [`workflows/api-change.md`](workflows/api-change.md) | Shared (models, hooks) or subsystem interfaces |
| No intended behaviour change; pure restructure; refactor for readability / perf / type safety | **refactor** | [`workflows/refactor.md`](workflows/refactor.md) | Any subsystem |
| Stuck > 3 hypotheses / blocked on unknown; needs investigation skill | **escalation** | [`workflows/escalation.md`](workflows/escalation.md) | Any subsystem |
| Requirement / spec authoring only (no code); BRD / HLR / phase harness documentation | **spec-writer** | [`workflows/spec-writer.md`](workflows/spec-writer.md) | Cross-cutting |
| Production failure / outage (containment first); users cannot extract / classify / review | **incident** | [`workflows/incident.md`](workflows/incident.md) | Any subsystem |
| Vulnerability, authorization bypass, secrets, cryptography, compliance | **security** | [`workflows/security.md`](workflows/security.md) | Any subsystem |
| Latency, memory, bundle size, FCP, LCP, CLS, throughput | **performance** | [`workflows/performance.md`](workflows/performance.md) | Any subsystem |
| Add tests to untested code; no product behaviour change | **test-backfill** | [`workflows/test-backfill.md`](workflows/test-backfill.md) | Any subsystem |
| Package / framework version change (React, TypeScript, Syncfusion, etc.) | **dependency-upgrade** | [`workflows/dependency-upgrade.md`](workflows/dependency-upgrade.md) | Cross-cutting |
| Prepare / ship a release (build, tag, upload, ends at human GO/NO-GO) | **release** | [`workflows/release.md`](workflows/release.md) | Cross-cutting |
| Phase complete / ready queue empty; gates all green; launch readiness review | **milestone** | [`workflows/milestone.md`](workflows/milestone.md) | Cross-cutting |
| Raw "do X" with no tracked task yet | **new-work** | [`workflows/new-work.md`](workflows/new-work.md) | — (emit as task, re-route) |
| Empty project / roadmap creation; bootstrap harness / architecture docs | **project-bootstrap** | [`workflows/project-bootstrap.md`](workflows/project-bootstrap.md) | Cross-cutting |
| End of session / transfer to another agent / human | **session-handoff** | [`workflows/session-handoff.md`](workflows/session-handoff.md) | — |
| **User explicitly asks to publish, deploy, or share a preview** (after a fix / feature) | **deploy** | [`workflows/deploy.md`](workflows/deploy.md) | Any subsystem (runs tunnel, publishes URL) |

### 1.3 Doubt rule (non-negotiable)

If **any** of these hold, do **not** classify — **ask the user, one question at a time**, then classify from the answer:

- Work-item type conflicts with described behaviour (e.g. typed `Bug` but describes a new extraction field).
- The ask spans two types (fix + new API, feature + refactor).
- No ADO metadata and wording is generic ("update the classification UI").
- The ask is compound (multiple deliverables / subsystems in one message).

**Example:** *"This item is typed Feature, but it also requires a Breaking change to the extraction API. Should I treat this as a Feature (API included) or as an api-change (separate task)?"*

### 1.4 Announce the route (mandatory)

Print exactly:

```text
ROUTED: <type> → workflows/<type>.md | ADO: <id|none> | Task: <task-id>
```

- No print → not routed. Never proceed to GROUND without it.
- Never open `src/**` before `GATE CONTEXT: LOCKED`.

### 1.5 Mid-task second ask

New ask while a task is in flight → **EMIT as a new task** (policy: [`policies/change-scope.md`](policies/change-scope.md)), confirm with the user, and continue the current task. Never silently context-switch.

### 1.6 IDP subsystem routing hint

Once type is chosen, **also note the subsystem** to load the correct architecture guide:

- **Classification:** `docs/architecture/document-classification-model.md` + `src/features/classification/`
- **Extraction:** `docs/architecture/extraction-field-contracts.md` + `src/features/extraction/`
- **Repository:** `docs/architecture/repository-navigation-model.md` + `src/modules/repository/`
- **Review:** `docs/architecture/review-workspace-design.md` + `src/features/review/`
- **Shared:** `src/models/`, `src/hooks/`, `src/services/`, `docs/architecture/document-lifecycle-model.md`

### 1.7 Workflows are self-contained

Each routed workflow (`workflows/bugfix.md`, `workflows/feature.md`, …) carries its complete procedure. The session executes the routed workflow inline; it does not delegate to a separate role file. Auxiliary workflows (`test-case-writer`, `reviewer`, `create-pr`, …) are run when the user explicitly asks.

**Workflow execution:** Inline, not deferred. Create/update the task via `python .agent/tools/task.py` so the index owns state.

**Exit:** `ROUTED: …` printed; workflow file named; task id active (`todo` → `active`).

---

## 2. GROUND

**Goal:** Understand the specification, architecture, and expected behaviour before writing code.

1. **Load the spec:**
   - Open `openspec/specs/INDEX.md` and locate the owning domain leaf (`openspec/specs/<domain>/**/spec.md`).
   - The correct leaf must pass the **leaf-v3 gate** (shape validation).

2. **Shape check (mandatory before citing):**

   - A spec leaf is citable only if it is in **leaf-v3 format** (has `# R#` or `# F#` sections, clear requirement text, acceptance criteria).
   - If the leaf is legacy, stub, or malformed:
     - Run `spec-repair` on **that one path only** (do not bulk-migrate).
     - Re-read after repair.
   - If the leaf is missing:
     - Run `spec-create` to author it (see [`workflows/spec-writer.md`](workflows/spec-writer.md)).
     - Do not proceed until the spec exists and passes shape.

3. **Load architecture context:**

   - Read `docs/architecture/<subsystem>-*.md` for the insertion point.
   - Read `docs/hlr/Phase1-Core-IDP-HLR.md` for high-level phase 1 requirements.
   - Read `docs/brd/Business-Requirements.md` for product scope (read once per session).

4. **Capture expected behaviour in task notes:**

   - Quote the requirement **verbatim** from the spec (with reference `R#` or `F#`).
   - Record: request (from user), expected (from spec), scope (from workflow type), architecture insertion point.
   - No paraphrasing; no "I think it should…".

5. **Confirm IDP-specific context:**

   - **Classification:** Does the model handle confidence scoring? Are training data / inference bounds documented?
   - **Extraction:** Are extraction fields typed? Are validation rules explicit? Do you need confidence per field?
   - **Repository:** Are document state transitions mapped? Is filtering hierarchical?
   - **Review:** Are reviewer roles and approval workflows documented? Is concurrency handled?

**Exit:** Domain + spec file in scope listed; expected behaviour cited from a leaf-v3 spec (or shape issue recorded and fixed); architecture insertion point clear.

---

## 3. TEST FIRST

**Policy:** [`policies/test-first.md`](policies/test-first.md)

**Goal:** Write or identify tests that will be RED before the fix, PASS after the fix. Proof is the failure message, not assumption.

1. **Derive test cases from requirement + spec** (not from reading production code for expected values):

   - For **Classification:** test model accuracy, confidence thresholds, edge cases (empty doc, very long doc, zero confidence).
   - For **Extraction:** test field parsing, validation, confidence per field, malformed input.
   - For **Repository:** test navigation state, filtering, sorting, pagination, concurrency.
   - For **Review:** test approval workflow, reviewer transitions, concurrent edits.

2. **Use existing test structure** or create focused test:

   - Prefer existing files under `src/features/<subsystem>/__tests__/` or `src/modules/<subsystem>/__tests__/`.
   - Prefer co-located `.test.ts` or `.spec.ts` next to the component/hook.
   - For bugs: use `fit` / `fdescribe` temporarily while developing; validator un-focuses before merge.

3. **Prove RED** (test must fail for the right reason):

   ```text
   npm install
   npm run build (or: npm run dev for watch)
   npm test
   ```

   - Confirm: test fails with a message matching your bug/requirement.
   - Paste **verbatim** failure into task notes.
   - **NOT RUN is never PASS.** If the suite cannot run, record NOT RUN + blocker.

4. **Gate tests do not run until GATE phase** (later). First, local proof only.

**Exit:** Failing test observed locally (or `NOT RUN` recorded with blocker); failure message matches the bug/requirement; no setup noise.

---

## 4. IMPLEMENT (minimal)

**Goal:** Deliver the smallest change that removes the divergence (bug) or delivers the cited requirement (feature). No drive-by improvements.

1. **Minimal change policy:**
   - Fix the bug. Feature complete the requirement. Nothing more.
   - No refactoring unless the task type is `refactor`.
   - No public API drift unless the task type is `api-change` (and park irreversible decisions: [`policies/autonomy-boundary.md`](policies/autonomy-boundary.md)).
   - No formatting sweeps, no linting fixes unrelated to the change.

2. **IDP-specific patterns:**

   - **Classification:** Update model inputs/outputs, confidence scoring. Test across document types.
   - **Extraction:** Modify field schema, parsing logic, validation. Update contracts in `src/models/`.
   - **Repository:** Change navigation, state management, filtering. Preserve backward compat in APIs.
   - **Review:** Update UI, approval workflow. Ensure reviewer state is journaled.
   - **Shared:** Changes ripple; update all usages (use `list_code_usages` before committing).

3. **Local test cycle:**

   - Run your failing test:
     ```text
     npm test -- --testPathPattern=<path/to/test>
     ```
   - Fix code. Re-run. Confirm RED → GREEN.
   - Run full suite (if time allows):
     ```text
     npm test
     ```

4. **Autonomy boundary:**

   - Decide: internals, component structure, hook names.
   - Park with user: breaking API changes, model schema changes, database migrations, license/security decisions.

**Exit:** LOCAL test pass (or closest possible without full gate). Reproduction test passes. Code ready for GATE phase.

---

## 5. GATE

**Goal:** Run the harness gates (typecheck, lint, compile, tests, coverage) and capture evidence.

**Command:**

```text
python .agent/tools/harness.py gate run --lane inner
```

Optional wrapper:

```text
pwsh -File scripts/quality.ps1
```

**L1 Inner gates (Bold IDP):**

| Gate ID | Claim / Of-Record Command | Notes |
|---------|---------------------------|-------|
| **typecheck** | `npm run typecheck` or `npx tsc --noEmit` | TypeScript strict mode; no `any` escapes |
| **harness-verify** | `python .agent/tools/harness.py verify` | Control plane integrity |
| **eslint** | `npm run lint` or `npm run lint -- --fix` (if safe) | ESlint config from `.eslintrc.json`; tree must not regress |
| **compile** | `npm run build` | React build + bundle; Vite output to `dist/` |
| **tests** | `npm test` or `npm run test:unit` | Vitest or Jest suite; of-record only |
| **coverage-diff** | Same suite output → `coverage/coverage-final.json`; diffLineRate ≥ 0.70 | Coverage must not drop. Measure is tool output. |
| **(optional outer)** | `npm run build:storybook` (if Storybook present) | Outer gate; phase 2+ |
| **(optional outer)** | Mutation testing: `npm run test:mutation` (if stryker present) | Outer gate; phase 2+ |
| **(optional outer)** | A11y scan: `npm run test:a11y` (if axe present) | Outer gate; phase 2+ |

**Gates actually wired today** (`harness.py gate list`): ownership, dependency, roadmap, architecture, duplication, and **tests** (Vitest). The other rows above are planned, not yet wired.

**Unit tests (mandatory before done):**

```text
python .agent/tools/harness.py gate run --lane all --task <T-id>
```

- PASS only when ≥1 test ran, 0 failed, 0 errors, Vitest exit 0.
- On FAIL / NOT RUN the harness prints **ASK THE USER NOW** with the failing tests. Relay the question, wait for yes/no. Yes → fix product code, re-run. No → stop; task stays not done.
- After 3 failed runs, ask the user how to proceed instead of trying another fix.
- Policy: [`policies/gate-failure-ask-user.md`](policies/gate-failure-ask-user.md).

**Evidence storage:** `.agent/evidence/<T-id>/gate-summary.json` (read by `task.py done`); raw test results in `.agent/evidence/tests/test-results.xml`.

**Policy:** [`policies/gate-integrity.md`](policies/gate-integrity.md) — never weaken thresholds. If a gate fails:
- Max 3 substantively different fix hypotheses.
- Beyond 3 → escalate ([`workflows/escalation.md`](workflows/escalation.md)).

**Honest recording:**
- **PASS:** gate command succeeded; evidence artifact exists; threshold met.
- **FAIL:** gate command ran; evidence shows failure (e.g., test failed, coverage dropped).
- **NOT RUN:** gate command never ran (missing tool, broken env, skipped). **NOT RUN is never PASS.**

**Exit:** Evidence under `.agent/evidence/` for each gate attempt; harness records PASS/FAIL/NOT RUN; task.py can read gate-summary for done approval.

---

## 6. CLOSE

**Goal:** Mark the task done, update project state, dispose branches, and emit follow-ups.

0. **Update the spec (feature, bugfix, incident — automatic, do not ask):**

   - Edit the `spec.md` passed at the SPEC step so it describes what was actually built or fixed.
   - Keep `Spec format: leaf-v3`; add a row for this task under `# Implementation Log`.
   - Also update other `openspec` documents the change affects (cited docs, `INDEX.md` scope).
   - `task.py done` refuses until this is done. Policy: [`policies/spec-sync.md`](policies/spec-sync.md).

1. **Walk the definition of done:**

   - Use `checklists/definition-of-done.md` (read verbatim; do not skip).
   - Confirm: requirement met (or bug fixed), tests pass, gates pass (or honestly NOT RUN + reason), code reviewed, branch merged, no sandbox leftover.

2. **Un-focus tests before merge:**

   - Replace `fit` → `it`, `fdescribe` → `describe`.
   - Policy: test-case-validator skill runs this check; you pre-fix if present.

3. **Mark task done:**

   ```text
   python .agent/tools/task.py done <id>
   ```

   - Only works if:
     - `context gate check --task <id>` returned 0 (CONTEXT READY), **or** `--override` given.
     - Gate evidence exists (gate-summary.json verdict = "pass"), **or** `--override` given.
     - No human approval required (or you have it).
   - Journal records the completion event (immutable).

4. **Update project state:**

   - If baselines changed, debt changed, or gate table changed:
     - Update [`.agent/PROJECT-STATE.md`](PROJECT-STATE.md).
     - Bump **Last updated** timestamp.
     - Record honest gate status (PASS / FAIL / NOT RUN).

5. **Emit follow-ups:**

   - New discoveries → create new tasks via `task.py add`:
     ```text
     python .agent/tools/task.py add --type <type> --needs <id> --description "..."
     ```
   - Scope creep → EMIT (do not leave in chat only).

6. **Dispose sandbox branch** (if used):

   - Confirm work is committed to the working branch (main or develop):
     ```text
     git rev-list --count <working>..<sandbox>
     ```
     Expected: `0` (no unpulled commits).
   - Delete locally:
     ```text
     git branch -D <sandbox>
     ```
   - Delete on remote:
     ```text
     git push origin --delete <sandbox>
     ```
   - Verify:
     ```text
     git branch -r | grep <sandbox>
     ```
     Expected: no output.
   - Report in final summary: "Disposed branch `IDP-<ID>`."
   - Policy: [`policies/sandbox-branch-disposal.md`](policies/sandbox-branch-disposal.md).

**Exit:** Task marked done (or blocked with reason recorded); branch merged or disposed; follow-ups emitted as tasks; PROJECT-STATE updated; tree clean.

---

## 7. Human checkpoints (only these)

Routine bugfix/feature runs unattended through phases 0–6 except:

1. **Missing requirement** — no bug reproduction, no feature scope, no spec leaf → **Stop. Ask the user.**
2. **Park lane** — irreversible decision (breaking API, license change, security weaken, scope expansion) → **human decision required** (see [`.agent/DECISIONS-REQUIRED.md`](DECISIONS-REQUIRED.md)).
3. **Blocked environment** — cannot install deps, cannot run gates, credentials missing → **Record NOT RUN. Do not fake PASS.**

---

## Discipline: Context load by phase

Load only what the current phase names. Do **not** pre-read every spec, architecture, or skill.

| Phase | Load | What to read |
|---|---|---|
| **ORIENT** | Project state, control plane health | `AGENTS.md`, `PROJECT-STATE.md`, `doctor` output, `task.py status` |
| **ROUTE** | Type classification | This file's ROUTE section; routed workflow file only |
| **Context Gate** | Proof only | `context-before-source.md` (no `src/**` until LOCKED) |
| **GROUND** | Spec + architecture | `INDEX.md` → one leaf spec; subsystem architecture docs; HLR/BRD if needed |
| **TEST FIRST** | Test patterns | Existing test structure; no production code reading yet |
| **IMPLEMENT** | Only what you need | Feature code in the subsystem; use `grep_search` first; read function bodies only |
| **GATE** | Gate output | Evidence artifacts only (coverage reports, lint output, test results) |
| **CLOSE** | Definition of done | `checklists/definition-of-done.md`; update `PROJECT-STATE.md` |

---

## Summary: The 7-phase loop

```
0. ORIENT
   ├─ Read control plane (AGENTS.md, PROJECT-STATE.md, DECISIONS-REQUIRED.md)
   ├─ Health checks (harness.py doctor, task.py status)
   ├─ Resolve task <ID> and naming
   ├─ Manage active lane (maxActive=1)
   └─ Confirm domain (Classification / Extraction / Repository / Review / Shared)
   
1. ROUTE
   ├─ Classify ask (type = bugfix / feature / api-change / refactor / etc.)
   ├─ Resolve ADO / GitHub metadata
   ├─ Announce: ROUTED: <type> → workflows/<type>.md
   └─ Start context gate (harness.py context start)

2. GROUND
   ├─ Read spec leaf (openspec/specs/<domain>/spec.md, leaf-v3 format)
   ├─ Read subsystem architecture
   ├─ Capture requirement (verbatim, with spec ref)
   └─ Complete context gate (GATE CONTEXT: LOCKED)

3. TEST FIRST
   ├─ Derive tests from spec + requirement
   ├─ Prove RED (failure message matches bug / requirement)
   └─ Local test run (npm test, not gate yet)

4. IMPLEMENT
   ├─ Minimal change (bug fix / feature complete)
   ├─ No drive-by refactors (unless task type = refactor)
   ├─ Update all usages (if breaking change)
   └─ Local test: RED → GREEN

5. GATE
   ├─ Run: python .agent/tools/harness.py gate run --lane inner
   ├─ Capture evidence (.agent/evidence/gate-runs/)
   ├─ Record: PASS / FAIL / NOT RUN (honest)
   └─ Max 3 fix hypotheses, then escalate

6. CLOSE
   ├─ Walk definition-of-done
   ├─ Un-focus tests (fit→it, fdescribe→describe)
   ├─ python .agent/tools/task.py done <id>
   ├─ Update PROJECT-STATE.md
   ├─ Emit follow-ups as new tasks
   ├─ Dispose sandbox branch (if used)
   └─ Report in summary

7. Human checkpoints
   └─ Only: missing requirement, park lane, blocked environment
```

---

## How to use this file

- **Session start:** Read phases 0–1 (ORIENT, ROUTE).
- **Before writing code:** Read phases 2–3 (GROUND, TEST FIRST).
- **During implementation:** Reference phase 4 (IMPLEMENT).
- **Before marking done:** Read phases 5–6 (GATE, CLOSE).
- **If stuck:** Consult phase 7 (Human checkpoints) and [`DECISIONS-REQUIRED.md`](DECISIONS-REQUIRED.md).

---

**Version:** Bold IDP Phase 1 · Contract v1.0 · Last updated: 2026-10-21
