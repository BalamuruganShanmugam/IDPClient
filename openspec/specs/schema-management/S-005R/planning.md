# S-005R Client Planning

Specification: [client-specification.md](client-specification.md)
Work packages: [workpackages/](workpackages/README.md)

## 1. Schema Creation Analysis

`ISchemaPackageFactory` (WP001I) is implemented in server code only. No API exposes it. The client will send a document type and schema name and receive a server-built package. System creation is designed and BLOCKED (Package APIs). Custom creation is BLOCKED (Custom Document Types): the server validates document types against a controlled vocabulary. Preview is Future.

## 2. Schema Package Analysis

A package has five artifact kinds. The tree is built from a server manifest so new kinds need no client change. Editing holds a draft per artifact, saves through the server, and replaces local state with the response. Governance comes from `canEdit` and `allowedActions` returned by the server (Future). Validation (`ISchemaPackageValidator`, WP001J) is server-owned; the client only displays results.

## 3. Classifier Analysis

Keywords with weights, regex rules, example phrases, a threshold, an LLM escalation switch and threshold, and read-only confidence rules (WP001E). The client does not test regexes or preview classification. Slider range and default are server values.

## 4. Mapping Registry Analysis

Six destinations, seven transforms, one grid per destination file. Mappings are configuration only (WP001F); placeholder entries are an explicit UI state. Schema field choices come from the saved `schema.json`. Stale references are reported by the server on save.

## 5. Tests Analysis

Test definitions are data (WP001G): sample file name, expected classification, schema, fields and JSON. Run Test is not rendered because no execution runtime exists.

## 6. Metadata Consumption Analysis

Today `documentMetadata.ts` guesses schema names and defaults to Invoice. WP-01 replaces it with one formatter and placeholders. Repository and Review Queue share this path, so WP-02 and WP-03 are small once WP-01 lands. The server confidence is 0.0 to 1.0; Repository shows a percent. WP-02 fixes the conversion (0.65 shows 65%, null shows Not Available, 0 shows 0%).

## 7. Syncfusion Component Mapping

See specification section 4. Gaps needing a decision: Markdown editor, JSON editor, confidence indicator. A custom component is allowed only after WP review.

## 8. Future Compatibility Analysis

Extension points: manifest-driven tree, one API module, one formatter, reserved Version History slot. These support registry reads, validation and review rules, dynamic forms and dashboards without rework.

## 8A. Capability Matrix And Blocking

Implemented on the server: Schema Package Foundation, Schema, Classifier, Mapping, Test and Documentation definitions, System Template Library, Package Validation, Package Factory. Reserved: Package Registry, Repository, Persistence, CRUD, Import and Export APIs, Marketplace, Approval Workflow, Version Lifecycle, Registry Administration. See spec section 1.5.

Blocked: WP-07 to WP-17, WP-19, WP-20, WP-23 (Package APIs); WP-18 (Custom Document Types); WP-24 (Package Status Lifecycle). WP-21 is implemented against the current Enabled/Disabled contract. WP-22 import shell work is design-ready, but server import execution remains blocked.

## 9. Validation Strategy

- Test first for every package.
- Unit tests: formatter, governance policy, activation reducer, import summary rendering.
- Component tests: catalog grid, dialogs, tree, designers (Testing Library, as used in `review-workspace/test`).
- Contract tests: mocked server responses typed to the section 14 contracts. Metadata contracts are Confirmed; package contracts are Requested and tested against a mock only.
- Architecture tests: a search-based check that no new client code contains classification, schema matching, validation, routing or ZIP building.
- Regression: existing suites for Repository, Review, Viewer, History and Admin run on every package.
- Accessibility: keyboard and axe checks on new surfaces.
- Gates: build, type check and tests per `.agent/harness.yaml`. Any gate that cannot run is recorded NOT RUN.

## 10. Risk Assessment

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|-----------|--------|-----------|
| R1 | Server has no package API, registry or persistence; no package status beyond Enabled and Disabled; custom document types are rejected by the server validator | High | High | Block WP-07 to WP-24 where APIs are missing; keep the lifecycle surface limited to the current server contract |
| R2 | Removing client defaults before the server persists metadata would expose file-format types (`PDFDocument`) | High | High | Release WP-01 to WP-06 with the server S005R release; release note for placeholders |
| R3 | Repository grid treats confidence as percent; server sends 0.0 to 1.0 | High | Medium | Fix in WP-02 with a test |
| R4 | No Syncfusion Markdown or JSON editor chosen | Medium | Low | Decide in WP-10 and WP-14; record custom components |
| R5 | Large `schema.json` slows the editor | Low | Medium | Lazy load, server paging of fields if needed |
| R6 | Edit conflicts between administrators | Medium | Medium | Version in save request; conflict banner |
| R7 | Admin shell is a single file with local tab state | Medium | Low | Add routes beside it; do not refactor it |
| R8 | Review Queue columns are fixed by S-004R | Medium | Medium | Confirm in WP-03 before adding columns |
| R9 | Scope: 24 packages | Medium | Medium | Order in section 11; ship metadata first |

## 11. Delivery Order

1. WP-01, then WP-02 to WP-06 in parallel, released with the server release that persists metadata.
2. Everything else waits for server specifications (spec section 23.3). Design and mock work only.

## 12. Release Readiness Assessment

| Item | State |
|------|-------|
| Client specification | Aligned to the implemented server foundation (revision 3) |
| Metadata work packages WP-01 to WP-06 | Ready |
| Package administration WP-07 to WP-17, WP-19, WP-20, WP-22, WP-23 | Blocked (Package APIs) |
| Custom schema creation WP-18 | Blocked (Custom Document Types) |
| Package status WP-21 | Completed |
| Package import WP-22 | Design-ready shell only |
| Package status WP-24 | Blocked (Package Status Lifecycle) |
| Syncfusion packages installed | Not verified |
| Product decision on placeholders replacing defaults | Needed |
| Code | Not started, by design |
