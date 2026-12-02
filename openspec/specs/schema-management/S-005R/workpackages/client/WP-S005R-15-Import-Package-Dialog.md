# WP-S005R-15 Import Package Dialog

# Name

Import Package Dialog Layout

# Objective

Admin > Schemas: selecting **Import Package** opens an **Import Package** dialog whose content is aligned and visually grouped. Labels, values, controls and footer buttons must not appear cramped or scattered (as in the reported screenshot).

# Specification Coverage

Schema Management UI requirements (Schema.md) — Import a Package.

# Existing Components Impacted

- Import Package dialog component
- SchemaCatalogLandingPage.tsx

# Existing Routes Impacted

- /admin/schemas (Schema Catalog Page)

# Existing Syncfusion React Components Impacted

- DialogComponent
- UploaderComponent / file chooser
- TextBoxComponent
- ButtonComponent

# Layout Requirements

- Consistently sized modal with a clear title and short explanatory text.
- One evenly spaced progress indicator: **1. Choose package**, **2. Validate package**, **3. Create schema**; current step clearly distinguished.
- **Package File** label and file chooser on the same row. Selected filename shown below or beside the control; concise empty state before selection.
- **Validation Summary** in a distinct section, preferably a two-column label/value layout with consistent row spacing: Package Source, Package Version, Schema Version, Field Count, Rule Count, Warnings, Errors, Name Conflicts. Show `—` until package data is available.
- When applicable, metadata fields **Source Package\***, **Package Name\***, **Description\*** with consistently aligned labels/inputs and clearly marked required fields.
- Guidance and validation feedback below the relevant section, with readable contrast and spacing.
- **Cancel** and **Import** aligned together in the bottom-right footer with consistent sizing, spacing and margins.

# Behavior Requirements

- **Import** disabled until a valid package is selected and required validation succeeds.
- **Cancel** closes the dialog without importing.
- The package may contain JSON artifacts internally, but implementation filenames must not be exposed as ordinary user-facing configuration.

# Acceptance Criteria

- Stepper shows the three steps evenly spaced with the current step highlighted.
- Package File label and chooser share one row; empty state / selected filename shown.
- Validation Summary renders all eight rows in a two-column layout with `—` placeholders before data.
- Required metadata fields are marked with `*` and aligned.
- Footer buttons are bottom-right aligned; Import disabled until valid; Cancel imports nothing.
- No implementation filenames displayed.

# Out Of Scope

- Changes to server-side package validation logic

# Implementation Log

| Date | Change |
|---|---|
| Schema.md correction | New work package for Import Package dialog layout and behavior corrections. |
