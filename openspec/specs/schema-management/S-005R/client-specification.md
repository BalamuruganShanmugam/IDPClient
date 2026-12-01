# S-005R Enterprise Schema Administration And Metadata Experience — Client Specification

**Specification ID:** S-005R (Client)
**Aligned to:** S005R Enterprise Document Classification, Schema Package & Lifecycle Foundation (server, APPROVED FOR PLANNING, refinement R1/R2)
**Status:** Draft for review, revision 3 (aligned to the implemented server package foundation WP001C to WP001K, WP001J, WP001I; see sections 1.5 and 23)
**Scope:** Specification only. No code is written by this document.

---

# 1. Purpose And Ownership

The client lets administrators manage schema packages and shows classification and schema metadata everywhere a document appears. The server decides everything else.

## 1.1 Source Of Truth

The server specification is S005R (approved for planning). It is the authority. If this document and the server specification disagree, the server specification wins. Section 22 lists every point where the first client draft disagreed with it and how this revision resolves each one.

The server specification has two parts that matter to the client in different ways:

| Server part | What it delivers | Client consequence |
|-------------|------------------|--------------------|
| Persisted metadata and lifecycle (FR-1 to FR-12) | `documentType`, `classificationConfidence`, `schemaName`, `schemaVersion` on existing DTOs; `Ready` and `Archived` statuses; `SchemaAssigned` history event | Contracts exist. Metadata work packages (WP-01 to WP-06) can be built against them. |
| Schema Package Foundation (FR-7B to FR-7O) | Domain contracts, a pure factory, a pure validator and a static system library. **No package API, no package persistence, no registry** (server sections 11 and FR-7N) | Section 14.3 package endpoints do not exist yet. They are reserved and unspecified. Schema administration work packages (WP-07 to WP-24) are blocked on a future server API specification. |

Contract status labels used below:

| Label | Meaning |
|-------|---------|
| **Implemented** | Built and validated on the server (WP001C to WP001K, WP001J, WP001I) |
| **Confirmed** | Stated in the server specification and used by existing endpoints |
| **Reserved** | Named by the server, no implementation |
| **Future** | Needs a server specification that does not exist yet |
| **Blocked** | Client functionality that cannot ship until a reserved or future capability exists |

The earlier label **Requested** means the same as **Future** and is kept where it already appears.

## 1.2 Ownership Model

| Area | Server owns | Client owns |
|------|-------------|-------------|
| Classification, confidence, result | Yes | Display only |
| Schema resolution and metadata | Yes | Display only |
| Package generation, templates, validation | Yes | None |
| Package versioning and persistence | Yes | Display only |
| Mapping and test execution | Yes | Start a run, show the result |
| Lifecycle state and history events | Yes | Display only |
| Workflow routing and review decisions | Yes | None |
| Administration screens, editing UI, import/export UI | None | Yes |
| Navigation, search, filter, layout | None | Yes |

## 1.3 The Client Must Never

- Classify a document or match it to a schema.
- Resolve which schema applies.
- Run validation, mapping or tests.
- Route a workflow or compute lifecycle state.
- Build package files (`schema.json`, `classifier.json`, `mappings/`, `tests/`, `README.md`) or a ZIP.
- Infer a missing metadata value.

The client sends edits and requests. The server validates, versions and stores them.

## 1.4 Out Of Scope

Classification, schema resolution, validation, workflow routing, review decision, analytics, schema registry, extraction, mapping and test execution runtimes. Dashboards are future work; this specification only keeps the data ready for them.

## 1.5 Package Management Capability Matrix

This section is the single place that states what the server provides today. Every other section defers to it.

### Implemented Server Capabilities

The server implements the following as domain and application contracts. They are in-process code. None of them is reachable from the client over HTTP today.

| Capability | Server work package | Implemented service |
|------------|--------------------|---------------------|
| Schema Package Foundation | WP001C | `SchemaPackage`, `PackageMetadata` |
| Schema Definitions | WP001D | `SchemaDefinition` |
| Classifier Definitions | WP001E | `ClassifierDefinition` |
| Mapping Definitions | WP001F | `MappingDefinition` |
| Test Definitions | WP001G | `TestDefinition` |
| Documentation Definitions | WP001H | `SchemaDocumentation` |
| System Template Library | WP001K | `ISchemaPackageSource`, `SystemSchemaPackageLibrary` |
| Package Validation | WP001J | `ISchemaPackageValidator`, `SchemaPackageValidator` |
| Package Factory | WP001I | `ISchemaPackageFactory`, `SchemaPackageFactory` |

Document metadata (`documentType`, `classificationConfidence`, `schemaName`, `schemaVersion`) and the seven document statuses are separate from this table. They are **Confirmed** on existing DTOs (section 14.1).

### Reserved Server Capabilities

The server does not implement these. The client must not assume any of them exists.

| Capability | State |
|------------|-------|
| Package Registry | Reserved |
| Package Repository | Reserved |
| Package Persistence | Reserved |
| Package CRUD APIs | Reserved (route shape `/api/schema-packages/{packageId}` only) |
| Package Import APIs | Reserved |
| Package Export APIs | Reserved |
| Package Marketplace | Reserved |
| Package Approval Workflow | Reserved |
| Package Version Lifecycle | Reserved |
| Registry Administration | Reserved |

### Client Behavior Requirement

- The client SHALL NOT assume reserved capabilities exist.
- The client SHALL disable or block functionality which depends on reserved capabilities.
- The client SHALL expose capability state to the user when required.

"Expose capability state" means the Schemas area shows a clear notice such as "Schema package management is not yet available on this server" instead of an empty or broken screen. The notice comes from a single capability check in the API module, so enabling a capability later changes one place.

### Capability To Client Feature Map

