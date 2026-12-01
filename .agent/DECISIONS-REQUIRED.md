# Decisions Required — Bold IDP

Parking lot for questions an agent must not block the entire project on. Decisions recorded here are **human decisions** — the agent picks them up after the human has decided and applies the decision.

Add an entry **before** blocking work. Continue the next unblocked task. Clear the entry when a human decides.

---

## Decision template

| ID | Opened | Task | Domain | Question | Blocking? | Owner | Status | Decision | Decided | Notes |
|----|--------|------|--------|----------|-----------|-------|--------|----------|---------|-------|
| **D-NNN** | YYYY-MM-DD | `T-NNN` | *subsystem* | *exactly one question* | yes/no | *user/team* | `open` / `decided` | *human's choice* | YYYY-MM-DD | *context* |

---

## Active decisions (Phase 1 feature kickoff blockers)

| ID | Opened | Task | Domain | Question | Blocking? | Owner | Status | Decision | Decided | Notes |
|----|--------|------|--------|----------|-----------|-------|--------|----------|---------|-------|
| **D-001** | 2026-10-21 | T-001 | **Core Architecture** | **Deployment mode for Phase 1:** Should Phase 1 (Core IDP) target **Server-side (API)** only, or support **Standalone (Browser + WASM)** as an option?** Impacts: model download size, classification/extraction latency, dev workload. | YES | Product Lead | `open` | — | — | **Impact:** If Standalone chosen, requires WASM toolchain setup + model quantization. If Server-side only, focus on API contract + backend integration tests. **Recommendation:** Start Server-side; Standalone → Phase 2. **References:** `docs/hlr/Phase1-Core-IDP-HLR.md`, `docs/architecture/document-lifecycle-model.md` |
| **D-002** | 2026-10-21 | — | **Repository Design** | **Document state machine:** Should repository track full lifecycle (Upload → Classify → Extract → Review → Approved → Archived) or simplified subset (Pending → Processed → Archived)? | YES | Product Lead | `open` | — | — | **Impact:** Simplified = faster Phase 1 delivery; Full = enterprise compliance (audit trail, re-review). **Recommendation:** Start simplified; add full states → Phase 2. **References:** `docs/architecture/document-lifecycle-model.md`, `docs/architecture/repository-status-mapping.md` |
| **D-003** | 2026-10-21 | — | **Review Workflow** | **Reviewer roles:** Should Phase 1 support (a) single approver, (b) consensus (multiple reviewers), or (c) both? | YES | Product Lead | `open` | — | — | **Impact:** Single = simple UI; Consensus = complex state mgmt (concurrent edits, conflict resolution). **Recommendation:** Start single; consensus → Phase 2. **References:** `docs/architecture/review-workspace-design.md`, `docs/brd/Business-Requirements.md` |
| **D-004** | 2026-10-21 | — | **Extraction Confidence** | **Field confidence reporting:** Should confidence be reported (a) per field, (b) per document, (c) both? | NO (design, not blocking) | Tech Lead | `open` | — | — | **Recommendation:** Both (field = precise, doc = summary). Implement in parallel. **References:** `docs/architecture/field-confidence-strategy.md`, `docs/architecture/extraction-field-contracts.md` |
| **D-005** | 2026-10-21 | — | **Classification Model** | **Classification output format:** Should model return (a) single best class, (b) top-N candidates with confidence, or (c) both? | YES | ML Lead | `open` | — | — | **Impact:** Single = simple extraction; Top-N = enables manual correction + retraining loop. **Recommendation:** Start top-3 (best + alternates). **References:** `docs/architecture/document-classification-model.md` |
| **D-006** | 2026-10-21 | — | **API Contract** | **Breaking change:** Should extraction field schema v1.0 be finalized now, or kept open for iteration during feature dev? | YES | Tech Lead | `open` | — | — | **Impact:** Finalized = locked contract (api-change → breaking workflow); Iterate = rapid experiment (refactor tasks). **Recommendation:** Finalize core fields (doc_id, confidence, etc.); mark extension fields as beta. **Policy:** [`policies/public-api-stability.md`](policies/public-api-stability.md). **References:** `docs/architecture/extraction-field-contracts.md`, `openspec/specs/phase1/extraction/spec.md` |
| **D-007** | 2026-10-21 | — | **Testing Strategy** | **E2E test coverage:** Should Phase 1 include end-to-end tests (upload → classify → extract → review → export), or unit + integration only? | NO (not blocking) | QA Lead | `open` | — | — | **Recommendation:** Unit + integration (faster gates); E2E → Phase 2 (after API stable). **References:** `task-loop.md` phases 3–5 (test-first, implement, gate). |
| **D-008** | 2026-10-21 | — | **Concurrent Edits** | **Review workspace concurrency:** If two reviewers edit the same document simultaneously, should the system (a) last-write-wins, (b) merge, or (c) lock? | YES | Product Lead | `open` | — | — | **Impact:** Last-write-wins = simple, lossy; Merge = complex, requires conflict logic; Lock = pessimistic, blocks reviewers. **Recommendation:** Lock (pessimistic) for Phase 1; merge → Phase 2. **References:** `docs/architecture/review-workspace-design.md` |
| **D-009** | 2026-10-21 | — | **Export Formats** | **Document export:** Should Phase 1 support (a) PDF only, (b) PDF + CSV, (c) PDF + CSV + JSON? | NO (not blocking) | Product Lead | `open` | — | — | **Recommendation:** PDF only (via existing viewer); CSV + JSON → Phase 2. **References:** `docs/work-packages/CLIENTPKG-011-document-viewer.md` |
| **D-010** | 2026-10-21 | — | **Extensibility** | **Custom classifiers:** Should Phase 1 architecture support pluggable / custom classification models, or is built-in model sufficient? | NO (Phase 2) | ML Lead | `open` | — | — | **Recommendation:** Built-in model Phase 1; custom model plugin → Phase 2 (requires model lifecycle mgmt). **References:** `docs/architecture/document-classification-model.md` |
| **D-011** | 2026-11-11 | — | **Integrations (INT-D01)** | Email intake: add an `email-inbox` connector or drop Email from Phase 1? | NO | Product Lead | `open` | — | — | Default: stays a P1 business requirement; follow-on connector spec written before the P1 intake gate. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-012** | 2026-11-11 | — | **Integrations (INT-D02)** | Native SAP / Dynamics 365 / Salesforce / SharePoint output adapters in Phase 1 or follow-on? | NO | Product Lead | `open` | — | — | Default: follow-on; Phase 1 reaches them via REST, Webhook, Database connectors (matches legacy D-003). See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-013** | 2026-11-11 | — | **Integrations (INT-D03)** | Allow webhook `document.failed` / `document.status-changed` metadata-only events despite the Approved-only delivery rule? | NO | Product / Security | `open` | — | — | Default: yes, webhook only, no extraction data. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-014** | 2026-11-11 | — | **Integrations (INT-D04)** | Database output tier: HLR said P0, REQ rollout says Stage 4. | NO | Product Lead | `open` | — | — | Default: P1. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-015** | 2026-11-11 | — | **Integrations (INT-D05)** | Mobile upload release tier (built in Wave 4, REQ Stage 1 omits it). | NO | Product Lead | `open` | — | — | Default: built early, released with Stage 2. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-016** | 2026-11-11 | — | **Integrations (INT-D06)** | Persistence (EF Core + PostgreSQL), durable queue (Service Bus or RabbitMQ), secret key custody (platform key, envelope encryption). | YES (blocks server task T-103) | Architecture | `open` | — | — | Default: as recommended in REQ-INTEGRATIONS-001 §15 DEC-01/02/03. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-017** | 2026-11-11 | — | **Integrations (INT-D07)** | OAuth route paths `/api/v1/oauth/token` and `/api/v1/oauth/authorize` for API-client tokens. | NO | Architecture | `open` | — | — | Default: as proposed in the API contract §8.8. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-018** | 2026-11-11 | — | **Integrations (INT-D08)** | Upload limits: 50 MB per file; 20 files web / 100 batch; mobile link 60 min, 1 use, 25 MB. | NO | Product Lead | `open` | — | — | Default as listed in the API contract §12. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-019** | 2026-11-11 | — | **Integrations (INT-D09)** | Editing a connection's configuration/credentials disables an Enabled connection until re-tested. | NO | Product / Security | `open` | — | — | Default: yes. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-020** | 2026-11-11 | — | **Integrations (INT-D10)** | SSRF egress model: tenant-admin allow-list for internal hosts; loopback and cloud-metadata ranges always denied. | NO | Security | `open` | — | — | Default: GAP-SEC-01. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-021** | 2026-11-11 | — | **Integrations (INT-D11)** | Webhook signature covers `timestamp.body`; `eventId` stable per delivery (not per attempt). | NO | Architecture | `open` | — | — | Default: yes (clarifies DST-W02/W03). See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-022** | 2026-11-11 | — | **Integrations (INT-D12)** | Client permission constants for Integration.Read/Manage/Test/Secret and mapping of legacy key `integrations.manage`. | NO | Tech Lead | `open` | — | — | Default: mapping table in API contract §1.4; confirm at the CLIENTPKG-012 Context Gate. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-023** | 2026-11-11 | — | **Integrations (INT-D13)** | PR template location (`.agent/pr-templates/` does not exist) and task-index schema extension (server repo process). | YES (blocks first server PR) | Tech Lead | `open` | — | — | Default: task-format §2.1 structure until confirmed. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-024** | 2026-11-11 | — | **Integrations (INT-D14)** | Malware-scanning provider for connector-ingested files. | NO | Security | `open` | — | — | Default: same provider/policy as web upload. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-025** | 2026-11-11 | — | **Integrations (INT-D15)** | Analytics platform adapter scope in Stage 4. | NO | Product Lead | `open` | — | — | Default: generic warehouse adapter contract first, vendor adapters later. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-026** | 2026-11-11 | — | **Review** | Canonical review route and editing package: confirm `/documents/{documentId}/review` as the single user-facing route (S-004R `/review/:reviewId` becomes a redirecting alias), S-004R as the follow-on editing package adopting the three-region layout and 90/75 bands, and a documentId-to-reviewId lookup. | YES (blocks the editing package) | Product / Tech Lead | `open` | — | — | Default: yes to all. Found by the openspec consistency review: S-004R routes, 95/80 bands and queue item without documentId conflict with CLIENTPKG-006/010. |
| **D-027** | 2026-11-11 | — | **Schema management** | Re-baseline S-005R: its WP-07..24 are marked blocked on server APIs, but `schema-package-api-contract.md` and recent commits show the package APIs exist. | NO | Tech Lead | `open` | — | — | Default: treat the APIs as available per the contract and verify against the server before closing. |
| **D-028** | 2026-11-11 | — | **Repository** | Confirm the mapping of repository business status Needs Review to review status NeedsReview and InReview (not stated anywhere today). | NO | Product Lead | `open` | — | — | Default: yes; document it in `docs/architecture/repository-status-mapping.md`. |
| **D-029** | 2026-11-11 | — | **Integrations (INT-D16)** | Delegated OAuth modes and in-product consent for SharePoint, OneDrive and Google Drive in Phase 1? | NO | Product / Security | `open` | — | — | Default: deferred; application-only and service-account modes only. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-030** | 2026-11-11 | — | **Integrations (INT-D17)** | Enforce the shared upload validation (size, duplicate, scan) on the existing `POST /documents/upload` route? | NO | Product Lead | `open` | — | — | Default: `ObserveOnly` for one release, then `Enforce` as an api-change. See `docs/integrations/Integrations-Reconciliation-Register.md`. |
| **D-031** | 2026-11-11 | — | **Integrations (INT-D18)** | Inbound event triggers (Graph, Event Grid, EventBridge) in Phase 1? | NO | Architecture | `open` | — | — | Default: deferred; polling only. See `docs/integrations/Integrations-Reconciliation-Register.md`. |

