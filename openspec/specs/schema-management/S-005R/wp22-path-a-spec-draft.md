# WP-S005R-22 Path A Spec Draft

This draft defines the smallest spec changes needed to unblock a mock-backed, no-runtime package import shell without claiming real server import capabilities.

## Goal

Keep WP-S005R-22 inside the enterprise IDP roadmap while making it explicit that the client only provides import UX, state handling, and contract wiring. The server remains the authority for validation and import results.

## Required specification changes

### 1. Update `client-specification.md` section 10

Replace the current blocked import description with a two-part model:

- **Import shell is allowed**
  - Dialog, file picker, selected-file summary, validation summary, warning and error display, confirmation, and workspace launch wiring.
  - The client stores only the selected file reference and server response state.
  - The client does not parse ZIP contents, inspect package contents, or validate archive structure.

- **Import execution remains server-owned**
  - Upload request, validation result, warnings, errors, and import completion state come from the server contract.
  - The client never creates archive metadata, never generates ZIP content, and never derives validation results locally.

### 2. Add an import contract subsection in `client-specification.md`

Add a contract list for the import shell only:

- `PackageImportRequest`
- `PackageImportResponse`
- `PackageImportSummary`
- `PackageImportWarning`
- `PackageImportError`
- `PackageImportValidationResult`
- `PackageImportConfirmation`

Each contract should be described as UI-facing and mock-backed until the server API exists.

### 3. Update the work package entry for WP-S005R-22

Change the work package status from fully blocked to one of the following:

- `Design-ready, mock-backed UI shell only`
- or `Partially unblocked for client shell only`

Keep the server API requirements explicit so the package does not imply a real import backend.

### 4. Update `planning.md`

Split WP-S005R-22 into two statements:

- import UX shell is allowed now
- server import APIs are still blocked

The planning file should show that the client can implement the shell, contract stubs, and accessibility now, while the actual import service remains future work.

### 5. Update `alignment-report.md`

Add a row that says:

- import UX shell is aligned for the current contract boundary
- import execution remains blocked until the server export/import APIs exist

### 6. Update `workpackages/WP-S005R-22-Package-Import-Experience.md`

Revise the scope to state:

- import dialog and file selection shell are in scope
- validation summary and server error rendering are in scope as contract-driven mock UI
- real package import execution is out of scope until server APIs exist

Keep the acceptance criteria limited to UI shell behavior and server-driven state display.

## Exact wording to use in the spec

Use language like this:

- "The client renders the import experience shell and sends the selected file to a contract-defined service stub."
- "The client does not inspect archive contents or compute validation outcomes."
- "The import summary, warnings, and errors are server-authoritative and are displayed only."
- "Workspace launch occurs only after a mock-backed server response provides the target package identity."

## Guardrails to preserve

Do not add:

- ZIP extraction
- ZIP parsing
- manifest parsing
- package validation logic
- archive building
- local permission logic
- any lifecycle behavior

## Suggested outcome

After these edits, WP-S005R-22 can be treated as:

- a mock-backed import shell with contract wiring
- still future API compatible
- not a real import backend implementation

That is the minimum spec change set required for Path A.