| Client feature | Needs | State |
|----------------|-------|-------|
| Metadata display (WP-01 to WP-06) | Confirmed document DTO fields | Ready |
| Catalog, workspace, designers, creation, duplicate, import, export, enable/disable | Package Registry, Package Persistence, Package CRUD APIs, Import and Export APIs | Blocked (Package APIs) |
| Custom schema creation | Server vocabulary expansion or dynamic document type registration | Blocked (Custom Document Types) |
| Draft, Archived, Active status chips, version management | Package status lifecycle | Blocked (Package Status Lifecycle) |
| Run Test | Test execution runtime | Not available, not rendered |

---

# 2. Client Architecture Impact Assessment

Performed before this specification was written. Evidence comes from the current `src/` tree.

## 2.1 Findings

| # | Area | Finding | Location | Impact |
|---|------|---------|----------|--------|
| A1 | Client-side schema logic | `resolveSchemaName` maps a document type to a schema name (`SCHEMA_BY_TYPE`, `includes('invoice')`, and `` `${type} Processing` ``). | `src/modules/document-repository/documentMetadata.ts` | Breaks "never infer". Must be replaced by server values. |
| A2 | Hardcoded metadata | `DEFAULT_DOCUMENT_TYPE = 'Invoice'` and `DEFAULT_SCHEMA_NAME = 'Invoice Processing'` are shown when the server sends nothing. | same file | Shows a wrong value as fact. Must become `—`. |
| A3 | Client-side classification logic | `clean()` rejects file-format values (`pdf`, `docx`, MIME types) from `documentType`. | same file | Client judges server data. Remove once the server contract is confirmed. |
| A4 | Shared use | `reviewMappers.ts` calls both resolvers for queue rows. The Repository grid reads `documentType` and `schemaName` from rows built the same way. | `review-workspace/mappers/reviewMappers.ts`, `document-inbox/pages/DocumentInboxPageV2.tsx` | One replacement point covers Repository and Review Queue. |
| A5 | Hardcoded type list | Document type filter options are a fixed array: Invoice, Receipt, Contract, Purchase Order, Statement, Bill, Document. | `document-inbox/pages/DocumentInboxPage.tsx` | Out of step with the server type list and with custom types. Options must come from the server. |
| A6 | Duplicated classification panel | `ClassificationSummaryPanel` shows type, model and confidence in the Review Workspace. | `review-workspace/components/` | Keep. Feed it from the new metadata contract. |
| A7 | Percent confusion | Repository shows `Math.round(row.confidence)%` (already 0–100). Review mappers convert 0–1 to percent. | `DocumentInboxPageV2.tsx`, `reviewMappers.ts` | Two scales. The metadata model must declare one scale. Server confirms 0.0 to 1.0 (section 14.1). |
| A8 | Admin shell | The Schemas tab is a placeholder. Admin tabs are local state in one file, not routes. | `modules/admin/pages/AdminPage.tsx` | Schemas needs its own routes and module. Existing tabs must keep working. |
| A9 | Routes | `RouteConstants.ts` has `/admin` and a few children but no schema route. | `app/routing/RouteConstants.ts` | Add `/admin/schemas` routes. Do not change existing ones. |
| A10 | History | `historyUtils.ts` groups events by text patterns (`/classif/`). | `features/history/utils/historyUtils.ts` | Text matching is fragile. Use server event types for the four new events. |
| A11 | Client-side lifecycle logic | `status/lifecycleMonitor.ts`, `statusRegistry.ts` and `models/LifecycleState.ts` exist. | `review-workspace/status`, `src/models` | Not changed here. Must not be extended with package lifecycle. |
| A12 | Client-side validation | Review validation lives in the review module. | `review-workspace` | Out of scope. Package validation is server-only. |
| A13 | Syncfusion availability | Repository and classification pages already use Syncfusion Grid. | `DocumentInboxPageV2.tsx`, `modules/classification/components/syncfusion.tsx` | Package set is already installed. A dependency check is still a task in WP-01. |

## 2.2 Future Scaling Constraints

- Schema catalog size is unknown. The grid must page on the server.
- Large `schema.json` files need lazy loading and a bounded editor.
- Custom document types make every fixed type list wrong. Filters must be data driven.
- Version history, comparison and rollback are future. Version fields must be shown now and never hidden behind assumptions.

## 2.3 Future Schema Registry Dependencies

Field definitions, validation rules, review rules and dynamic forms will read from the registry later. This phase keeps all schema reads behind one API module so those features add endpoints, not rewrites.

## 2.4 Decisions From The Assessment

1. Delete client schema inference (A1–A3) when WP-01 lands. Replace with a formatter that shows server values or the placeholders in section 12.
2. Source filter options from the server (A5).
3. Add Schemas as a feature module. Leave the other Admin tabs unchanged (A8).

---

# 3. UX Principles

- Syncfusion Fluent 2 theme, using the existing app theme.
- Desktop first, responsive down to tablet. Below tablet width the package workspace shows the tree and editor as two steps, not side by side.
- WCAG 2.1 AA: keyboard operation for tree, grid, dialogs and sliders; visible focus; status never conveyed by colour alone; labelled inputs; announcements for toasts.
- Dense layouts, one primary action per surface.
- Reuse the existing app shell, navigation, theme, search and tenant context. No new shell.

---

# 4. Syncfusion Component Map

| Capability | Component |
|------------|-----------|
| Schema catalog, field table, regex table, mapping table | `GridComponent` |
| Toolbars | `ToolbarComponent` |
| Search | `TextBoxComponent` |
| Package workspace tabs | `TabComponent` |
| New schema, import, confirm dialogs | `DialogComponent` |
| Schema type, field type, destination, transform | `DropDownListComponent` |
| Buttons | `ButtonComponent` |
| Enable/disable, required, LLM escalation | `SwitchComponent` |
| Classifier threshold | `SliderComponent` |
| Package tree | `TreeViewComponent` |
| Tree and editor layout | `SplitterComponent` |
| Keywords, metadata tags | `ChipListComponent` |
| Optional navigation sidebar | `SidebarComponent` |
| Hints for icons and truncated values | `TooltipComponent` |
| Loading placeholders | `SkeletonComponent` |
| Notifications | `ToastComponent` |
| Form validation (required inputs, length) | `FormValidator` |

