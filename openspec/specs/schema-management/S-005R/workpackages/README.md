# S-005R Work Packages

| ID | Title | Depends on | Status |
|----|-------|-----------|--------|
| [WP-S005R-01](WP-S005R-01-Metadata-Consumption-Foundation.md) | Metadata Consumption Foundation | none | Ready |
| [WP-S005R-02](WP-S005R-02-Repository-Metadata-Integration.md) | Repository Metadata Integration | WP-01 | Ready |
| [WP-S005R-03](WP-S005R-03-Review-Queue-Metadata-Integration.md) | Review Queue Metadata Integration | WP-01 | Ready |
| [WP-S005R-04](WP-S005R-04-Review-Workspace-Metadata-Integration.md) | Review Workspace Metadata Integration | WP-01 | Ready |
| [WP-S005R-05](WP-S005R-05-Viewer-Metadata-Panel.md) | Viewer Metadata Panel | WP-01 | Ready |
| [WP-S005R-06](WP-S005R-06-History-Metadata-Integration.md) | History Metadata Integration | WP-01 | Ready |
| [WP-S005R-07](WP-S005R-07-Schema-Administration-Shell.md) | Schema Administration Shell | WP-01 | Blocked (Package APIs) |
| [WP-S005R-08](WP-S005R-08-Schema-Catalog-Experience.md) | Schema Catalog Experience | WP-07 | Blocked (Package APIs) |
| [WP-S005R-09](WP-S005R-09-Schema-Package-Workspace.md) | Schema Package Workspace | WP-07, WP-08 | Blocked (Package APIs) |
| [WP-S005R-10](WP-S005R-10-schema.json-Designer.md) | schema.json Designer | WP-09 | Blocked (Package APIs) |
| [WP-S005R-11](WP-S005R-11-classifier.json-Designer.md) | classifier.json Designer | WP-09 | Blocked (Package APIs) |
| [WP-S005R-12](WP-S005R-12-Mapping-Registry-Experience.md) | Mapping Registry Experience | WP-09, WP-10 | Blocked (Package APIs) |
| [WP-S005R-13](WP-S005R-13-Test-Asset-Experience.md) | Test Asset Experience | WP-09 | Blocked (Package APIs) |
| [WP-S005R-14](WP-S005R-14-README-Experience.md) | README Experience | WP-09 | Blocked (Package APIs) |
| [WP-S005R-15](WP-S005R-15-Schema-Creation-Experience.md) | Schema Creation Experience | WP-08 | Blocked (Package APIs) |
| [WP-S005R-16](WP-S005R-16-Governance-Package-Restrictions.md) | Governance & Package Restrictions | WP-08, WP-09 | Blocked (Package APIs) |
| [WP-S005R-17](WP-S005R-17-Future-Compatibility-Foundation.md) | Future Compatibility Foundation | WP-07 | Blocked (Package APIs) |
| [WP-S005R-18](WP-S005R-18-Custom-Schema-Creation-Experience.md) | Custom Schema Creation Experience | WP-15 | Blocked (Custom Document Types) |
| [WP-S005R-19](WP-S005R-19-Tenant-Defined-Package-Management.md) | Tenant Defined Package Management | WP-10, WP-11, WP-12, WP-13, WP-14 | Blocked (Package APIs) |
| [WP-S005R-20](WP-S005R-20-Package-Governance-Experience.md) | Package Governance Experience | WP-16 | Blocked (Package APIs) |
| [WP-S005R-21](WP-S005R-21-Package-Lifecycle-Management.md) | Package Lifecycle Management | WP-08, WP-16 | Completed |
| [WP-S005R-22](WP-S005R-22-Package-Import-Experience.md) | Package Import Experience | WP-08 | Blocked (Package APIs) |
| [WP-S005R-23](WP-S005R-23-Package-Export-Experience.md) | Package Export Experience | WP-08 | Blocked (Package APIs) |
| [WP-S005R-24](WP-S005R-24-Package-Version-Management.md) | Package Version Management | WP-08, WP-09 | Blocked (Package Status Lifecycle) |

