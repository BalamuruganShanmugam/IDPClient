# Bold IDP — Integrations Reconciliation Register

- **Document ID:** REQ-INTEGRATIONS-001-REG
- **Version:** 1.0
- **Status:** Draft Baseline
- **Purpose:** records every place where REQ-INTEGRATIONS-001, its task-format document and the existing BRD, HLR, harness and client specifications disagreed or were silent, what was decided, and what still needs a human decision. A coding assistant reads this file to know which statement wins.

The [Implementation-Completeness-Contract.md](Implementation-Completeness-Contract.md) constrains *how* work is proved, not *what* is built, so it is outside this precedence list.

**Precedence (highest first):** open decisions marked *decided* here → [Integrations-API-Contract.md](Integrations-API-Contract.md) → [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md) → [REQ-INTEGRATIONS-001-Requirements.md](REQ-INTEGRATIONS-001-Requirements.md) → [REQ-INTEGRATIONS-001-TF-Task-Format.md](REQ-INTEGRATIONS-001-TF-Task-Format.md) → BRD / HLR / harness wording.

---

## 1. Conflicts with existing documents

| # | Existing statement | New requirement | Resolution | Edited |
|---|---|---|---|---|
| X-01 | BRD §8, HLR §3, Harness §5.1, Phase-1 openspec: input channels are Web Upload, Drag & Drop, **Email**, Shared Folder, SharePoint, REST API (6) | 11 input connectors; no Email connector | Business channel list rewritten to the connector catalogue. Email kept as a Phase 1 business requirement without a connector; **INT-D01** | BRD, HLR, Harness, openspec Phase-1 |
| X-02 | BRD §8, HLR §11, Harness §5.9, Vision Harness §13.10: outputs SAP, Dynamics 365, Salesforce, SharePoint, REST, Database | 5 output connectors (REST, Webhook, Database, Data Lake, Analytics) | Catalogue replaces the list. SAP, Dynamics, Salesforce, SharePoint stay target systems reached through generic connectors; native adapters follow. Matches the recorded decision "REST export and Microsoft ecosystem before SAP and Salesforce" (D-003 legacy). **INT-D02** | BRD, HLR, Harness, Vision Harness, openspec Phase-1 |
| X-03 | BRD success metric "6 input sources, 10+ future" | 11 input connectors + REST API | Metric restated as 12; "5+ integrations" restated as 5 output connector types | BRD |
| X-04 | HLR §17 P0 included "REST API / Database export"; P1 included Email/Shared Folder/SharePoint intake and SAP/Dynamics/Salesforce/SharePoint connectors | REQ rollout stages: Stage 1 = Web + Batch + REST output; Database output = Stage 4 | P0 = REST output only; Database in P1. **INT-D04** | HLR §11, §17 |
| X-05 | HLR §11 idempotency key = tenant + document ID + approved version | REQ DST-R03 key = document id + connector id + mapping version | Key extended to tenant + document + approvalVersion + connector + mappingVersion + eventType + forceSequence (contract §7.3). "Approved version" is now the integer `approvalVersion` defined in HLR §4 | HLR §4, §11, Harness §6.5 |
| X-06 | Phase 0 HLR already defines API Clients and Secrets Management | REQ defines API clients and an environment-variable store | They are the same things; the Integrations tabs are their UI. Cross-references added, no duplicate definition | Phase 0 HLR |
| X-07 | Screen Catalog SCR-013 permission `integrations.manage` | Permissions `Integration.Read/Manage/Test/Secret` | Mapping table in contract §1.4; SCR-013 text updated; real client constants confirmed at the Context Gate (**INT-D12**) | Screen Catalog |
| X-08 | Screen Catalog has no public screen; "auth screens remain mock-only" | Mobile upload needs an unauthenticated page that calls a real route | New SCR-020 and rule; CLIENTPKG-016 | Screen Catalog |
| X-09 | Repository DTO `source` is a free-text string | Source kind, connector, external id, location, retrieval time (SRC-C05, PIPE-03) | CLIENTPKG-006 and -011 gain Source column/filter and header source; `source` kept as a compatibility display string | CLIENTPKG-006, -011 |
| X-10 | CLIENTPKG-011 forward reference "WP-012 Readiness" | WP-012 now names the server integration framework | Reworded to "Follow-On Readiness" | CLIENTPKG-011 |
| X-11 | Module catalog M109 scopes only "connector configuration, mapping, status monitoring" | Full Integrations module | M109 points at `docs/integrations/` and CLIENTPKG-012..016 | openspec catalog |
| X-12 | Task template cites `openspec/specs/integrations/spec.md` | File did not exist | Created as the citable leaf spec and listed in `openspec/specs/INDEX.md` | openspec specs |

