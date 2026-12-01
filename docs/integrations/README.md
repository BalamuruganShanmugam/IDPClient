# Bold IDP — Integrations Specification Set

Entry point for everything about connectors (11 inputs, 5 outputs), API clients, the secret store and the Integrations UI. Status: **Draft Baseline** — complete enough to schedule, with the open decisions in the register carrying defaults.

## Ownership across repositories

| Concern | Repository | Where specified |
|---|---|---|
| Integrations UI, public mobile upload page, repository/viewer source display | `bold-idp` (this repo) | `docs/work-packages/CLIENTPKG-012` … `-016`, `CLIENTPKG-006`, `-011` |
| Framework, connectors, OAuth token endpoints, public upload route, persistence, jobs | `bold-idp-server` | `server-work-packages/WP-012`, `WP-013` (authored here to be mirrored unchanged into the server repo) |
| The contract both sides build against | shared | `Integrations-API-Contract.md`, `Integrations-Connector-Config-Schemas.md` |

## Documents

| # | Document | Role |
|---|---|---|
| 1 | [REQ-INTEGRATIONS-001-Requirements.md](REQ-INTEGRATIONS-001-Requirements.md) | Imported requirement (IDs `SRC-*`, `DST-*`, `CFG-*`, `TEN-*`, `REL-*`, `PIPE-*`, `NFR-*`, `UI-*`) |
| 2 | [REQ-INTEGRATIONS-001-TF-Task-Format.md](REQ-INTEGRATIONS-001-TF-Task-Format.md) | Imported task format and the 32 tasks T-101 … T-406 |
| 3 | [Integrations-API-Contract.md](Integrations-API-Contract.md) | Normative addendum: conventions, enums, DTOs, routes, errors, events, mapping, security controls `GAP-SEC-*`, server design resolutions |
| 4 | [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md) | One definition per connector: credentials, fields, cursor/idempotency, test checks, JSON schema, example |
| 5 | [Integrations-Reconciliation-Register.md](Integrations-Reconciliation-Register.md) | Conflicts with existing docs, internal inconsistencies, open decisions `INT-D01` … `D18` with defaults |
| 6 | [Implementation-Completeness-Contract.md](Implementation-Completeness-Contract.md) | What "complete" means, tool-checkable; stop conditions; tooling gaps |
| 7 | [server-work-packages/WP-012-integration-framework.md](server-work-packages/WP-012-integration-framework.md) | Server framework, tasks T-101 … T-110 |
| 8 | [server-work-packages/WP-013-integration-connectors.md](server-work-packages/WP-013-integration-connectors.md) | Server connectors, tasks T-201 … T-305 |
| 9 | `../work-packages/CLIENTPKG-012` shell and foundation · `-013` sources · `-014` destinations · `-015` API clients and environment variables · `-016` public mobile upload page | Client packages |
| 10 | `../../openspec/specs/integrations/spec.md` | Citable leaf spec (S-009) |
| 11 | [OneDrive-Phase1-Connection-Setup.md](OneDrive-Phase1-Connection-Setup.md) | Step-by-step Phase 1 OneDrive connection field guide |
| 12 | [Production-Source-Destination-Field-Guide.md](Production-Source-Destination-Field-Guide.md) | Competitor patterns and the fill-in sheet for every source and destination |
| 13 | [Connector-Input-Output.md](Connector-Input-Output.md) | Input values and output results for every source and destination, including network-team placeholders |

## Precedence

Decided register entries → API contract → connector schemas → imported requirement → imported task format → BRD / HLR / harness wording.

## Reading order for an implementer

1. `AGENTS.md` and the Context Gate. 2. Register §3 (defaults). 3. Completeness contract §1–§3. 4. API contract sections the package cites. 5. The package. 6. Connector schema section, for a connector task.

## Notes for implementers

- **Task ids.** The catalogue ids T-101 … T-406 are scope labels from the task-format document. Record the catalogue id in the task title; use the id issued by `python .agent/tools/task.py add` for `--task` (the client harness issues T-002 upward).
- **PR title types.** `Service(`, `API(` and `Infra(` in the task-format document apply to the server repository only. In this repository use the CI-enforced types in the root `AGENTS.md` (`Feature(<ID>):` for these packages).
- **Mirroring.** In the server repository the contract documents are mirrored under `docs/integrations/` and the server work packages under `docs/work-packages/` unchanged; their relative links then resolve.
- **Settings route.** `GET/PUT /api/v1/integrations/settings` (egress allow-list, outbound kill-switch) has no UI in the Phase 1 client packages; it is operated by API until a settings package is added.

## Counts

| Item | Count |
|---|---|
| Connectors | 16 (11 source, 5 destination) |
| Server tasks | 26 (T-101 … T-110, T-201 … T-211, T-301 … T-305) |
| Client packages | 5 (CLIENTPKG-012 … 016) |
| Task-format UI tasks mapped | 6 (T-401 … T-406) plus the mobile page not in the task list |
| Documents in this folder | 8 plus 2 server work packages |