---

## Resolved decisions (historical)

| ID | Opened | Task | Domain | Question | Decided | Decision | Date | Notes |
|----|--------|------|--------|----------|---------|----------|------|-------|
| **D-001 (legacy)** | 2026-10-01 | — | **Implementation Stack** | Which concrete application stack will implement the platform? | YES | React/Vite/TypeScript client + .NET backend (separate repo). Use Syncfusion only where product scope requires it. | 2026-10-01 | Resolved during bootstrap. BRD references Microsoft ecosystem + Syncfusion OCR/extraction. |
| **D-002 (legacy)** | 2026-10-01 | — | **First Executable Slice** | What is the first implementation slice after bootstrap? | YES | Start with authentication, tenant management, audit logging foundation (Phase 0 prerequisites). | 2026-10-01 | Resolved during bootstrap. Foundation defines security boundary. |
| **D-003 (legacy)** | 2026-10-01 | — | **External Integration Order** | Which external integrations first? | YES | Start with REST export + Microsoft ecosystem before SAP/Salesforce (lower-friction targets). | 2026-10-01 | Resolved during bootstrap. Helps prove integration framework earlier. |

---

## Rules

1. **Prefer parking over idle waiting:** If work can proceed elsewhere (different task, different subsystem), do not wait. Park the decision and continue.