Custom components are allowed only where no Syncfusion component exists: the Markdown editor surface, the raw JSON editor surface and the confidence indicator. Each custom component is recorded in the work package that adds it. Confirm the Markdown and JSON editor choice in WP-10 and WP-14 (see `planning.md`, risk R4).

`FormValidator` checks only input shape such as "name is required". It never checks package content.

---

# 5. Information Architecture

```text
Admin
├── Users
├── AI & LLM
├── Roles
├── Subscription & Usage
├── Security Log
├── IP Restrictions
├── Data Retention
└── Schemas            <- this specification
```

Only Schemas is specified here. Other tabs are unchanged.

Routes (new, under the existing `/admin`):

| Route | Screen |
|-------|--------|
| `/admin/schemas` | Schema Catalog |
| `/admin/schemas/:packageId` | Package Workspace |

### Blocking Dependency

Package administration functionality requires:

- Package Registry
- Package Persistence
- Package CRUD APIs

These capabilities do not currently exist on the server.

Status: BLOCKED

Until they exist, the routes below are not registered and the Admin Schemas tab keeps its current "under development" notice. This applies to Schema Package Administration, Package Management and Schema Administration throughout this document.

The route set is added to `RouteConstants.ts` without changing current entries. The page requires the existing admin authorization; additional permission names come from the server specification (Requested, section 14.3).

---

# 6. Schema Catalog

Status: BLOCKED (Package APIs). Needs Package Registry, Package Persistence and package list APIs.

## 6.1 Layout

A `ToolbarComponent` above a `GridComponent`.

Toolbar actions: **New Schema**, **Import Package**, search box, filters for Source and Enabled.

## 6.2 Columns

| Column | Content |
|--------|---------|
| Document Type | Business document type |
| Schema Name | Schema name |
| Source | System, Imported or Tenant Defined (chip) |
| Package Status | Not shown. The server exposes only `Enabled`; the Enabled column carries the state (section 9.1) |
| Package Version | Server value |
| Schema Version | Server value |
| Fields | Field count |
| Rules | Rule count (**Requested**: the server defines no rule count. Hide the column until the server returns one) |
| Enabled | `SwitchComponent` |
| Actions | Edit (or View), Duplicate, Export |

## 6.3 Behaviour

- Paging, sorting, search and filters are sent to the server. The grid holds one page.
- The Enabled switch calls the activation endpoint (section 9). The switch reflects the server response, not the click.
- System rows show **View** instead of **Edit**.
- Empty state: "No schemas match these filters." with a **Clear filters** action. First-use empty state offers **New Schema**.
- Loading uses `SkeletonComponent` rows. Errors show an inline message with Retry.

---

# 7. Schema Creation

Status: BLOCKED (Package APIs). The factory exists in server code only, with no API to call it.

## Package Generation Ownership

The server owns package generation. The client SHALL NOT construct package structures. The client SHALL request package structures from the server package factory. `ISchemaPackageFactory` is the authoritative package-generation mechanism.

The client SHALL NOT create Schema Packages, Classifier Definitions, Mapping Definitions, Test Definitions or Documentation Definitions directly.

## Custom Document Type Restriction

The current server implementation validates document types against a controlled vocabulary (Invoice, Purchase Order, Bank Statement, Receipt, Tax Document, ID Card, Passport, Unknown).

Custom document type creation is not currently supported.

Examples such as Shipping Manifest, Customs Form, Vendor Onboarding Packet and client-specific document types cannot be classified or validated until server vocabulary expansion is implemented.

Status: BLOCKED. The Custom schema type is not offered, and WP-18 is blocked until the server specifies vocabulary expansion or dynamic document type registration.

The sections below describe the intended design once the Package APIs exist.

## 7.1 New Schema Dialog

`DialogComponent` with `FormValidator`.

Server constraint: the factory is `Create(documentType, schemaName)`. It takes no description. The server also validates that a package's document type belongs to the platform vocabulary (Invoice, Purchase Order, Bank Statement, Receipt, Tax Document, ID Card, Passport, Unknown). See section 22, items C1 and C2, before building this dialog.

| Field | Control | Rules |
|-------|---------|-------|
| Schema Type | `DropDownListComponent`: System (Custom is blocked, see above) | Required |
| Document Type (System) | `DropDownListComponent` | Options come from the server (Invoice, Purchase Order, Bank Statement, Receipt, Tax Document, ID Card, Passport, Unknown). Required |
| Document Type Name (Custom) | `TextBoxComponent` | **Blocked on decision C1.** Required. Max 128 characters (server `DocumentType` column) |
| Schema Name | `TextBoxComponent` | Required |
| Description | multiline `TextBoxComponent` | Optional. **Requested**: the factory has no description input. Until the server adds one, the client sends it only if the create contract accepts it, and otherwise hides the field |

Changing Schema Type swaps the Document Type control and clears its value.

## 7.2 Package Preview

Before creating, the dialog offers **Preview** (**Requested**: the server specification has no preview endpoint; the factory is pure, so a preview endpoint is cheap to add). The client requests a preview from the server and shows read-only: default fields, default classifier configuration, default mapping templates, default test assets and README structure. Preview data is never saved. If the preview call fails, creation stays possible.

## 7.3 Template Awareness

The dialog and workspace header show Template Type, Template Source, Package Source, Package Version and Schema Version. Examples: "Invoice Template", "Tenant Defined Template". All values come from the server.

## 7.4 Create Flow

```text
Create (dialog)
  -> POST create request (metadata only)
  -> Server Package Factory generates package from template
  -> Server returns package
  -> Client opens Package Workspace at /admin/schemas/:packageId
```

On validation failure the server returns field errors. The dialog shows them next to the fields. The new package is shown with its Enabled state only; the server defines no Draft state.

## 7.5 Package Sources

