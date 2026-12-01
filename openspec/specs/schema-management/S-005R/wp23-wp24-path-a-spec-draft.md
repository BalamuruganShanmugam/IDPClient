# WP-S005R-23 and WP-S005R-24 Path A Spec Draft

This draft defines the minimum spec changes needed to treat WP-S005R-23 and WP-S005R-24 as UI shells with mock-backed contract wiring, while keeping real archive generation and version-management behavior blocked.

## WP-S005R-23 Package Export Experience

### Proposed status

- **Design-ready shell only**
- Server export execution remains blocked until package export APIs exist.

### Required spec changes

1. Update `client-specification.md` section 11 so export is described as a shell that:
   - exposes export actions in catalog, workspace, and package details
   - sends an export request through a contract-defined service stub
   - displays server-supplied errors and download metadata
   - triggers browser download only from a mock-backed response

2. Keep the following explicit:
   - the client does not build archives
   - the client does not generate ZIP content
   - the client does not inspect package contents
   - the client does not calculate export metadata

3. Add export-facing contract names to the spec as UI-facing, mock-backed shapes only:
   - `PackageExportRequest`
   - `PackageExportResponse`
   - `PackageDownloadModel`
   - `ExportErrorModel`
   - `ExportStatusModel`

4. Update `planning.md` so WP-23 is listed as:
   - shell-ready in the client
   - blocked for real export execution until package export APIs exist

5. Update `alignment-report.md` so the export row says:
   - export UI shell is aligned
   - export execution remains blocked

### Guardrails

Do not add:

- ZIP creation
- archive serialization
- archive assembly
- client-side download generation
- any package runtime or lifecycle logic

---

## WP-S005R-24 Package Version Management

### Proposed status

- **Design-ready shell only** for metadata display
- version-management behavior remains blocked

### Required spec changes

1. Update `client-specification.md` section 9.3 so version support is described as:
   - read-only metadata display only
   - package version, schema version, created, modified, and source rendered in catalog, workspace header, and details
   - version history area shown as a placeholder only

2. Keep this explicit:
   - no rollback
   - no compare
   - no restore
   - no promotion
   - no timeline retrieval
   - no revision tracking

3. Add or preserve only display-oriented contract names if needed:
   - `PackageVersionModel`
   - `PackageMetadataModel`
   - `VersionDisplayModel`

4. Update `planning.md` and `alignment-report.md` so WP-24 is described as:
   - metadata display ready
   - version-management runtime still blocked

### Guardrails

Do not add:

- version history APIs
- audit APIs
- compare or rollback controls
- lifecycle runtime
- any editable version-management behavior

---

## Combined wording to use in the spec

- "The client renders export and version-management shells using mock-backed contract data."
- "The client does not build archives or derive version history."
- "Server response remains the authority for export metadata and displayed package metadata."
- "Real export and version-management runtime remain blocked until server APIs exist."

---

## Suggested outcome

After these edits:

- WP-23 can be implemented as a mock-backed export UI shell
- WP-24 can be implemented as a read-only metadata and placeholder shell
- both remain future API compatible
- neither claims real runtime behavior