WP-S005R-01 to WP-S005R-06 are Ready: they use Confirmed server contracts and ship with the server release that persists metadata. WP-S005R-07 to WP-S005R-24 are blocked; unblock conditions are in spec section 23.3.

## Dependency Matrix

| Blocker | Work packages |
|---------|---------------|
| Package APIs (registry, persistence, CRUD, import, export) | 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 22, 23 |
| Custom Document Types | 18 |
| Package Status Lifecycle | 21, 24 |

## Server Dependencies

Parent: `../client-specification.md`. Planning: `../planning.md`. Documentation only; no code is changed by this index.

The server index is `openspec/S005R-document-classification-lifecycle-foundation/workpackages/README.md` (WP001A to WP010). This table links each client package to the server package it needs. "Implemented" means the server work package is built and validated. A client package is Ready only when its server packages are shipped in the same release.

| Client WP | Needs server WP | Server state | Client state |
|-----------|-----------------|--------------|--------------|
| WP-01 Metadata Consumption Foundation | WP002, WP004 | Contracts confirmed in the server spec | Ready |
| WP-02 Repository | WP007 | Contracts confirmed | Ready |
| WP-03 Review Queue | WP008 | Contracts confirmed | Ready |
| WP-04 Review Workspace | WP008 | Contracts confirmed | Ready |
| WP-05 Viewer | WP009 | Contracts confirmed | Ready |
| WP-06 History | WP006 | Contracts confirmed | Ready |
| WP-07 to WP-17, WP-19, WP-20, WP-22, WP-23 | None exists. Package registry, persistence and CRUD, import and export APIs are reserved (server FR-7N) | Not specified | Blocked (Package APIs) |
| WP-18 Custom Schema Creation | Vocabulary expansion or dynamic document type registration | Not specified. The validator accepts only the eight platform types | Blocked (Custom Document Types) |
| WP-21 Lifecycle and Version | Enabled and Disabled package state only | Implemented against current contract | Completed |
| WP-24 Lifecycle and Version | Package status beyond `Enabled` | Not specified | Blocked (Package Status Lifecycle) |

## Dependency Graph

```text
Server (WP001C to WP001K, WP001J, WP001I implemented)
  in-process package foundation: no registry, no persistence, no API
        |
        v
  [NOT YET SPECIFIED] Package API spec ----> WP-07 Shell
                                               +-> WP-08 Catalog -> WP-15, WP-22, WP-23, WP-24
                                               +-> WP-09 Workspace -> WP-10, WP-11, WP-13, WP-14
                                                                      WP-12 (also needs WP-10)
                                                    WP-16 -> WP-20, WP-21
                                                    WP-19 (needs WP-10 to WP-14)
                                                    WP-17 (needs WP-07)
  [NOT YET SPECIFIED] Vocabulary expansion --> WP-18 (needs WP-15)
  [NOT YET SPECIFIED] Package status --------> WP-21, WP-24

Server WP002, WP004, WP006, WP007, WP008, WP009 (metadata)
        |
        v
  WP-01 -> WP-02, WP-03, WP-04, WP-05, WP-06  (independent of each other)
```

## Recommended Order

1. WP-01, then WP-02 to WP-06 in parallel, released with the server metadata release.
2. Wait for the three server specifications above.
3. WP-07, WP-08, WP-09, then WP-10 to WP-14 in parallel.
4. WP-15, WP-16, WP-20, WP-21, WP-22, WP-23, WP-24, WP-17, WP-19.
5. WP-18 only after vocabulary expansion exists.

## Open Decisions

Client-side decisions are in spec section 23. Server decisions that affect the client: D3 (Assigned vocabulary, WP-03 and WP-04), D5 (Ready end state, WP-05) and D9 (placeholder ERP targets, WP-12 and WP-13).