2. **Human decisions only:** Agent never auto-decides:
   - Breaking API changes (public-api-stability policy).
   - License / security changes.
   - Feature scope expansion (scope creep → new task).
   - Requirements / spec authoring (user owns this).
   - Risk-gated approvals (deployment, release, incident containment).

3. **Blocking vs. non-blocking:**
   - `Blocking = YES`: work stops until decided (e.g., deployment mode, review workflow, API contract).
   - `Blocking = NO`: nice-to-have design choice; work continues in parallel (e.g., export formats, E2E testing strategy).

4. **Do not delete resolved rows:** Mark `Status = decided`, fill `Decision` column, record `Decided` timestamp, and leave the row for audit trail.

5. **Evidence:** Include links to relevant specs, BRD, HLR, or architecture docs.

---

## How to use this file

### Agent: Add a decision

When you encounter a question that blocks work:

```text
python .agent/tools/task.py block <id> --reason "D-NNN: awaiting decision"
```

Then add a row to the table above:
- `ID`: D-001, D-002, etc. (auto-increment)
- `Opened`: today's date
- `Task`: T-id of the blocked task
- `Domain`: subsystem (Core Architecture, Repository, etc.)
- `Question`: exactly one, clear question (not compound)
- `Blocking?`: YES or NO
- `Owner`: person who decides (Product Lead, Tech Lead, etc.)
- `Status`: open
- `Decision`: leave blank
- `Decided`: leave blank
- `Notes`: context, references, recommendation