### Task-graph amendments adopted from the server work-package analysis

- T-105 is a dependency of T-106 and T-107 (connectors resolve credentials); T-102 and T-110 are dependencies of T-106 (ingestion needs storage and source metadata). Connector tasks inherit through T-106.
- T-102, T-103 and T-106 are each more than one reviewable pull request (`TF-01`): keep the task ids and split into letter-suffixed pull requests (T-102a/b, T-103a/b, T-106a/b/c); acceptance criteria stay attached to the parent task.

### Package numbering

The task-format document calls the server framework **WP-012**, connectors **WP-013** and the UI **WP-014**. In this client repository the UI is delivered as **CLIENTPKG-012 to CLIENTPKG-016** (WP-014 ≡ those five). The server documents are authored here under `docs/integrations/server-work-packages/` to be mirrored unchanged into the server repository.

| Task-format ID | Delivered by |
|---|---|
| T-401 | CLIENTPKG-012 |
| T-402, T-406 (batch panel, mobile link issue panel) | CLIENTPKG-013 |
| T-403 | CLIENTPKG-014 |
| T-404, T-405 | CLIENTPKG-015 |
| *(not in the task list; gap R-13)* public mobile upload page | CLIENTPKG-016 |
| T-101 … T-110, T-201 … T-305 | server WP-012, WP-013 (`server-work-packages/`) |

---

## 2. Inconsistencies inside the new documents

