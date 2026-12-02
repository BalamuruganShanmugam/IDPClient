# WP-S005R-05 New Schema Dialog

# Name

Create New Schema Dialog

# Objective

Admin > Schemas: selecting **New Schema** opens a **Create New Schema** dialog focused on business information only. No implementation files or technical configuration are exposed.

# Specification Coverage

Sections 8–14 of the S-005R specification (New Schema button, creation dialog, fields, validation, server behavior, navigation after creation), as corrected by the Schema Management UI requirements (Schema.md).

# Existing Components Impacted

- SchemaCreationDialog.tsx
- SchemaCatalogGrid.tsx (button behavior)
- SchemaCatalogLandingPage.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)
- Schema edit/designer route (same page used for editing prebuilt or custom schemas)

# Existing Services Impacted

- schemaCreationApi.ts
- schemaCatalogApi.ts

# Existing Syncfusion React Components Impacted

- DialogComponent
- TextBoxComponent (single-line and multiline)
- DropDownListComponent
- ButtonComponent

# Fields

| Field | Control | Required | Behavior |
|---|---|---:|---|
| Schema Name | Text box | Yes | Unique, max 100 characters. Example: `Invoice Processing`. |
| Description | Multiline text box | No | Briefly describe schema purpose and supported document type. Example: `Extract vendor invoice information for AP processing.` |
| Document Category | Dropdown | Yes | Invoice, Purchase Order, Receipt, Identity Document, Contract, Bank Statement, Shipping Document, Tax Document, Other. |
| Business Area | Dropdown | No | Finance, Procurement, Operations, Compliance, Human Resources, Legal, Sales, Customer Service, Other. |

- Show helper text for Schema Name, Description, Document Category and Business Area explaining their purpose.
- **Do not show a Tags field** in the blank-schema creation form.

# Validation Rules

- Schema Name: required, unique, max 100 characters.
- Document Category: required.
- Business Area: optional.
- Show validation errors next to the relevant field; prevent submission until required values are valid.

# Dialog Message

Show this information message:

> A new schema will be created with Inactive status. After creation, you can configure fields, classification rules, validation rules, workflows, testing, and publishing settings. Set the schema to Active when it is ready for use.

# Actions

- **Cancel** closes the dialog without creating a schema or changing the current page.
- **Create Schema** creates the schema with **Inactive** status and opens it in the same edit/designer page used when editing an existing prebuilt or custom schema. Do **not** return the user to the schema list after successful creation.

# Implementation Artifacts

- The dialog and blank schema page must not expose `schema.json`, `classifier.json`, `mapping.json`, `validation.json` or `manifest.json` (no "files that will be created" list).
- These are internal artifacts, available only through package export or an advanced developer mode. The system may generate them behind the scenes on create/configure.

# Schema Designer (after creation)

Tabs: **General**, **Fields**, **Classification**, **Validation**, **Workflow**, **Testing**, **Versions**, **Settings**.

# Error Handling Requirements

- Inline field errors; server-side errors (e.g. duplicate name) shown in a dedicated area.
- Maintain form state on errors; user-friendly network error messages.

# API Dependencies

- POST /api/schema-packages (blank schema creation, status Inactive)

# Acceptance Criteria

- New Schema opens the **Create New Schema** dialog with exactly the four fields above and helper text; no Tags field.
- Schema Name required, unique, ≤100 chars; Document Category required; Business Area optional.
- Information message is displayed as specified.
- Cancel creates nothing and leaves the current page unchanged.
- Create Schema creates an **Inactive** schema and opens it in the schema designer (not the list).
- No implementation filenames are shown in the dialog or blank schema page.
- Existing catalog functionality remains intact.

# Out Of Scope

- Duplicate flow (see WP-S005R-06) and Import Package flow (see WP-S005R-15)
- Template Library and AI Generate From Sample
- Tags on blank schema creation

# Implementation Log

| Date | Change |
|---|---|
| Schema.md correction | Renamed to Create New Schema; removed Tags, creation-mode tabs and file list; Business Area optional; added helper text, Inactive status message, Cancel behavior, and navigation to designer. |
