# WP-S005R-06 Duplicate Dialog

# Name

Duplicate Existing Schema Dialog

# Objective

Admin > Schemas: selecting **Duplicate** opens a **Duplicate Existing Schema** dialog that creates a separate Inactive schema from an existing one.

# Specification Coverage

Sections 19–21 of the S-005R specification (Duplicate action, dialog, result), as corrected by the Schema Management UI requirements (Schema.md).

# Existing Components Impacted

- DuplicatePackageDialog.tsx
- SchemaCatalogGrid.tsx (action menu)
- SchemaCatalogLandingPage.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)
- Schema edit/designer route

# Existing Services Impacted

- schemaCatalogApi.ts
- schemaDuplicationApi.ts

# Existing Syncfusion React Components Impacted

- DialogComponent
- TextBoxComponent (single-line and multiline)
- DropDownListComponent
- ButtonComponent

# Fields

| Field | Control | Required | Behavior |
|---|---|---:|---|
| Source Schema | Dropdown | Yes | Select an existing schema to use as a template. |
| New Schema Name | Text box | Yes | Defaults to source name + ` - Copy` (e.g. `Invoice Processing - Copy`). Unique, max 100 characters. |
| Description | Multiline text box | No | Enter or update the copied schema's description. |

# Source Information Card

After a source schema is selected, show a card with its name, category, business area, version, field count and rule count. Example: **Invoice Processing**, **Invoice**, **Finance**, **1.0**, **25** fields, **5** rules.

# Validation Rules

- Source Schema: required.
- New Schema Name: required, unique, max 100 characters.
- Validate source selection and new name before creating the duplicate; show errors next to the relevant field.

# Actions

- **Cancel** closes the dialog without creating a duplicate.
- **Create Duplicate** creates a separate schema with **Inactive** status based on the selected source and opens it in the schema designer.

# Error Handling Requirements

- Inline field errors; server-side errors shown in a dedicated area.
- Handle an unavailable source schema with a user-friendly message.

# API Dependencies

- GET /api/schema-packages (source schema list and summary)
- POST /api/schema-packages/{id}/duplicate

# Acceptance Criteria

- Dialog titled **Duplicate Existing Schema** with Source Schema, New Schema Name and Description.
- New Schema Name defaults to `<source> - Copy`; unique, ≤100 chars.
- Info card shows name, category, business area, version, field count and rule count after selection.
- Cancel creates nothing.
- Create Duplicate creates an **Inactive** schema and opens it in the schema designer.
- Original schema remains unchanged.
- No implementation filenames / artifact checkboxes are exposed.

# Out Of Scope

- Per-artifact copy selection (removed — implementation artifacts are not user-facing)
- Bulk duplication and template-based duplication

# Implementation Log

| Date | Change |
|---|---|
| Schema.md correction | Renamed to Duplicate Existing Schema; added Source Schema dropdown, ` - Copy` default name, source info card, Inactive status, Create Duplicate action; removed artifact checkboxes. |