| # | Statement(s) | Problem | Resolution (where) |
|---|---|---|---|
| R-01 | DST-W04 offers `failed`, `status-changed` events; DST-C04 and NG2 forbid delivery for Failed / ReviewRequired documents | Contradiction | Non-data-bearing notification events carry metadata only and are webhook-only; data-bearing events obey DST-C04 (contract §7.1). **INT-D03** |
| R-02 | DST-W03 "stable event id per delivery attempt so consumers can deduplicate" | An id that changes per attempt cannot deduplicate retries | `eventId` is stable across all attempts of one delivery; attempt number in `X-BoldIdp-Attempt` (contract §7.3) |
| R-03 | DST-W02 signs "the raw body" | Replayable with a new timestamp | Signature covers `timestamp + "." + body` (contract §7.5). **INT-D11** |
| R-04 | SRC-W03 / SRC-W05 want multi-file on the web upload; §8.1 forbids changing the bare existing response | Cannot both hold on the existing route | Existing route unchanged; new versioned `POST /integrations/batch-uploads` serves web multi-file and batch (contract §8.1) |
| R-05 | SRC-W03 "documented maximum count and per-file size limit" | Never documented | Defaults in contract §12 (20 / 100 files, 50 MB). **INT-D08** |
| R-06 | REQ Stage 1 omits Mobile Upload; task-format Wave 4 builds T-203 in the first slice | Release tier unclear | Built early, released with Stage 2. **INT-D05** |
| R-07 | §9 pill labels (Active, Disabled, Degraded, Error) vs §7.3 health values vs state Disabled/Enabled | Three vocabularies, no mapping | Mapping table in contract §2.2 |
| R-08 | SRC-C03 "Enabled only after a successful test" | Silent on config edits after the test | Any config or credential change resets `requiresTest` and disables an Enabled connection (contract §2.2). **INT-D09** |
| R-09 | DEC-04 "single-use links" vs SRC-M03 "maximum uses" | Fixed vs configurable | `maxUses` configurable, default 1 (contract §6.3) |
| R-10 | SRC-B04 batch job id + CSV report; no route | Missing contract | `GET /batch-uploads/{id}` and `/report` (contract §8.1) |
| R-11 | §8.2 "per-run item outcomes" | No route | `GET /sources/{id}/sync-runs/{runId}/items` (contract §4.2) |
| R-12 | T-108 "token endpoint" / authorization-code flow | Routes undefined | `/api/v1/oauth/token`, `/authorize` (contract §8.8). **INT-D07** |
| R-13 | §9 UI lists four tabs, no mobile landing page | Mobile link has nowhere to land | CLIENTPKG-016, SCR-020, token in URL fragment (contract §6.3) |
| R-14 | Only SharePoint and webhook configuration examples | 14 connectors without a field list | `Integrations-Connector-Config-Schemas.md` |
| R-15 | Request/response bodies, status vocabularies, error codes, mapping language, event envelope absent | Server and client would diverge | Contract §2, §4–§7, §10 |
| R-16 | No SSRF, archive-bomb, CSV-injection, public-route controls | Security gaps | `GAP-SEC-01…22` (contract §11) |
| R-17 | Environment-variable `type` values unspecified | UI select and server validation undefined | Contract §2.4 |
| R-18 | UI-05 says the shared client "omits bearer authorization" | Prerequisite for every call | CLIENTPKG-012 owns the change |
| R-19 | Source health `Unknown` reachable? | Ambiguous | Only for an Enabled connection awaiting its first check (contract §2.2) |

---

## 3. Open decisions

Each has a **default that implementers follow until a human decides otherwise**. Mirrored in `.agent/DECISIONS-REQUIRED.md` (D-011 … D-025, plus D-029 … D-031 for INT-D16 … INT-D18). *Blocking* means the named tasks cannot start without the default being confirmed.