| Source | Created by |
|--------|-----------|
| System | Server, from platform templates |
| Imported | ZIP import |
| Tenant Defined | Custom create (blocked), or Duplicate (Future) |

---

# 8. Package Workspace

Status: BLOCKED (Package APIs). Needs package get and save APIs.

## 8.1 Layout

`SplitterComponent` with the package tree on the left and the editor surface on the right. A header above both shows schema name, document type, source chip, Enabled state, package version, schema version, created date, modified date, and the Enabled switch.

## 8.2 Package Tree

`TreeViewComponent`:

```text
schema.json
classifier.json
mappings/
  sap.json
  dynamics.json
  oracle.json
  netsuite.json
  salesforce.json
  (custom destinations)
tests/
  (test assets)
README.md
```

The tree is built from the server package manifest, so new artifact kinds appear without client changes. Selecting a node opens its editor in a `TabComponent` tab. Unknown artifact kinds open in the read-only JSON view.

## 8.3 Edit Model

Edits are held in the browser as a draft of the open artifact. **Save** sends the draft to the server. The server validates, versions and stores it, then returns the saved artifact and new versions. The client replaces its copy with the response. Validation errors and warnings from the server are listed in a panel under the editor and linked to the field or line they describe.

Unsaved changes: leaving the artifact, switching package or closing the tab asks for confirmation.

Concurrent edits: the Save request carries the version the editor loaded. A version conflict response shows "This package changed since you opened it" with **Reload**. Exact mechanism follows the server contract (Requested, section 14.3).

## 8.4 Read-Only Conditions

The workspace shows a system governance banner when the package source is System (banner: "System Package · Platform Template · Changes may require elevated permissions when Package APIs become available."). System packages remain editable in the client authoring experience; the server enforces final governance. Archived packages are read-only.

System, Tenant Defined and Imported packages are editable. An Archived banner is reserved for when the server adds Archived. The client uses the server's `canEdit` flag (Requested) and does not compute it from source and status. The rules above are what the server is expected to return.

## 8.5 Authoring Modes

| Mode | Role |
|------|------|
| Visual | Default. Forms and grids for every artifact. No JSON knowledge needed |
| JSON | Advanced. Raw `schema.json`, `classifier.json`, mapping files. A toggle on each artifact tab |
| Import/Export | ZIP in and out (sections 10 and 11) |

Switching from JSON to Visual first saves or discards JSON edits. The server parses JSON; the client only checks that the editor text is parseable before enabling Save, and shows the server error otherwise.

---

# 9. Package Lifecycle And Activation

Status: BLOCKED (Package APIs for activation; Package Status Lifecycle for any state beyond Enabled).

## 9.1 Package Status Compatibility

Current server contracts expose only:

- Enabled
- Disabled

No Draft state exists.

No Archived state exists.

No Approval state exists.

The client SHALL display a Boolean Enabled state only.

Additional lifecycle states (Draft, Archived, Approval) remain reserved. The client does not map `enabled` to any other status, hides the Package Status column and filter, and renders no Draft or Archived chips. Which actions are available comes from the server (`allowedActions`, Future); the client never computes a transition.

Status: WP-21 is implemented against the current Enabled/Disabled contract. WP-24 remains BLOCKED (Package Status Lifecycle).

## 9.2 Activation Flow

```text
Switch toggled
  -> Enable/Disable request
  -> Server validation
  -> Server persists state
  -> Client refreshes the row and header from the response
```

If the server refuses, the switch returns to its previous position and a toast shows the server reason.

## 9.3 Version Display

Package Version, Schema Version, Created Date, Modified Date and Package Source appear in the catalog, the workspace header and the package details. This phase is view only. The layout leaves room for a future Version History tab, comparison, rollback and promotion without moving existing controls.

---

# 10. Import

Status: Import shell allowed; server import execution remains BLOCKED (Package APIs).

1. Administrator chooses **Import Package** and selects a `.zip` file.
2. The client checks only that a file was chosen. It does not read the file, check its size limits or inspect its contents; the server enforces type, size and structure limits.
3. The client submits the selected file through a contract-defined import service stub. The server response drives the validation summary, warnings and errors.
4. The dialog shows: selected file, package source, package version, schema version, errors, warnings, field count, mapping count.
5. If there are errors, **Import** is disabled. Warnings alone allow import.
6. **Import** confirms. The server response provides the imported package identity and the client opens it in the workspace.

The client never opens, reads or validates ZIP contents.
The client never generates archive metadata or local validation results.

## 10.1 Validation Ownership

The server owns package validation. Validation results originate from `ISchemaPackageValidator`.

The client SHALL display validation results, errors and warnings.

The client SHALL NOT implement duplicate validation engines, import validation logic, security validation rules or regex validation independently. This also applies to the schema editor: the client does not check whether a pattern is a valid expression.

## 10.2 Import Contracts

The import shell uses these contracts as UI-facing, mock-backed shapes until server APIs exist:

- `PackageImportRequest`
- `PackageImportResponse`
- `PackageImportSummary`
- `PackageImportWarning`
- `PackageImportError`
- `PackageImportValidationResult`
- `PackageImportConfirmation`

These contracts describe the import shell, validation summary and workspace launch flow. They do not imply a live package import API exists.

---

# 11. Export

Status: BLOCKED (Package APIs).

Available for System, Imported and Tenant Defined packages, from the catalog Actions column and the workspace header.

```text
Export
  -> Server generates ZIP
  -> Client downloads the file
```

The client streams the server response to a download. It never assembles package contents. A failure shows a toast with the server message.

---

# 12. Duplicate

Status: BLOCKED (Package APIs).

**Duplicate** is **Future**: the server specification has no duplicate operation. (Export followed by Import cannot replace it, because import never produces a `TenantDefined` copy of a System package under a new name without edits.) Once available, Duplicate is offered on every package, including System. The dialog asks for a new Schema Name. The server creates a Tenant Defined copy and returns it. The client opens it in the workspace. This is the recommended path to customize a System package.

---

# 13. Artifact Experiences

