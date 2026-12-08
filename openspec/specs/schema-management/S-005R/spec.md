# S-005R Enterprise Schema Administration And Metadata Experience — Client Specification

Spec format: leaf-v3
Specification ID: S-005R
Domain: schema-management
Repository: client
Status: APPROVED_FOR_CLIENT_IMPLEMENTATION (metadata requirements R1 to R3 only; R4 is BLOCKED)
Planning status: READY for WP-S005R-01 to WP-S005R-06; WP-S005R-07 to WP-S005R-24 BLOCKED

Derived, without behavior change, from:
- `openspec/specs/schema-management/S-005R/client-specification.md` (full client specification, revision 3)
- `openspec/specs/schema-management/S-005R/planning.md`
- `openspec/specs/schema-management/S-005R/workpackages/`

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`). The full client specification stays the source of detail. If this leaf and the server specification S005R disagree, the server specification wins.

---

# Overview

The client shows server-persisted classification and schema metadata (document type, classification confidence, schema name, schema version, lifecycle status) on every document screen. It never classifies, resolves a schema, validates or computes lifecycle state. Schema package administration is specified but BLOCKED: the server has an in-process package foundation (factory, validator, system library) but no registry, persistence or package API.

Governance clarification: system packages remain platform-owned and are governed by server-side authorization. Client authoring experiences may permit editing and save workflows for system packages; the client must not disable editing solely because `SchemaSource = System`. Archived packages are read-only in the client and must not be modified.

# Business Context

- The server persists metadata once during processing (S005R FR-5, FR-7) and exposes it on existing DTOs (FR-12).
- Today the client guesses type and schema from file format and defaults to `Invoice` / `Invoice Processing`. That is wrong once the server supplies real values.

# Goals

- One typed metadata model and one formatter used by Repository, Review Queue, Review Workspace, Viewer and History.
- Display exactly what the server sent, with fixed placeholders for missing values.

# Non Goals

- Classification, schema resolution, validation, routing or lifecycle calculation on the client.
- Schema administration screens, package registry, package CRUD, import, export, custom document types, package status lifecycle (all BLOCKED, see Dependencies).
- Any change to navigation, routes, filters, sorting, paging or review workflows.

# Architecture Constraints

- **AC-1:** The server is the source of truth. Client sends and displays; it never infers.
- **AC-2:** Metadata display logic exists once (the formatter). No per-screen copies.
- **AC-3:** Reuse existing state management. No parallel metadata store, shadow model or cache layer.
- **AC-4:** Reuse existing Syncfusion controls and the existing loading experience.
- **AC-5:** Server confidence is 0.0 to 1.0. The formatter converts to percent for display only and never changes the stored value.

# Client Requirements

## R1 Metadata Model
- F1 A typed model for `documentType`, `classificationConfidence`, `schemaName`, `schemaVersion`, `lifecycleStatus`, holding only server-supplied values. Each field may be null; null means not yet assigned (Uploaded or Processing documents).
- F2 `lifecycleStatus` accepts the seven server values (Uploaded, Processing, Ready, ReviewRequired, Completed, Failed, Archived). An unknown value is kept as received.
- **Acceptance:** the model rejects no server value and invents none. Source: client-specification sections 14.1, 15.5.

## R2 Metadata Formatter
- F1 One formatter for the five fields, the only place that decides display text.
- F2 Missing `documentType` shows `—`. Missing `schemaName` shows `—`. Missing `schemaVersion` shows `—`. Missing `classificationConfidence` shows `Not Available`.
- F3 Confidence is shown as `round(value * 100)` followed by `%`: 0.00 shows `0%`, 0.25 `25%`, 0.50 `50%`, 0.62 `62%`, 1.00 `100%`.
- F4 Missing means null, undefined or an empty or whitespace-only string. `0` and the string `Unknown` are real values and are never treated as missing.
- F5 The formatter has no lookup table, no defaults other than the placeholders, no file-format filtering and no name guessing. `Unknown` is shown as `Unknown`. File-format strings such as `PDFDocument` are shown as received, not hidden or replaced.
- F6 Output is plain text and accessible: placeholders read as text, and a percent is announced as a percent.
- **Acceptance:** all rows of client-specification section 15.4 hold; confidence 0.62 displays 62%. Source: sections 15.2, 15.4.

## R3 Remove Client Inference
- F1 Remove `SCHEMA_BY_TYPE`, schema name guessing, document type guessing, file-format based mapping and the `Invoice` / `Invoice Processing` defaults from `src/modules/document-repository/documentMetadata.ts` and from any equivalent location.
- F2 Existing callers (Repository, Review Queue mappers) use the formatter instead.
- F3 Existing Repository and Review Queue behavior, layout, filters, sorting and paging stay unchanged apart from the displayed metadata text.
- **Acceptance:** no client code derives type or schema; existing Repository and Review Queue tests pass. Source: section 2 (impact assessment), section 19.

## R4 Schema Package Administration (BLOCKED)
- F1 Schema Catalog, Package Workspace, designers, creation, import, export, enable and disable, as in client-specification sections 5 to 13.
- **Acceptance:** none now. Each item is BLOCKED until its server dependency exists (Dependencies). The client must not assume a package registry, persistence or CRUD API.

## R5 Admin Schemas Tab Corrections (Schema.md)
The server package registry and its database store now exist, so these items are built against the real API.
- R5.1 Access: Schema Designers open Admin and see only its Schemas tab. Users, Roles and Audit are Tenant Administrator only (S-010-IMPL `canAccess`, unchanged).
- R5.2 Create New Schema: Schema Name (required, unique, 100 characters at most), Description, Document Category (required), Business Area. No Tags. The schema is always created Inactive, then opens in the designer.
- R5.3 Duplicate Existing Schema: the source information card shows name, category, business area, version, field count and rule count. The name defaults to `<source> - Copy`. The description typed by the user is saved on the copy. The copy is Inactive and opens in the designer.
- R5.4 Import Package: the Validation Summary rows show `—` until a package is validated. Messages do not show implementation file names.
- R5.7 The row action menu is never empty. While a schema is inactive, Duplicate and Export stay listed but disabled.
- R5.8 The prebuilt Document Classifier (document type Unknown) is the fallback for unmatched documents. It can be activated without a keyword, pattern or rule. Every other schema still needs one.
- R5.6 Popups in the Schemas tab (create, edit, delete, status change, import) close by themselves after 3 seconds. A "saved" message in the designer also closes after 3 seconds; errors and warnings stay until the user acts.
- R5.5 Designer tabs: General, Fields, Classification, Validation, Settings. No file tree or file names. General shows the stored details. Settings holds the export mapping. Workflow, Testing and Versions are not shown: Workflow and Versions have no feature yet, and test runs are not available from the designer (product decision, 2026-11-30; replaces the eight tabs in Schema.md).
- R5.6 Inactive schemas can be opened and edited, because new and duplicated schemas start Inactive. Duplicate and Export stay locked until the schema is activated.
- **Acceptance:** client tests in `catalog/tests`, `import/components` and `workspace/tests`; server integration tests `Create_Blank_Package_Is_Always_Inactive_And_Can_Be_Activated` and `Duplicate_Keeps_The_Requested_Name_And_Description`.

## R6 Tables, Groups and Multiple Items in the Schema Editor
Follows server FR-7D.1 and the ABBYY Vantage field model.
- F1 The schema grid is a tree. A Table row lists its columns, and a Group row its fields, as indented rows beneath it; columns never appear as top-level rows. Tables and groups start expanded and can be collapsed and expanded.
- F2 The grid has a "Multiple Items" column ("Allow multiple items"). It is enabled for simple fields and groups and disabled, with an explanation, for tables and table columns.
- F3 Column type choices are simple types only (String, Number, Currency, Date, Boolean, Address). Top-level fields and group members can also be Table or Group. `object` is labelled "Group"; `array` is labelled "Array (legacy)" and offered only on a field that already uses it.
- F4 Each Table row has "Add column" and each Group row "Add field"; every row has move up, move down and Delete. Nested rows are labelled by dotted path, for example `Name of LineItems.Quantity`.
- F5 The Add Field dialog has "Allow multiple items" where allowed, and a Columns (table) or Fields (group) list when the type is Table or Group. A new table starts with columns suggested by its name (line items, transactions) or one `Column1`. Names typed for a column never turn it into a table.
- F6 Changing a Table or Group to a simple type asks for confirmation before its columns or fields are removed. Changing a field to Table or Group gives it a starting column or field.
- F7 Before save the client checks the FR-7D.1 rules and shows every problem with its dotted path; the server repeats the checks. Display order is renumbered by position at every level on save.
- F8 The API translator converts `type`/`hint` to `dataType`/`hints` at every level and back.
- **Acceptance:** `SchemaTableColumns.test.tsx` and `schemaFieldStructure.test.ts` pass, and the existing schema editor tests pass with the new "Multiple Items" header.

## R7 Validation Rules and Export Mapping on Nested Fields (ABBYY Vantage)
Follows server FR-7D.6.
- F1 The Validation page lists a row for every field a rule can target, by path: top-level fields, table columns and group members, labelled with their parents ("Line Items › Amount").
- F2 A number or currency table column has a Column Total setting: None, or "Equals" a single-value number or currency field outside tables and repeating groups. Save rejects any other total field.
- F3 Saved rules use the server engine's own types and parameters, so every type runs: list (`values`), date, length (`value`), number bounds or a number-only check, a confidence-only marker, and `columnSum` (`totalField`, `tolerance` 0.01). The confidence threshold is sent on the field's first rule. Rule ids use letters, numbers, `_` and `-` only.
- F4 The Export mapping page (Destination mapping) offers every top-level field (tables, lists and groups map whole) and members of non-repeating groups by path, in the server's order.
- F5 The review screen matches a rule error to a field by schema path and row when the server sends them, so a column error marks only its row.
- **Acceptance:** `nestedRules.test.tsx`, `validationRuleTranslator.test.ts` and the review form tests pass.

# Server Requirements (Client Assumptions Only)

- **SR-1** Metadata fields on Repository, Review Queue and Review Workspace, and Viewer DTOs are as in S005R FR-12 (additive, camelCase). Confidence is 0.0 to 1.0.
- **SR-2** Server statuses are the seven `DocumentStatus` names (S005R FR-1).
- **SR-3** History event types are `ClassificationCompleted`, `ClassificationFailed`, `SchemaAssigned`, `ClassificationOverridden` and optionally `DocumentStatusChanged` (S005R FR-10).
- **SR-4** Implemented on the server but not exposed to the client: `ISchemaPackageSource`, `SystemSchemaPackageLibrary`, `ISchemaPackageValidator`, `SchemaPackageValidator`, `ISchemaPackageFactory`, `SchemaPackageFactory`.

# Dependencies

| ID | Dependency | Type | Blocking |
|---|---|---|---|
| S-005R-DEP-001 | Server release that persists metadata (S005R WP002, WP004, WP007 to WP009) | Server release | WP-S005R-01 to 06 ship with it. Client work may start earlier. |
| S-005R-DEP-002 | Package registry, persistence, CRUD, import and export APIs | Server specification (none exists) | Blocks WP-S005R-07 to 17, 19, 20, 22, 23 |
| S-005R-DEP-003 | Custom document type support (vocabulary expansion or dynamic registration) | Server specification | Blocks WP-S005R-18 |
| S-005R-DEP-004 | Package status beyond `Enabled` | Server specification | Blocks WP-S005R-24 |

# Work Package References

`openspec/specs/schema-management/S-005R/workpackages/`, WP-S005R-01 to 24. Order: WP-01 first, then WP-02 to 06 (parallel). WP-07 to 24 stay BLOCKED. Index with server dependency table: `workpackages/README.md`.

# Acceptance Criteria

- **AC-8.1** Formatter returns `—` for missing type, schema and version, `Not Available` for missing confidence.
- **AC-8.2** Formatter never returns a value the input did not contain.
- **AC-8.3** Confidence 0.62 displays 62%; 0 displays `0%`; `Unknown` displays `Unknown`.
- **AC-8.4** Client inference and `Invoice` defaults are gone.
- **AC-8.5** Existing Repository and Review Queue tests pass. Build, type check, lint and the full test suite pass, with `NOT RUN` never recorded as `PASS`.
- **AC-8.6** No navigation, route, filter, sort, paging or layout regression.

# Implementation Constraints

- **IC-1** Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR per `.agent/pr-templates/`.
- **IC-2** Minimal diff. No formatting sweeps. Test first.
- **IC-3** Do not implement WP-S005R-02 to 06 or any schema administration in WP-S005R-01.
- **IC-4** Never expose `null`, `undefined` or an empty string to users.

# Architecture Decisions

- **D-1** Placeholders replace the client defaults. Product approval of this visible change is pending (client-specification section 23, open decision).
- **D-2** Confidence conversion lives only in the formatter (client-specification section 15.3).

# Backlog References

None yet.

# Implementation Plan References

- `openspec/specs/schema-management/S-005R/planning.md`
- `openspec/specs/schema-management/S-005R/alignment-report.md`

# Traceability References

| Leaf section | Source (client-specification.md) |
|---|---|
| R1 | 14.1, 15.5 |
| R2 | 15.2, 15.3, 15.4 |
| R3 | 2, 19 |
| R4, Dependencies | 1.5, 23 |

# Rule severity (FR-7D.7)

- Every field validation rule and every schema expression rule has a Severity: Error (default; blocks approval in review unless overridden) or Warning (shown in review, never blocks). It is saved as `severity` on the rule.
- The Validation tab no longer has a per-rule Confidence Threshold column. The field's own confidence threshold on the Schema tab is the only confidence setting. An older package keeps its stored rule value, which the server ignores.
- A Date rule's Past Date or Future Date choice is sent to the server as `mode: past` or `mode: future`.
- An expression rule is saved as `{ id, type, severity: 'Error' | 'Warning', expression, message }`. Older rules saved with `reviewerMessage` are converted when the schema is saved. Saving is blocked, with a clear reason, when a rule ID does not start with a letter or uses anything other than letters, numbers, `-` and `_`, or when the reviewer message is empty. The ID hint shows under the field while typing.

# Implementation Log

| Task | Date | Change |
|---|---|---|
| T-273473 | 2026-11-26 | R5 (Schema.md): Admin Schemas tab only for Schema Designers; create always Inactive; duplicate keeps description and shows category and business area; import summary placeholders and no file names; eight designer tabs without file names; inactive schemas editable. |
| T-273473 | 2026-11-27 | Rebuilt on DBProvider (S-010-IMPL kept as is). Schema tab fixes carried over; Schemas tab popups close after 3 seconds. |
| T-273473 | 2026-11-29 | Server fixes from bold-idp-server 4feb10cf carried to DBProvider: ETag exposed to the browser (designer saves), active schemas can be deleted, activating a schema replaces the active one of the same type, exported prebuilt packages can be imported. Checked every Schema.md operation in a browser. |
| T-273473 | 2026-11-30 | Removed the Workflow, Testing and Versions tabs; row menu never empty (Duplicate and Export disabled while inactive); Document Classifier can be activated again. |
| IDP-1001 | 2026-12-01 | R6: tree grid with nested table columns and group fields, Multiple Items column, Add column / Add field, move up/down, Add Field dialog with Allow multiple items and Columns/Fields list, nested validation and translation, tests (gates: see PR) |
| IDP-1003 | 2026-12-01 | R6 rule F7: nesting limited to 3 levels and a repeating group inside a group cannot hold tables, repeating groups or multiple-items fields (ABBYY), matching server FR-7D.1 (gates: see PR) |
| IDP-1007 | 2026-12-01 | R7: nested validation rows and mapping fields by path, Column Total rule, translator fixed to the engine's rule shapes (list, date, length, number, confidence, column total), review issues matched by path and row |
| T-keywords | 2026-12-02 | Description replaced by Keywords: a list per field/column (chips, input and Add button; Enter also adds; blanks and repeats ignored). Saved as one server hint per keyword; an old single hint such as "Qty, Quantity" is read as two keywords. Server mapping uses the keywords unchanged. tsc clean, 195 schema-management tests pass. |
| T-breaking | 2026-12-02 | Saving the schema with a removed, renamed or retyped field now shows a confirmation list (server 409 BreakingChange); "Save anyway" resends with X-Confirm-Breaking-Changes. New database destinations default to creating missing columns. tsc clean, editor and destination tests pass. |
| IDP-RULES | 2026-12-03 | FR-7D.7: severity selector on field rules and expression rules; rule-level confidence column removed (field threshold only); date Past/Future sent to the server. tsc clean; translator tests updated and a severity test added; full vitest 1226/1227 (the one failure, `inputResizeGuard.test.tsx`, also fails on the base commit); `npm run build` PASS; lint NOT RUN (no ESLint config in the repo for ESLint 10) |
| IDP-RULES | 2026-12-03 | Fix: new rules failed to save (422 "message is required", "Rule id is invalid") because the editor wrote `reviewerMessage` and lowercase severity, and did not check the ID format. Rules are now saved in the server shape, older rules are converted, and ID and message are checked before saving | Editor tests updated, 2 added (invalid ID and missing message blocked; old rule converted) |