| ID | Decision | Default applied | Affects | Blocking |
|---|---|---|---|---|
| INT-D01 | Email intake: add a connector (`email-inbox`, IMAP or Microsoft Graph mailbox) or drop Email from Phase 1 | Stays a P1 business requirement; a follow-on connector spec is written before the P1 intake gate | BRD, HLR §3, Harness §5.1 | No |
| INT-D02 | Native SAP / Dynamics 365 / Salesforce / SharePoint output adapters | Follow-on increment; Phase 1 reaches them via REST, Webhook, Database | BRD, HLR §11 | No |
| INT-D03 | Webhook `document.failed` and `document.status-changed` metadata-only events despite DST-C04 | Allowed, webhook only, no extraction data | Contract §7.1 | No |
| INT-D04 | Database output tier (HLR said P0, REQ Stage 4) | P1 | HLR §11, §17 | No |
| INT-D05 | Mobile upload release tier | Built in Wave 4, released with Stage 2 | Rollout | No |
| INT-D06 | Persistence EF Core + PostgreSQL (DEC-01, TF-Q1, TF-Q8) and durable queue Azure Service Bus or RabbitMQ (DEC-02, TF-Q2), secret key custody (DEC-03) | EF Core + PostgreSQL; durable queue behind the typed job envelope; platform-managed key with envelope encryption | T-103, T-105, production enablement | **Yes — T-103** |
| INT-D07 | OAuth route paths `/api/v1/oauth/token` and `/authorize` | As proposed | T-108, CLIENTPKG-015 | No |
| INT-D08 | Limits: 50 MB per file; 20 files (web) / 100 files (batch); link 60 min, 1 use, 25 MB | As listed | Contract §12 | No |
| INT-D09 | Editing a connection's configuration or credentials disables an Enabled connection until re-tested | Yes | Contract §2.2 | No |
| INT-D10 | SSRF egress model (allow-list for internal hosts; deny loopback / metadata always) | As in GAP-SEC-01 | T-106, T-301, T-302 | No |
| INT-D11 | Webhook signature covers timestamp + body; stable `eventId` per delivery | As in contract §7.3, §7.5 | T-302 | No |
| INT-D12 | Client permission constants for `Integration.*` | Table in contract §1.4; confirm real names at the CLIENTPKG-012 Context Gate | CLIENTPKG-012 | No |
| INT-D13 | PR template location (TF-Q6) and task-index schema (TF-Q7) | Structure of the task-format §2.1 is used until confirmed | Server task authoring | **Yes — before the first server PR** |
| INT-D14 | Malware-scanning provider (DEC-07, TF-Q4) | Same provider and policy as the web upload path | PIPE-05, T-201… | No |
| INT-D15 | Analytics adapter scope (DEC-05, TF-Q5) | Generic warehouse adapter contract first; vendor adapters later | T-305 | No |
| INT-D16 | Delegated OAuth (SharePoint, OneDrive, Google authorization code) and in-product consent | Deferred; Phase 1 is application-only / service-account; delegated enum values disabled (contract §8.11) | T-209, T-210, T-211 | No |
| INT-D17 | Legacy upload route enforcement of the shared validation (`LegacyUploadEnforcement`) | `ObserveOnly` for one release, `Enforce` later as an `api-change` needing product sign-off (contract SR-02) | T-102, T-201 | No |
| INT-D18 | Inbound event triggers (SharePoint, Azure Blob, S3 notifications) | Deferred; polling only in Phase 1 (contract §8.9) | T-207–T-209 | No |
| INT-D19 | Key Vault references for Azure (SRC-AB05) | Deferred; needs a per-tenant vault allow-list first (contract §2.4, GAP-SEC-17) | T-207 | No |

Decisions already recommended by REQ §15 and adopted unchanged: DEC-06 (two connector IDs over one SMB implementation), DEC-08 (event version segment `v1`).

---

## 4. Defaults a product owner may change in one place

See contract §12 (limits, lifetimes, retry policy, concurrency) and the connector schemas document (per-connector defaults). Changing a default means changing that one table; no other file restates the number except where it is a UI copy string, which the client package copy table derives from the catalogue.

---

## 5. Documents changed by this integration

| Document | Change |
|---|---|
| `docs/brd/Business-Requirements.md` | §8 input and output channels; §11 platform metrics |
| `docs/hlr/Phase1-Core-IDP-HLR.md` | §3 sources and acceptance; §4 approval version and source search; §11 rewritten; §17 tiers and integration criterion |
| `docs/hlr/Phase0-Platform-Foundation-HLR.md` | API clients and secret store cross-references |
| `docs/harness/Phase-1-Core-IDP-Harness.md` | §5.1, §5.9, §6.1, §6.5 |
| `docs/harness/Product-Vision-Harness.md` | §13.10, traceability row |
| `openspec/phase1/Phase-1-Core-IDP.md`, `openspec/catalogs/Phase-1-Module-Catalog.md` | channels, outputs, M109 pointer |
| `openspec/uiux/Screen-Catalog.md` | SCR-013 permission, SCR-020, scope rules |
| `docs/work-packages/CLIENTPKG-006`, `-011` | source column, filter, header source; `-008`, `-010`, `-011` consistency fixes |
| `openspec/specs/integrations/spec.md`, `openspec/specs/INDEX.md` | new citable spec leaf |
| `.agent/DECISIONS-REQUIRED.md`, `.agent/governance/ARCHITECTURE-INDEX.md`, `.agent/QUICK-START.md` | decisions; index; stale references to deleted files |