Continue the next unblocked task.

### Human: Decide

For each `open` decision:

1. Read the question and context.
2. Consult the referenced specs / BRD / architecture docs.
3. Reply with your decision (exactly one choice, not multiple):
   - Update the `Decision` column with your choice.
   - Set `Status` = `decided`.
   - Record `Decided` = today's date.

### Agent: Apply the decision

Once a decision is `decided`:

1. Unblock the task: `python .agent/tools/task.py unblock <id>`
2. Update the task notes with the decision link.
3. Continue work using the human's decision as ground truth.

---

## Parking lot integrity

- Keep the table sorted by `ID` (D-001, D-002, ...).
- Do not skip IDs (if D-003 is resolved, D-004 still uses D-004, not D-003b).
- Do not hide decisions in chat — record them here.
- Do not modify resolved decisions (audit trail = immutable).
- When a decision becomes irrelevant (scope removed, feature cancelled), mark it `Status = cancelled` (do not delete).

---

## Cross-references

- **Blocking decisions:** See blocking task ID in `task.py list --status blocked`.
- **Product scope:** `docs/brd/Business-Requirements.md` (source of truth for features).
- **High-level requirements:** `docs/hlr/Phase1-Core-IDP-HLR.md` (Phase 1 scope).
- **Architecture:** `docs/architecture/` (design implications of decisions).
- **Policies:** `.agent/policies/` (autonomy-boundary, public-api-stability, etc.).
- **Specs:** `openspec/specs/` (cite specific requirement R# / F# sections).

---

**Version:** Bold IDP · Phase 1 · Decisions v1.0 · Last updated: 2026-10-21
