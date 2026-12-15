# S-009 Integrations — Specification (leaf)

The spec id S-009 (Integrations) is the one reserved in `.agent/templates/SPECIFICATION-OWNERSHIP-REFERENCE.md`.

Spec format: leaf-v3
Specification ID: S-009
Domain: integrations
Repository: client and server (the contract is shared; this repository implements the client)
Status: DRAFT_BASELINE
Planning status: WORK_PACKAGES_DRAFTED (client packages CLIENTPKG-012 to CLIENTPKG-016; server packages in `docs/integrations/server-work-packages/`); implementation not started

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`) and by the task template (`openspec/specs/integrations/spec.md — <requirement line>`). It cites, and does not replace, the documents in `docs/integrations/`. On conflict the precedence in `docs/integrations/Integrations-Reconciliation-Register.md` applies.

---

# Overview

Integrations makes Bold IDP a two-way document platform. Documents enter through 11 input connectors (3 user channels, 8 storage platforms) and REST API submission by API clients. Approved results leave through 5 output connectors. Every connector shares one configuration, credential, health, delivery and audit model. The Integrations module in the client (`/integrations`, SCR-013) administers Sources, Destinations, API clients and Environment variables; a public mobile upload page (SCR-020) accepts documents through an issued link.

# Sources (open one leaf per task)

| Need | Open |
|---|---|
| Requirement IDs `SRC-*`, `DST-*`, `CFG-*`, `TEN-*`, `REL-*`, `PIPE-*`, `NFR-*`, `UI-*` | `docs/integrations/REQ-INTEGRATIONS-001-Requirements.md` |
| Routes, DTOs, statuses, errors, events, mapping, security controls `GAP-SEC-*` | `docs/integrations/Integrations-API-Contract.md` |
| Per-connector fields, credentials, cursors, test checks | `docs/integrations/Integrations-Connector-Config-Schemas.md` |
| Which statement wins; open decisions `INT-D01…D18` | `docs/integrations/Integrations-Reconciliation-Register.md` |
| Server tasks `T-101…T-305`, task card format, definition of done | `docs/integrations/REQ-INTEGRATIONS-001-TF-Task-Format.md`, `docs/integrations/server-work-packages/WP-012-integration-framework.md`, `WP-013-integration-connectors.md` |
| Client packages | `docs/work-packages/CLIENTPKG-012` … `CLIENTPKG-016` |
| Completeness rules for implementers | `docs/integrations/Implementation-Completeness-Contract.md` |

# Architecture Constraints

- **AC-1:** Additive only. No existing route, request or response shape changes (`PIPE-06`, `NFR-12`). `POST /api/v1/documents/upload` keeps its bare response.
- **AC-2:** Secrets are write-only. No secret, token or link URL is stored client-side or rendered after its one-time panel is dismissed (`CFG-06`, `UI-07`, `GAP-SEC-08`).
- **AC-3:** The client connector forms are rendered from the server catalogue schema (contract §3.1). A new connector requires no client code (`NFR-11`).
- **AC-4:** Every client call goes through the shared `apiClient` helpers with bearer authorization added once (CLIENTPKG-012).
- **AC-5:** Tenant isolation and authorization are server-enforced; the client hides controls but never relies on hiding.
- **AC-6:** Light and dark themes through existing tokens only; no new hex values (`UI-02`, `UI-03`, `UI-08`).

# Client Requirements

| ID | Requirement | Package |
|---|---|---|
| IC-1 | `/integrations` renders four tabs and replaces the placeholder | CLIENTPKG-012 |
| IC-2 | Schema-driven connector form, status pill, confirm dialog, one-time secret panel, copy table, permission gating | CLIENTPKG-012 |
| IC-3 | Sources: list, add, edit, test, enable/disable, sync now, sync history, delete; batch upload; mobile link issue/list/revoke | CLIENTPKG-013 |
| IC-4 | Destinations: list, add (with mapping editor), edit, test, enable/disable, delete, deliveries table, retry, force delivery | CLIENTPKG-014 |
| IC-5 | API clients: create, list, edit, rotate, revoke, test; secret shown exactly once | CLIENTPKG-015 |
| IC-6 | Environment variables: create, list, rotate, delete, masked values only, delete blocked while referenced | CLIENTPKG-015 |
| IC-7 | Public mobile upload page, token from URL fragment, upload-only | CLIENTPKG-016 |
| IC-8 | Repository shows and filters by document source; viewer header shows source | CLIENTPKG-006, CLIENTPKG-011 |

## Database destination child tables (ABBYY FlexiCapture database export model)
- The export payload is shaped like the schema (server S005R FR-7D.5): the main table receives the document's single values; each schema table, group and multiple-items field is saved to its own table.
- The field mapping step shows one section per schema table, group and multiple-items field: Table (clear to skip), Key Column, Item Number Column (for a repeating group and the tables, lists and groups inside it), and one column per field, with Format per column for existing tables. One Key Value (document field) select sets the key written to every child table. Main-table fields are the schema's simple, single-value top-level fields.
- Settings are stored in `childTables` of the schema mapping (server S-011 2.2.2.1). Opening a schema stores defaults for every source: table `<MainTable>_<SchemaPath>`, key column from the key field, columns named after the fields, and item number column `<Group>Item`, so a repeating group's rows and its nested rows join on the group item, as in ABBYY.
- Validation: table and column names are identifiers; each child table name differs from the main table and the other child tables; the key column is valid; at least one column is mapped; no column repeats the key or item number column.
- There is no separate Line Items Table section and no `lineItemsTable`, `lineItemsKey`, `lineItemsMap` or `lineItemsFormats` setting.

# Acceptance

Acceptance criteria are the checklists in REQ-INTEGRATIONS-001 §12 plus the per-package acceptance criteria. A package is complete only when the conditions in `docs/integrations/Implementation-Completeness-Contract.md` §3 hold.

# Implementation Log

| Task | Date | Description |
|---|---|---|
| T-002 | 2026-11-23 | S-009-IMPL email sources (S-009C) and watched folders (S-009D) client screens, routing, api clients, and tests. |
| IDP-1002 | 2026-12-01 | Database destination child tables per schema table, group and multiple-items field (ABBYY database export model), legacy line-items carry-over, validation, tests. |
| IDP-1006 | 2026-12-01 | Child tables follow the structured export payload; Item Number Column links nested rows to their parent repeating-group item; legacy Line Items Table section, defaults and validation removed. |
| BUG-0008 | 2026-04-20 | Simplified delete confirmation dialogs for API and SFTP sources by removing the typed resource name confirmation textbox and enabling Delete immediately. |
