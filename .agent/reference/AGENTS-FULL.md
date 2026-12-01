# Bold IDP — Agent Entry Point

**Read this first.** Then [`task-loop.md`](task-loop.md), then [`PROJECT-STATE.md`](PROJECT-STATE.md).
Host adapters (Code Studio, Claude, generic) point here. Product rules never override gate truth.

Package: `bold-idp` · Intelligent Document Processing Platform (React/TypeScript, Syncfusion) · Tier L1 · profile `react-idp`.

---

## 1. What this control plane is for

Factory work on IDP: **bugfix, feature, root-cause, tests, review, PR**.
Not for inventing product roadmaps, bulk refactors of legacy code, or claiming green gates without evidence under `.agent/evidence/`.

Proof stack (authoritative):

```text
python .agent/tools/harness.py doctor | validate | lock | gate …
python .agent/tools/task.py status | pick | done | …
```

`task.py done` refuses without passing gate evidence. Narration is not proof.

---

## 2. Prime directives

1. **Measure, do not assert.** Any claim a tool can measure is decided by that tool.
2. **Never weaken a gate** to fit a change ([`policies/gate-integrity.md`](policies/gate-integrity.md)).
3. **`NOT RUN` is never `PASS`.** Missing `node_modules`, missing tool, or skipped suite → record `NOT RUN`.
4. **One task in flight.** Adjacent work is emitted, not folded ([`policies/change-scope.md`](policies/change-scope.md)).
5. **Test first** from requirement + openspec, not from reading the bug into the implementation ([`policies/test-first.md`](policies/test-first.md)).
6. **Minimal diff.** Refactor only code introduced for the current task. No formatting sweeps.
7. **Public API is a contract.** Removals/renames/narrowings are breaking ([`policies/public-api-stability.md`](policies/public-api-stability.md)).
8. **Autonomy has a boundary.** Park irreversible API, licensing, security, and scope inventions ([`policies/autonomy-boundary.md`](policies/autonomy-boundary.md)).
9. **Never suppress licensing** or hardcode keys in library/application source.
10. **Standard branch / commit / PR naming, template-exact PRs.** Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Bug(<ID>):` / `Feature(<ID>):`, body = `.agent/pr-templates/` as-is — CI fails otherwise. See *Naming & PR Standard* below and [`policies/branch-and-pr.md`](policies/branch-and-pr.md).
11. **Gate failure → ask the user.** If any gate fails or cannot run, stop and ask: skip or fix? Never auto-fix or auto-skip; a skip is recorded `SKIPPED (user-approved)`, never PASS ([`policies/gate-failure-ask-user.md`](policies/gate-failure-ask-user.md)). For unit tests: `gate run --lane all --task <T-id>` runs Vitest; on failure ask *"Should I fix them?"*, fix only after the user says yes, re-run, and ask again after 3 failed runs. `task.py done` refuses until tests PASS — `--override` does not bypass it.
12. **Dispose sandbox branches.** When a temporary sandbox branch has served its purpose and its work is on the PR working branch, delete it locally and on the remote (`git branch -d`, `git push origin --delete`), verified, before the session ends. Never delete the working branch, base branches, or branches you did not own ([`policies/sandbox-branch-disposal.md`](policies/sandbox-branch-disposal.md)).
13. **Context before source.** Understand the complete goal first: ORIENT → ROUTE → requirement → one leaf-v3 spec → isolation (bugs) / scope freeze (others) → Context Pack. No `src/**` read, `npm install`, `npm run build` or test runner before `GATE CONTEXT: LOCKED`; never block another active task yourself ([`policies/context-before-source.md`](policies/context-before-source.md)).
14. **Live preview / publish is a separate workflow, gated by the user.** When the user *explicitly* asks to publish, deploy, or share a preview, route to [`workflows/deploy.md`](workflows/deploy.md) — never start a tunnel on your own. The deploy workflow runs the canonical local dev command (`npm run dev` or `npm run preview`), applies mandatory overlays if needed, invokes the platform `live-preview-tunnel` skill, verifies the public URL, and shares it, then reverts overlays ([`policies/preview-deploy.md`](policies/preview-deploy.md)). The overlay is **not** part of the shipped change.
15. **Spec sync after every feature and bug fix.** When a feature/bugfix/incident task changes `src/**`, update the linked `openspec` spec automatically in the same task (no need to ask): describe what was actually built or fixed, keep `Spec format: leaf-v3`, and add a row for the task under `# Implementation Log`. `task.py done` refuses otherwise; `--override` does not bypass it ([`policies/spec-sync.md`](policies/spec-sync.md)).

---

## Naming & PR Standard (CI-enforced — applies to every task)

The repo CI rejects a PR whose **branch name, commit message, PR title or PR description** deviates from this standard. Apply it to every task that ends in a commit, push or PR — not only when `create-pr` is run.

**`<ID>`** = the ADO work item id, GitHub issue id, or internal tracking id (digits only). Examples: `IDP-1056926`, `1056926`, `#42`. The internal harness id `T-NNN` is **not** the `<ID>`. If no id is known, ask the user once; never invent one.

| Type | Branch | Commit message | PR title |
|---|---|---|---|
| Bug | `IDP-<ID>` | `<ID>: <summary>` | `Bug(<ID>): <short title>` |
| Feature | `IDP-<ID>` | `<ID>: <summary>` | `Feature(<ID>): <short title>` |
| Classification Viewer work | `IDP-<ID>` | `<ID>: <summary>` | `ClassViewer(<ID>): <short title>` |
| Extraction Viewer work | `IDP-<ID>` | `<ID>: <summary>` | `ExtViewer(<ID>): <short title>` |
| Document Repository work | `IDP-<ID>` | `<ID>: <summary>` | `DocRepo(<ID>): <short title>` |
| General / docs | `docs/<topic>` | `docs: <summary>` | `<short description>` |

- **Branch:** at the start of the task (ORIENT) run `git branch --show-current`. If it is not `IDP-<ID>` (or `docs/*` for general work), the first commit goes on a branch named `IDP-<ID>` created from it; push that branch, not the session/sandbox one ([`policies/branch-and-pr.md`](policies/branch-and-pr.md)). Never commit to `main` or `development`.
- **PR description:** fill `.agent/pr-templates/bug.md` (bug) or `.agent/pr-templates/feature.md` (feature) exactly as-is — every heading, checkbox and placeholder kept, `[x]` only for what is true. General PRs use a short plain description.
- **PR creation:** use the cloud agent's built-in Gitea integration (its pull-request tool). Do not use custom scripts, and never print or request tokens.
- **Self-check before every commit / push / PR:** branch, commit subject, PR title and template all match the table; if any does not, fix it first. Show title + body to the user before the PR is created ([`skills/create-pr/SKILL.md`](skills/create-pr/SKILL.md)).

---

## 3. Source precedence (IDP)

When sources disagree, higher rank wins. Lower ranks are evidence only.

| Rank | Source | Role |
|------|--------|------|
| 1 | User / ADO requirement for this task | Binding scope |
| 2 | `openspec/specs/**` domain specs + `openspec/specs/INDEX.md` | Expected behaviour for subsystems |
| 3 | `.agent/docs/ARCHITECTURE.md`, `PRODUCT.md`, `CONTRIBUTING.md` | Product modes, code map, workflow |
| 4 | This control plane (`.agent/**`) + measured gates | How work is done and proven |
| 5 | Existing tests under `src/test/**` | Regression oracle — not permission to freeze bugs |
| 6 | Implementation under `src/**` | Last — never the requirement |
| 7 | Reference designs in `openspec/reference_design/` | Design patterns and precedent |

Document model / extraction model questions that belong to backend services are **out of scope** unless this package's UI wrapper or data binding is wrong. Do not treat legacy behaviour or external service constraints as deciding oracles for IDP UI contracts.

---

## 4. Validation hierarchy

| Order | Check | How |
|------|--------|-----|
| A | Harness integrity | `python .agent/tools/harness.py doctor` |
| B | Inner gates (L1) | `python .agent/tools/harness.py gate run --lane inner` |
| C | Full unit suite of record | `npm test` or equivalent after `npm install` |
| D | Application build of record | `npm run build` (dev, types, bundle) |
| E | Demo/preview path | `npm run dev` → `http://localhost:5173` (or configured port) |
| F | Feature-specific | Classification: model runs and passes; Extraction: field extraction; Document Repo: storage/retrieval |
| G | External validators | Only if installed; else `NOT RUN` |

**Not of record (do not use as factory proof):** Custom test commands that are not explicitly in `.agent/harness.yaml` gates. Those scripts may exist in `package.json` but are not factory-verified unless gated.

Our suite alone does not prove product correctness for every document; it proves the behaviour under test.

---

## 5. Control plane map

| Path | Purpose |
|------|---------|
| [`task-loop.md`](task-loop.md) | Session loop: orient → route → ground → test → fix → gate → close |
| [`PROJECT-STATE.md`](PROJECT-STATE.md) | Measured truth; update when tasks close or gates run |
| [`instructions.md`](instructions.md) | Harness operating protocol, gate IDs, factory agent table |
| [`project-context.md`](project-context.md) | Stack, architecture hotspots, boundaries |
| [`DECISIONS-REQUIRED.md`](DECISIONS-REQUIRED.md) | Parking lot for decisions awaiting user input |
| [`harness.yaml`](harness.yaml) + [`harness.lock`](harness.lock) | Contract + tool versions & fingerprint |
| [`policies/`](policies/) | Non-negotiable rules |
| [`workflows/`](workflows/) | Procedures by task type |
| [`checklists/definition-of-done.md`](checklists/definition-of-done.md) | Close criteria |
| [`templates/task.md`](templates/task.md) | Task file shape (markdown notes; index via `task.py`) |
| [`skills/`](skills/) | Factory skills |
| [`tools/`](tools/) | `harness.py`, `task.py`, `context_gate.py`, parsers |
| [`evidence/`](evidence/) | Gate artifacts (gitignored) — only proof for `done` |
| [`docs/`](../docs/) | Architecture, product, contributing guides |

---

## 6. Factory workflows (route here)

| Role | Workflow | Trigger |
|------|----------|---------|
| Bug fix (isolate, root cause, failing test, fix, validate, report) | [`workflows/bugfix.md`](workflows/bugfix.md) | ADO type `Bug`; observed vs expected mismatch |
| Feature delivery | [`workflows/feature.md`](workflows/feature.md) | ADO type `Feature`/`User Story`; net-new capability |
| Suite green / unfocus tests | [`workflows/test-case-validator.md`](workflows/test-case-validator.md) | Pre-merge test cleanup |
| Refactor (no behaviour change) | [`workflows/refactor.md`](workflows/refactor.md) | Pure restructure; no product change |
| API contract change | [`workflows/api-change.md`](workflows/api-change.md) | Signature/type/behaviour change to public API |
| Security fix | [`workflows/security.md`](workflows/security.md) | Vuln, authz, secrets, crypto issue |
| Performance optimization | [`workflows/performance.md`](workflows/performance.md) | Latency, memory, bundle size, throughput |
| Test backfill | [`workflows/test-backfill.md`](workflows/test-backfill.md) | Add tests to untested code (no product change) |
| Dependency/framework upgrade | [`workflows/dependency-upgrade.md`](workflows/dependency-upgrade.md) | Package / framework version change |
| Incident / production failure | [`workflows/incident.md`](workflows/incident.md) | Containment first; diagnosis uses root-cause-analysis skill |
| Blocked / stuck | [`workflows/escalation.md`](workflows/escalation.md) | > 3 hypotheses failed; blocked; needs human input |
| Requirements / spec authoring | [`workflows/requirements-analyst.md`](workflows/requirements-analyst.md) | Spec authoring only (no code) |
| Failing test reproduction | [`workflows/test-case-writer.md`](workflows/test-case-writer.md) | Write failing test for a bug |
| Review | [`workflows/reviewer.md`](workflows/reviewer.md) | PR review and approval |
| PR creation | [`workflows/create-pr.md`](workflows/create-pr.md) | Move work to PR for review |
| **Live preview / publish / deploy** (only on explicit user request after a fix is done) | [`workflows/deploy.md`](workflows/deploy.md) | User: "publish", "preview", "share", "deploy" |
| Release / version ship | [`workflows/release.md`](workflows/release.md) | Prepare and ship a release |
| Milestone / ready check | [`workflows/milestone.md`](workflows/milestone.md) | Phase complete / ready queue empty |
| New untracked work | [`workflows/new-work.md`](workflows/new-work.md) | Raw "do X" with no tracked task yet |
| Session end / handoff | [`workflows/session-handoff.md`](workflows/session-handoff.md) | Transfer state to next session/agent |

Every workflow is self-contained and independently runnable; none delegates to a separate role file.

Routing contract: classification at ROUTE is **evidence-or-ask, never
assumption**. An ADO id must be fetched and its work-item type read before
routing — an id alone carries no type. Doubt is resolved by asking the user one
question at a time, not by guessing. Every route prints
`ROUTED: <type> → workflows/<type>.md | ADO: <id|none> | Task: <task-id>` — a
silent classification is not a classification. See
[`task-loop.md`](task-loop.md) §1 ROUTE.

---

## 7. Commands (repo root) — of record

```text
python .agent/tools/harness.py doctor
python .agent/tools/harness.py validate
python .agent/tools/harness.py gate list
python .agent/tools/harness.py gate run --lane inner
python .agent/tools/task.py status
python .agent/tools/task.py next

npm install          # prerequisite — never claim build/test PASS without it
npm run build        # compile / bundle (inner gate `compile`)
npm test             # Jest/Vitest suite of record (inner gates `tests`, `coverage-diff`)
npm run dev          # theme + src + browser preview → http://localhost:5173
```

Do **not** treat custom test scripts, `npm run ci-test`, or `npm run ci-compile` as of-record proof unless explicitly declared in `.agent/harness.yaml` gates. Do not invent new verify commands without explicit user permission and a written reason in the task ## Log.

---

## 8. Non-negotiables (product)

- **Strict refactor policy:** only newly added code for the current task.
- **Minimal diffs;** no formatting or rename sweeps.
- **Preserve public API** unless the task is explicitly `api-change`.
- **Route document-model edits** using `.agent/docs/ARCHITECTURE.md` before changing `src/**`.
- **Classification, Extraction, Repository:** understand the domain model (`docs/architecture/document-classification-model.md`, `extraction-field-contracts.md`, etc.) before implementing.
- **Preview:** `npm run dev` → `http://localhost:5173` after `npm install`.

---

## 9. Session start (every host)

```text
read .agent/AGENTS.md          # this file
read .agent/task-loop.md
read .agent/PROJECT-STATE.md
python .agent/tools/task.py status
python .agent/tools/harness.py doctor
```

Resolve the ADO `<ID>` and apply the *Naming & PR Standard* (section above) to every branch, commit and PR in the session.

Then run the Context Gate (before any `src/**` read):

```text
python .agent/tools/harness.py context start <type> --task <T-id>
```

It prints the full routed workflow and required references, and records each gate. `context check` must print `CONTEXT READY` before `src/**` is opened; `task.py done` refuses otherwise. Route via [`task-loop.md`](task-loop.md). Do not improvise a parallel process.

---

## 10. Explicit gates and domains

### Document Classification Work

- **Spec:** [`docs/architecture/document-classification-model.md`](../docs/architecture/document-classification-model.md), [`openspec/specs/classification/spec.md`](../openspec/specs/classification/spec.md) (or equivalent)
- **Component:** `src/features/classification/`
- **Skill:** [`skills/document-classifier/SKILL.md`](skills/document-classifier/SKILL.md)
- **Tests:** `src/test/features/classification/**`

### Document Extraction Work

- **Spec:** [`docs/architecture/extraction-field-contracts.md`](../docs/architecture/extraction-field-contracts.md), [`openspec/specs/extraction/spec.md`](../openspec/specs/extraction/spec.md) (or equivalent)
- **Component:** `src/features/extraction/`
- **Skill:** [`skills/field-extractor/SKILL.md`](skills/field-extractor/SKILL.md)
- **Tests:** `src/test/features/extraction/**`

### Document Repository / Navigation Work

- **Spec:** [`docs/architecture/repository-navigation-model.md`](../docs/architecture/repository-navigation-model.md), [`docs/work-packages/CLIENTPKG-006-document-repository.md`](../docs/work-packages/CLIENTPKG-006-document-repository.md)
- **Component:** `src/features/repository/`
- **Skill:** [`skills/repo-navigator/SKILL.md`](skills/repo-navigator/SKILL.md)
- **Tests:** `src/test/features/repository/**`

---

## 11. Conflicts: this file vs. `.agent/`

This file is an adapter to the root. If this file ever contradicts `.agent/`, **`.agent/` wins**.
Put new product rules, policies, or changes in the `.agent/` directory, never in this root-level adapter.
