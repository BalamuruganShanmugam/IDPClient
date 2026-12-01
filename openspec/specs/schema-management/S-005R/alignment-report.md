# S-005R Client Architecture Alignment Report

Basis: the client specification (revision 2), the approved S005R server specification (R1/R2) and a read of the current `src/` tree. The full difference list is in spec section 22.

| Area | Alignment | Notes |
|------|-----------|-------|
| Server metadata | Aligned | `documentType`, `classificationConfidence` (0.0 to 1.0), `schemaName`, `schemaVersion`, seven statuses and history events use server names. Null only for Uploaded and Processing. |
| Package Factory | Aligned | `ISchemaPackageFactory` is the only generator. Client never builds packages. No API yet. |
| Package API | Gap | Reserved shape only (FR-7N). No controllers, persistence or registry. WP-07 to WP-24 are blocked on a server API spec, except the WP-22 import shell which is UI-only and mock-backed. |
| Schema package | Aligned, blocked | Server-owned validation and templates. Editing UI blocked on Package APIs. |
| Classifier | Aligned | Keyword weights, threshold, LLM threshold, read-only confidence rules. No runtime controls. |
| Mapping | Aligned | Configuration only, placeholder state explicit. |
| Tests | Gap | Server defines the contract only. Run Test and file upload are deferred. |
| Package lifecycle | Aligned for current contract | Server and client support `Enabled` and `Disabled` only. Draft, Active and Archived remain reserved. |
| Custom document types | Conflict | Server validator limits types to the eight-value vocabulary. See decision C1. |
| Syncfusion React | Aligned | Markdown editor, JSON editor and confidence indicator still need a decision. |
| Future compatibility | Aligned | Manifest tree, single API module, single formatter, reserved version history slot. |

## Resolved Alignment Item

Server Package Foundation Implemented. Status: RESOLVED.

Implemented components: `ISchemaPackageSource`, `SystemSchemaPackageLibrary`, `ISchemaPackageValidator`, `SchemaPackageValidator`, `ISchemaPackageFactory`, `SchemaPackageFactory`.

Outcome:
- Package ownership remains server-side.
- The client consumes package contracts but does not generate them.
- Validation remains server-owned.
- Package templates remain server-owned.

Resolving this item does not unblock administration screens. The foundation is in-process code with no registry, persistence or API.

## Capability Matrix

See spec section 1.5. Implemented: package, schema, classifier, mapping, test and documentation definitions, template library, validator, factory. Reserved: registry, repository, persistence, CRUD, import and export APIs, marketplace, approval workflow, version lifecycle, registry administration.

## Release Readiness

WP-01 to WP-06 Ready. WP-07 to WP-17, 19, 20, 23 Blocked (Package APIs). WP-18 Blocked (Custom Document Types). WP-21 Completed against the current Enabled/Disabled contract. WP-22 Design-ready shell only. WP-24 Blocked (Package Status Lifecycle).

## Risks

R1 (package API missing) and R2 (client defaults removed before server persists metadata) are the highest. See `planning.md` section 10.

## Open Decisions

1. Server: specify Package APIs, or confirm none this phase.
2. Server: custom document type support (vocabulary expansion or dynamic registration).
3. Server: package status beyond Enabled.
4. Product: approve placeholders replacing today's `Invoice` defaults.
5. Product: custom Markdown and JSON editor surfaces if Syncfusion has no fit.