## 13.1 schema.json

Status: BLOCKED (Package APIs). Server `SchemaDefinition` is implemented (WP001D).

Visual editor, a `GridComponent` with inline editing. Columns follow the server `SchemaDefinition` (FR-7D):

| Column | Control |
|--------|---------|
| Field Name | `TextBoxComponent`. Unique, case-insensitive (server rule) |
| Type | `DropDownListComponent`: string, number, decimal, integer, date, boolean, currency, table |
| Required | `SwitchComponent` |
| Hints | `ChipListComponent` (the server field is a list, `Hints[]`) |
| Pattern | `TextBoxComponent` (regex, optional) |
| Allowed Values | `ChipListComponent` |
| Order | Drag to reorder. Writes `DisplayOrder`, which must be unique |

The first draft listed Section and Group columns. The server `SchemaDefinition` has no section or group, so they are removed. They return when the server adds them (future dynamic forms).

Actions: add, edit, delete, reorder. The client does not test whether a pattern is a valid expression; the server reports it. JSON view shows the server `schema.json`.

## 13.2 classifier.json

Status: BLOCKED (Package APIs). Server `ClassifierDefinition` is implemented (WP001E).

The editor exposes:

| Section | Control |
|---------|---------|
| Keywords with weights | `ChipListComponent` with add/remove, plus an optional numeric weight per keyword |
| Regex patterns | `GridComponent` with `TextBoxComponent` cells |
| Example phrases | Editable list |
| Threshold | `SliderComponent`, 0.0 to 1.0, with a numeric readout |
| LLM escalation | `SwitchComponent` plus the LLM escalation threshold. Provider is an opaque string shown read-only. Default off |
| Confidence rules | Read-only list |

The client SHALL NOT expose a classifier runtime, AI runtime controls or scoring engine controls, because these capabilities do not exist.

Threshold help text: the package threshold is the minimum confidence for this document type to win, and the server applies a global floor (default 0.5) below which the result is Unknown. The client shows this text and does not compute the effective threshold.

Generic keywords such as `tax`, `total` or `account` are weak signals on the server. The client does not rank or warn about keywords. The client does not test a regex against text and does not preview classification results.

## 13.3 mappings

Status: BLOCKED (Package APIs). Server `MappingDefinition` is implemented (WP001F).

Mappings are configuration contracts only. They do not imply ERP connectivity, ERP synchronization, runtime transformation, data export or ERP execution. The UI carries no wording that suggests data is sent to an ERP.

Supported destinations (server FR-7F): SAP, Dynamics365, NetSuite, Oracle, Salesforce, Custom. File names under `mappings/` come from the artifact manifest, not from client constants.

Mapping editor, a `GridComponent`:

| Column | Control |
|--------|---------|
| Destination System | `DropDownListComponent` |
| Schema Field | `DropDownListComponent` listing fields from the saved `schema.json` |
| Target Field | `TextBoxComponent` |
| Transform | `DropDownListComponent`: none, dateISO, currency, lookup, uppercase, trim, custom |

**Placeholder Mappings** are an explicit UI state. Entries the server flags as `placeholder: true` (ERP target names not yet supplied by ERP owners) show the same "Placeholder" chip and tooltip in the grid, the JSON view and any summary, so users can tell sample targets from real ones. `lookup` and `custom` are names only; the client offers no script or lookup editor.

If a schema field is removed, mappings that point to it show a warning from the server on the next save. The client does not rewrite mappings.

## 13.4 tests

Status: BLOCKED (Package APIs). Server `TestDefinition` is implemented (WP001G).

The client SHALL expose only these fields of a test definition:

| Field | Control |
|-------|---------|
| Sample File Name | `TextBoxComponent` |
| Expected Classification | `TextBoxComponent` |
| Expected Schema | `TextBoxComponent` |
| Expected Fields | `ChipListComponent` |
| Expected Json | JSON editor surface (custom component, see section 4) |

Actions: Add, Edit, Delete, View.

The client SHALL NOT expose Run Test, Execute Test, Automated Validation, assertion editors, a test runtime or a validation runtime, until server support exists. No Run action is rendered.

**Sample File rules:** `SampleFile` is a file name reference only. No file content is stored in package contracts. There is no file upload. Default tests are placeholders and the client labels them "Placeholder".

## 13.5 README

Status: BLOCKED (Package APIs). Server `SchemaDocumentation` is implemented (WP001H).

The README editor SHALL expose only:

- Business Description
- Schema Description
- Field Notes
- Version Notes
- ERP Notes
- Migration Notes
- Known Issues

The client SHALL NOT introduce custom documentation sections, additional runtime documentation, execution notes, workflow notes or approval notes without server contract support. The earlier list (Supported Fields, Known Limitations and similar headings) is removed. If the server's generated README text contains other headings, they appear inside the Markdown body and are not given their own form fields.

The server treats README as inert text. The viewer renders sanitized HTML with raw HTML and scripts removed, and the client never evaluates README content.

---

# 14. Server Contracts The Client Consumes

Labels: **Confirmed** (server specification), **Reserved**, **Requested**.

## 14.1 Document Metadata (Confirmed, server FR-5, FR-7, FR-12)

Returned on existing Repository list, detail and summary DTOs, Review Queue and Workspace DTOs, and the Viewer DTO. No new endpoints. Properties are camelCase and additive.

| Field | Type | Notes |
|-------|------|-------|
| `documentType` | string or null | Platform vocabulary: Invoice, Purchase Order, Bank Statement, Receipt, Tax Document, ID Card, Passport, Unknown. Already on the Review DTO |
| `classificationConfidence` | number 0.0 to 1.0, or null | Confidence of the winning type |
| `schemaName` | string or null | On the Repository DTO `schema` remains as an alias of `schemaName`. New client code reads `schemaName` |
| `schemaVersion` | string or null | Format `major.minor`, default `1.0` |
| `status` | string | `DocumentStatus` name: Uploaded, Processing, Ready, ReviewRequired, Completed, Failed, Archived |

Null means "not yet assigned" and occurs only for Uploaded and Processing documents. Documents in Ready, ReviewRequired and Completed always carry all four values (server FR-8). `Unknown` with confidence 0 is a real classification result, not a missing value (section 15.4).

Not exposed by the server DTOs in this phase: `classificationSource`, `classificationTimestamp`, `schemaSource`, `packageVersion`. Source appears only in history metadata. The client does not show them on document screens. If the product wants them on the Viewer, that is **Requested**.

Repository status filter values (server section 6): Processing (covers Processing and Uploaded), Ready, ReviewRequired, Completed, Failed, Archived. Review status stays separate (`NeedsReview`, `InReview`, `Approved`, `Rejected`) and is never shown as document status. `CurrentStage` is telemetry; the client must not filter, count or chart by stage.

Document type options for filters: the server has no list endpoint. The vocabulary is a platform contract (server section 3.1), so the filter uses the eight values. This is **Requested** for a list endpoint only if the vocabulary widens (decision C1).

## 14.2 History Events (Confirmed, server FR-10)

| Server event type | Display label | Metadata keys |
|-------------------|---------------|---------------|
| `ClassificationCompleted` | Document Classified | `documentType`, `classificationConfidence`, `classificationSource` (Engine, ManualOverride, Backfill) |
| `ClassificationFailed` | Classification Failed | reason |
| `SchemaAssigned` (new) | Schema Assigned | `schemaName`, `schemaVersion`, `documentType` |
| `ClassificationOverridden` | Classification Overridden | old and new type, old and new schema |
| `ProcessingStarted`, `ProcessingCompleted`, `ProcessingFailed`, `ReviewRequired` | existing labels | none required |
| `DocumentStatusChanged` (only if the server adds it) | Lifecycle Changed | `from`, `to` |

The first draft used `DocumentClassified` and `LifecycleChanged`, which are not server names. The client maps by server event type and shows unknown types with their raw name. Backfilled events carry `source = backfill`; the client labels them "Backfill".

## 14.3 Package Endpoints (Reserved, not specified, not implemented)

Server FR-7N reserves `/api/schema-packages/{packageId}` with sub-resources `schema`, `classifier`, `mappings`, `tests`, `documentation`, and `export` and `import` actions. It adds no controllers. Requests must use the `ApiResponse` envelope, require the Schema Administrator or Platform Administrator role, and be tenant scoped. No package endpoint exists. The client does not call any of them. The following operations are **Future**. When the server specifies them, the client adds them behind one API module with a capability check: list (paged, sorted, searched, filtered), get, create, preview, save artifact, duplicate, set enabled, import validate and confirm, export, run test, list artifact and field types.

Package record fields:

| Field | Label |
|-------|-------|
| `packageId`, `documentType`, `schemaName`, `schemaVersion`, `packageVersion`, `createdDate`, `updatedDate` (alias `modifiedDate`), `enabled` | Implemented as domain contracts (server `SchemaPackage` and `PackageMetadata`); no API returns them |
| `source`: System, Imported, TenantDefined | Confirmed |
| `fieldCount` | Derivable from the schema artifact; list response should include it (Requested) |
| `status` (Draft, Archived, Approval), `ruleCount`, `templateType`, `templateSource`, `canEdit`, `allowedActions`, artifact manifest | Requested |

Server rules the client reflects: system packages are tenant independent and immutable at runtime; imported packages are never System and cannot overwrite a System package; `SchemaVersion` versions the field contract, `PackageVersion` versions the whole package (server D8).

## 14.4 Cross-Cutting

Existing endpoints and future package endpoints use the `ApiResponse` envelope (server section 6). Review endpoints defined by S-004R return RFC 9457 ProblemDetails. The API module keeps one error normalizer that handles both and returns a single client error shape (status, message, field errors, correlation id).

The normalizer must correctly handle:

| Error kind | Source |
|------------|--------|
| Validation errors | `ApiResponse` error list or ProblemDetails `errors[]` |
| Import validation errors | Server validator result (`ISchemaPackageValidator`), once an import API exists |
| Metadata errors | Repository, Viewer and History reads |
| Review endpoint errors | ProblemDetails (S-004R: 403, 409, 422, 423) |

The client maps these by server contract and does not reword server validation messages. Paging shape for package lists is **Future**.

---

# 15. Metadata Consumption

## 15.1 Screens

| Screen | Shows |
|--------|-------|
| Repository grid | Document Type, Schema Name, Schema Version, Confidence, Status |
| Review Queue | Document Type, Schema Name, Schema Version, Status. Layout leaves room for Validation Summary and Confidence Warnings |
| Review Workspace header | Document Type, Schema, Version, Confidence, Status |
| Document Viewer | Document Name, Document Type, Classification Confidence, Schema, Version, Lifecycle Status in the header or a metadata sidebar |
| History | Event types in section 14.2 |

Existing columns, filters, sorting, paging, actions, routes and review workflows stay as they are. New columns follow the current column set of each grid, and the Review Queue column set fixed by S-004R is changed only if the server specification for S-004R allows it.

## 15.2 One Formatter

A single metadata formatter replaces `documentMetadata.ts`. All screens use it. It receives server values and returns display text. It contains no lookup table and no defaults other than the placeholders below.

## 15.3 Visualization

`ChipListComponent` for type, schema and version tags. `TooltipComponent` for truncated names and full confidence values. Status indicators have a text label. Confidence indicators show a percent and a band. The band thresholds reuse the existing review confidence bands (95–100, 80–94, 0–79 percent). The server sends 0.0 to 1.0; the formatter multiplies by 100 once. The Repository grid today treats confidence as a percent, so WP-02 must correct that.

## 15.4 Missing Values

| Value | Shown |
|-------|-------|
| `documentType` null | `—` |
| `schemaName` null | `—` |
| `schemaVersion` null | `—` |
| `classificationConfidence` null | `Not Available` |
| `documentType` = `Unknown` | `Unknown` (a real result) |
| `classificationConfidence` = 0 | `0%` (a real result, not `Not Available`) |

Null check is strict: `0` and `Unknown` are never treated as missing.

### Confidence Display

`classificationConfidence` is a number from 0.0 to 1.0. Display is the value times 100, rounded to a whole percent.

| Server value | Shown |
|--------------|-------|
| 0.0 | `0%` |
| 0.65 | `65%` |
| 1.0 | `100%` |
| null | `Not Available` |

The Repository grid must not apply a second multiplication or divide a value that is already a fraction (WP-02).

The client never infers a value. This replaces today's `Invoice` and `Invoice Processing` defaults.

## 15.5 Lifecycle Display

The seven lifecycle states (Uploaded, Processing, Ready, ReviewRequired, Completed, Failed, Archived) are displayed from the server value. Archived documents are read-only on the server; the client hides review, edit, override and reprocess actions for them but relies on the server to reject. Unknown values display as received, with a neutral style.

## 15.6 Performance

No additional metadata requests per row. No classification, schema resolution, validation or routing on the client. Catalog data is fetched per page.

## 15.7 Dashboard Readiness

The metadata model keeps these fields available for future dashboards: package usage, schema adoption, classification success rate, validation failure trends, document type distribution, review volume. This phase builds no dashboard and no extra aggregation.

---

# 16. Governance

| Package | View | Duplicate | Export | Edit | Disable | Delete content |
|---------|------|-----------|--------|------|---------|----------------|
| System | Yes | Yes | Yes | No | Server decides | No |
| Imported | Yes | Yes | Yes | Yes | Yes | Yes |
| Tenant Defined | Yes | Yes | Yes | Yes | Yes | Yes |

System package names today: Invoice Processing, Purchase Orders, Bank Statements, Receipt Processing, Tax Processing, Identity Documents, Passport Processing, Document Classifier. The UI shows whatever names the server returns.

The server specification says only Schema Administrators and Platform Administrators may modify packages, and that system packages are immutable at runtime. The table below states the client's expected behaviour.

The table shows expected server behaviour once Package APIs exist; none of these actions can run today. Archived packages are reserved and have no row until the server adds that state. The client shows or hides actions from `canEdit` and `allowedActions`. The server rejects any forbidden request, and the client shows the rejection.

---

# 17. Error Handling

| Case | Behaviour |
|------|-----------|
| List load fails | Inline error, Retry |
| Validation error on save | Server errors listed under the editor and on the field |
| Version conflict | Banner with Reload |
| Forbidden or not found | Message with link back to the catalog |
| Import with errors | Dialog lists server errors, Import disabled |
| Capability not available | Notice that package management is not yet available (section 1.5) |
| Network failure on export or run | Toast, no partial state |

---

# 18. Security

- Admin routes and actions require the server-provided permissions.
- Uploads are limited to `.zip`; the server re-checks type and size.
- README HTML is sanitized before display. Package text is rendered as text, never as HTML, outside the README viewer.
- No tokens, keys or connection strings appear in package editors or logs. Fields that look like secrets in mappings are server-governed.
- All state-changing calls carry the tenant context and use the existing authenticated API client.

---

# 19. Backward Compatibility

Repository, Review Queue, Review Workspace, Viewer, History, navigation, filters, sorting, pagination, actions and review workflows keep their behaviour. The only visible change on existing screens is the replacement of inferred metadata with server metadata and the placeholders in section 15.4. This change is called out in release notes.

---

# 20. Future Compatibility

The design leaves room for: Schema Registry reads, field definitions, validation rules, review rules, dynamic forms, workflow visualization, version history, comparison, rollback and promotion. The manifest-driven tree, the single API module and the single formatter are the extension points.

---

# 21. Acceptance Criteria

Each item is checked in the work package named in brackets.

**Metadata**
- Repository, Review Queue, Review Workspace, Viewer and History show server metadata only. [WP-01 to WP-06]
- Client schema inference and default values are removed. [WP-01]

**Lifecycle and versions**
- The Enabled state renders as a Boolean switch; Draft, Active and Archived are not rendered (section 9.1). The lifecycle surface is contract-driven and limited to Enabled/Disabled. [WP-21]
- Package version, schema version, created and modified dates and source show in catalog, header and details. [WP-24]

**Import and export**
- ZIP import shows the server validation summary and blocks on errors. [WP-22]
- ZIP export downloads the server file. [WP-23]

**Governance**
- System packages use editable client UX; authorization remains server-controlled. [WP-16, WP-20]
- Tenant Defined packages are editable and disableable. [WP-19]

**Creation**
- System creation, preview and template awareness are designed and BLOCKED (Package APIs). Custom creation is BLOCKED (Custom Document Types). [WP-15, WP-18]
- The client builds no package files. [WP-15]

**Catalog and workspace**
- Catalog columns, import, export, duplicate and enable/disable work as in section 6. [WP-07, WP-08]
- Workspace tree and editors for schema, classifier, mappings, tests and README. [WP-09 to WP-14]

**Architecture**
- No client classification, schema matching, validation, routing or lifecycle calculation. [all]

**Stability**
- Existing tests pass. Existing behaviour is unchanged. [WP-17 and every WP]


---

# 22. Server Alignment Review

Performed against the approved S005R server specification. Each row is a difference between the first client draft and the server, and the resolution in this revision.

| # | First client draft | Server specification | Resolution |
|---|--------------------|----------------------|------------|
| A1 | Package endpoints assumed to exist | Package API is out of scope; only reserved shape in FR-7N | WP-07 to WP-24 are blocked on a future server API spec. Build against a mock module only after the contract is agreed (section 14.3) |
| A2 | Server spec "assumed" at a repo path | Provided and approved | Section 1.1 rewritten; contract labels added |
| A3 | History events `DocumentClassified`, `LifecycleChanged` | `ClassificationCompleted`, `SchemaAssigned`, `ClassificationOverridden`, `ClassificationFailed`, optional `DocumentStatusChanged` | Section 14.2 uses server names |
| A4 | Confidence 0–1 assumed | 0.0–1.0 confirmed | Confirmed; Repository percent handling flagged |
| A5 | Null confidence shown as `Not Available` | Unknown with 0 is a real value; null only in Uploaded and Processing | Section 15.4 distinguishes 0 and `Unknown` from null |
| A6 | Repository status filter list implicit | Processing (with Uploaded), Ready, ReviewRequired, Completed, Failed, Archived | Section 14.1 |
| A7 | `schema.json` grid had Section and Group | Fields have Name, DataType, Required, Hints[], Pattern, AllowedValues[], DisplayOrder only | Section 13.1 corrected; Hint became Hints |
| A8 | Classifier had keywords, regex, phrases, threshold, LLM switch | Also keyword weight, ConfidenceRules, LLM threshold and provider | Section 13.2 extended |
| A9 | Test sample file uploaded | `SampleFile` is a reference name; no binaries | Section 13.4 |
| A10 | Run Test available | Test execution is a future spec | Section 13.4: Run not rendered until available |
| A11 | Mapping destinations listed | Same six; placeholder flag | Section 13.3 adds placeholder chip |
| A12 | README sections from the user brief | Server list differs (FR-7H) | Section 13.5 uses the server structure |
| A13 | Errors read as ProblemDetails | `ApiResponse` envelope | Section 14.4 |
| A14 | Import returns warnings | Validator returns errors only | Section 10: warnings shown only if the server sends them |
| A15 | Seven lifecycle states | Same seven | Confirmed |
| A16 | Sources System, Imported, Tenant Defined | System, Imported, TenantDefined | Confirmed (display labels spaced) |
| A17 | Description field on create | Factory takes documentType and schemaName only | Section 7.1: field conditional |

## Decisions Needed

| ID | Decision | Why it matters | Proposed default |
|----|----------|----------------|------------------|
| C1 | **Custom document types.** The user brief wants tenant-defined types such as Shipping Manifest. The server validator requires the document type to be in the platform vocabulary, and classification maps unknown values to Unknown. | Custom schemas can be stored and edited only if the server widens the vocabulary and the engine can classify them. Otherwise a custom package never matches any document. | Block WP-18 until the server changes FR-7L and section 3.1. System schema creation proceeds. |
| C2 | **Package API specification.** Who writes the server spec for the reserved `/api/schema-packages` endpoints, including preview, duplicate, create with description, list and paging? | Gates WP-07 to WP-24. | Raise a server follow-up spec. This repository supplies the client contract list in section 14.3 as input. |
| C3 | **Package status.** The brief requires Draft, Active, Disabled, Archived. The server currently supports `Enabled` and `Disabled` only. | Lifecycle display, Archived read-only and activation rules depend on it. | Keep the client lifecycle surface limited to the server contract. Render only Enabled and Disabled now, and reserve Draft, Active and Archived for a future server contract. |
| C4 | **Run Test and test assets.** Server defers execution and assets. | Run action and sample file upload cannot ship. | Defer WP-13 run and upload; ship list and edit of definitions only. |
| C5 | **Document type filter source.** Fixed eight values or a server list. | Matters only if C1 widens the vocabulary. | Fixed eight values now. |

## Work Package Impact (revision 2, superseded by section 23.1)

| Package | Change |
|---------|--------|
| WP-01 to WP-06 | Unblocked on contract. Ship in step with the server release that persists metadata. Removing client defaults before the server ships would expose file-format types such as `PDFDocument`, so release order matters. |
| WP-02 | Also fix percent versus 0–1 handling and the status filter list. |
| WP-06 | Use the server event names in section 14.2. |
| WP-07 to WP-12, WP-14 to WP-17, WP-19 to WP-20, WP-22 to WP-24 | Blocked on C2. Design and mock only. |
| WP-10 | Remove Section and Group columns; Hints is a list. |
| WP-11 | Add keyword weight, LLM threshold, read-only confidence rules. |
| WP-13 | Run Test and upload deferred (C4). |
| WP-18 | Blocked on C1. |
| WP-21 | Implemented against the current Enabled/Disabled contract. Draft, Active and Archived stay reserved. |
| WP-24 | Blocked on C3. |

**Capability alignment**
- Section 1.5 states implemented, reserved and blocked capabilities, and the UI shows capability state where a feature is unavailable. [WP-07, WP-17]
- No client code assumes a registry, package persistence or package CRUD. [all]


---

# 23. Server Foundation Alignment (WP001C to WP001K, WP001J, WP001I)

Resolved alignment item: **Server Package Foundation Implemented. Status: RESOLVED.** The foundation exists in server code. It does not change the blocked status of package administration, because no API, registry or persistence exists.

## 23.1 Work Package Status Matrix

| WP | Status |
|----|--------|
| WP-01 to WP-06 | Ready |
| WP-07 to WP-17 | Blocked (Package APIs) |
| WP-18 | Blocked (Custom Document Types) |
| WP-19, WP-20 | Blocked (Package APIs) |
| WP-21 | Implemented against the current Enabled/Disabled contract |
| WP-22, WP-23 | Blocked (Package APIs) |
| WP-24 | Blocked (Package Status Lifecycle) |

## 23.2 History Timeline Events

The timeline uses only `ClassificationCompleted`, `ClassificationFailed`, `SchemaAssigned`, `ClassificationOverridden` and, if the server adds it, `DocumentStatusChanged`. Other lifecycle events keep their existing labels. `DocumentClassified` and `LifecycleChanged` are not displayed unless later server support exists.

## 23.3 Unblock Conditions

| Blocker | Unblocked by |
|---------|--------------|
| Package APIs | A server specification and implementation for package registry, persistence, CRUD, import and export |
| Custom Document Types | Server vocabulary expansion or dynamic document type registration |
| Package Status Lifecycle | Server extends `PackageMetadata` with additional lifecycle states beyond `Enabled` and `Disabled` |
