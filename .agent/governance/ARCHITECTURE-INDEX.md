# Bold IDP Architecture Index

> Generated from a live repository scan on 2026-11-26T13:23:34.759Z.
> This index is the control-plane inventory for specification routing, ownership, and discoverability.

## Repository scope

Bold IDP is a frontend client repository. The canonical source hierarchy is:

1. docs/brd/
2. docs/hlr/
3. docs/harness/
4. openspec/
5. .agent/governance/
6. .agent/control-plane/

## Current canonical specification families

| Family | Canonical files | Primary owner |
|---|---|---|
| Product vision | openspec/vision/Product-Vision.md, docs/harness/Product-Vision-Harness.md | Governance / Product |
| Platform foundation | openspec/phase0/Phase-0-Platform-Foundation.md, docs/harness/Phase-0-Platform-Foundation-Harness.md | Platform foundation |
| Core IDP | openspec/phase1/Phase-1-Core-IDP.md, docs/harness/Phase-1-Core-IDP-Harness.md | Core IDP delivery |
| Frontend architecture | openspec/architecture/Architecture-Principles.md | Architecture |
| API integration | openspec/architecture/Api-Integration-Map.md, openspec/architecture/Api-Mock-Contract-List.md | Integrations |
| Module catalogs | openspec/catalogs/Phase-0-Module-Catalog.md, openspec/catalogs/Phase-1-Module-Catalog.md | Governance |
| Agent and harness guidance | openspec/agents/Agent-Catalog.md, .agent/instructions.md, .agent/project-context.md, .agent/harness.yaml | Harness / AI governance |
| Work packages | openspec/workpackages/** | Delivery planning |
| Architecture docs | openspec/architecture/** | Feature architecture |

## Live repository inventory snapshot

- docs/architecture/classification-lifecycle.md — Classification Lifecycle [WP-007]
- docs/architecture/client-workflow-navigation.md — Client Workflow Navigation [S-004R]
- docs/architecture/document-classification-model.md — Document Classification Model
- docs/architecture/document-extraction-model.md — Document Extraction Model [WP-009, WP-010]
- docs/architecture/document-lifecycle-model.md — Document Lifecycle Model
- docs/architecture/document-review-experience.md — Document Review Experience
- docs/architecture/document-validation-ui.md — Document Validation UI [WP-010]
- docs/architecture/document-work-inbox.md — Document Work Inbox Design [WP-006]
- docs/architecture/document-workspace-design.md — Document Workspace Design
- docs/architecture/extraction-field-contracts.md — Extraction Field Contracts [WP-009]
- docs/architecture/extraction-review-flow.md — Extraction Review Flow [WP-009, WP-010]
- docs/architecture/field-confidence-strategy.md — Field Confidence Strategy [WP-009, WP-010]
- docs/architecture/pdf-viewer-integration.md — PDF Viewer Integration
- docs/architecture/repository-navigation-model.md — Repository Navigation Model
- docs/architecture/repository-status-mapping.md — Repository Status Mapping
- docs/architecture/review-workspace-design.md — Review Workspace Design
- docs/architecture/review-workspace-layout.md — Review Workspace Layout
- docs/architecture/review-workspace-pattern.md — Review Workspace Pattern
- docs/architecture/reviewer-experience.md — Reviewer Experience [WP-010]
- docs/architecture/S-002R-document-repository.md — S-002R Enterprise Document Repository (Document Investigation Workspace) [S-002R]
- docs/architecture/viewer-navigation-model.md — Viewer Navigation Model
- docs/brd/Business-Requirements.md — Enterprise Intelligent Document Processing (IDP) Platform
- docs/harness/Phase-0-Platform-Foundation-Harness.md — Enterprise Intelligent Document Processing Platform
- docs/harness/Phase-1-Core-IDP-Harness.md — Enterprise Intelligent Document Processing Platform
- docs/harness/Product-Vision-Harness.md — Enterprise Intelligent Document Processing Platform
- docs/hlr/Phase0-Platform-Foundation-HLR.md — Enterprise Intelligent Document Processing Platform
- docs/hlr/Phase1-Core-IDP-HLR.md — Enterprise Intelligent Document Processing Platform
- docs/INDEX.md — Documentation index (open a doc only when the task references it) [S-002R, WP-012, WP-013, S-003A, S-003R, S-004R, S-009, S-009B, S-005R, WP-001, WP-002, WP-101, WP-102, WP-006, WP-007, WP-008, WP-009, WP-010, WP-011]
- docs/integrations/Connector-Input-Output.md — Connector input and output
- docs/integrations/Implementation-Completeness-Contract.md — Bold IDP — Integrations Implementation Completeness Contract [S-01, S-02, S-03, S-04, S-05, S-06, S-07, S-08, S-09, S-10, S-11, S-12, S-13]
- docs/integrations/Integrations-API-Contract.md — Bold IDP — Integrations API Contract (Normative Addendum) [WP-012, WP-013]
- docs/integrations/Integrations-Connector-Config-Schemas.md — Bold IDP — Integrations Connector Configuration Schemas [WP-013]
- docs/integrations/Integrations-Reconciliation-Register.md — Bold IDP — Integrations Reconciliation Register [D-003, WP-012, WP-013, WP-014, D-011, D-025, D-029, D-031]
- docs/integrations/OneDrive-Phase1-Connection-Setup.md — OneDrive Phase 1 Connection Setup
- docs/integrations/Production-Source-Destination-Field-Guide.md — Production source and destination field guide
- docs/integrations/README.md — Bold IDP — Integrations Specification Set [WP-012, WP-013, S-009]
- docs/integrations/REQ-INTEGRATIONS-001-Requirements.md — Bold IDP — Integrations Requirements [WP-012, WP-013]
- docs/integrations/REQ-INTEGRATIONS-001-TF-Task-Format.md — Bold IDP — Integrations Implementation Task Format [WP-014, WP-012, WP-013]
- docs/integrations/server-work-packages/WP-012-integration-framework.md — WP-012 Integration Framework [WP-012, WP-014, WP-013]
- docs/integrations/server-work-packages/WP-013-integration-connectors.md — WP-013 Integration Connectors [WP-013, WP-014, WP-012]
- docs/work-packages/CLIENTPKG-006-document-repository.md — CLIENTPKG-006 Document Repository Redesign
- docs/work-packages/CLIENTPKG-007-foundation-alignment-client-implementation.md — CLIENTPKG-007 Foundation Alignment - Client Implementation
- docs/work-packages/CLIENTPKG-008-classification-viewer.md — CLIENTPKG-008 Classification Viewer [WP-007, WP-006]
- docs/work-packages/CLIENTPKG-009-extraction-viewer.md — CLIENTPKG-009 Extraction Viewer [WP-010, WP-009]
- docs/work-packages/CLIENTPKG-010-review-validation.md — CLIENTPKG-010 Review & Validation [S-004R, D-026, WP-011]
- docs/work-packages/CLIENTPKG-011-document-viewer.md — CLIENTPKG-011 Document Viewer [WP-011]
- docs/work-packages/CLIENTPKG-012-integrations-foundation-and-shell.md — CLIENTPKG-012 Integrations Foundation and Shell [S-004R]
- docs/work-packages/CLIENTPKG-013-integrations-sources.md — CLIENTPKG-013 Integrations Sources Tab
- docs/work-packages/CLIENTPKG-014-integrations-destinations.md — CLIENTPKG-014 Integrations Destinations
- docs/work-packages/CLIENTPKG-015-integrations-api-clients-and-environment-variables.md — CLIENTPKG-015 Integrations API Clients and Environment Variables
- docs/work-packages/CLIENTPKG-016-mobile-upload-page.md — CLIENTPKG-016 Public Mobile Upload Page
- openspec/agents/Agent-Catalog.md — Bold IDP
- openspec/architecture/Api-Integration-Map.md — Bold IDP [WP-101, WP-102]
- openspec/architecture/Api-Mock-Contract-List.md — Bold IDP [WP-102]
- openspec/architecture/Architecture-Principles.md — Bold IDP
- openspec/architecture/asynchronous-processing/Client-Phase-2-UX-Enhancements.md — Client Integration - Phase 2 [S-003A, S-003R, S-004R, S-003B, S-004]
- openspec/architecture/asynchronous-processing/Client-Validation.md — Client Integration - Phase 3 [S-003A, S-003B, S-003C, S-004]
- openspec/architecture/asynchronous-processing/S-003A-Client-Integration-Phase1.md — S-003A Client Integration - Phase 1 (High Priority) [S-003A, S-003B, S-004]
- openspec/architecture/repository/S-003R-Enterprise-Repository-Experience.md — S-003R Enterprise Repository Experience [S-003R]
- openspec/architecture/review-experience/S-004R-Client-Architecture-Lock.md — S-004R Client Architecture Lock [S-004R]
- openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md — S-004R Enterprise Review Experience — Client Specification [S-004R]
- openspec/catalogs/Phase-0-Module-Catalog.md — Bold IDP
- openspec/catalogs/Phase-1-Module-Catalog.md — Bold IDP
- openspec/drs/phase0/Administration-Portal-DRS.md — Bold IDP
- openspec/drs/phase0/Audit-Framework-DRS.md — Bold IDP
- openspec/drs/phase0/Authentication-DRS.md — Bold IDP
- openspec/drs/phase0/Configuration-Center-DRS.md — Bold IDP
- openspec/drs/phase0/Notification-Framework-DRS.md — Bold IDP
- openspec/drs/phase0/Organization-Management-DRS.md — Bold IDP
- openspec/drs/phase0/RBAC-DRS.md — Bold IDP
- openspec/drs/phase0/SSO-DRS.md — Bold IDP
- openspec/drs/phase0/Tenant-Management-DRS.md — Bold IDP
- openspec/drs/phase0/User-Management-DRS.md — Bold IDP
- openspec/IDP_Specification_Client.MD — Bold IDP - Client Specification [S-004R, S-005R]
- openspec/phase0/Phase-0-Platform-Foundation.md — Bold IDP Phase 0 Platform Foundation
- openspec/phase1/AI-POC-Implementation.md — Bold IDP AI POC Implementation
- openspec/phase1/Phase-1-Core-IDP.md — Bold IDP Phase 1 Core IDP
- openspec/poc/ai-prompts/Generate-Auth-Module.md
- openspec/poc/ai-prompts/Generate-Extraction-Module.md
- openspec/poc/ai-prompts/Generate-OCR-Module.md
- openspec/poc/ai-prompts/Generate-Processing-Module.md
- openspec/poc/ai-prompts/Generate-Upload-Module.md
- openspec/poc/Authentication-POC-DRS.md — Authentication POC DRS
- openspec/poc/Dashboard-POC-DRS.md — Dashboard POC DRS
- openspec/poc/Extraction-Viewer-POC-DRS.md — Extraction Viewer POC DRS
- openspec/poc/OCR-Viewer-POC-DRS.md — OCR Viewer POC DRS
- openspec/poc/POC-Architecture.md — Bold IDP POC Architecture
- openspec/poc/POC-Mock-Data-Contract.md — Mock Data Contract
- openspec/poc/POC-Scope.md — POC Scope
- openspec/poc/POC-Vision.md — Bold IDP POC Vision
- openspec/poc/Processing-Status-POC-DRS.md — Processing Status POC DRS
- openspec/poc/Upload-POC-DRS.md — Upload POC DRS
- openspec/prompts/implementation/Implement-Document-Repository.md [WP-006]
- openspec/prompts/implementation/Implement-PKG-006-Document-Repository.md [WP-006]
- openspec/prompts/phase0/Generate-Authentication-Module.md — Generate Authentication Module
- openspec/prompts/phase0/Generate-RBAC-Module.md — Generate RBAC Module
- openspec/prompts/phase0/Generate-SSO-Module.md — Generate SSO Module
- openspec/prompts/poc/Generate-Authentication-POC.md — Generate Authentication POC
- openspec/prompts/poc/Generate-Dashboard-POC.md — Generate Dashboard POC
- openspec/prompts/poc/Generate-Extraction-Viewer-POC.md — Generate Extraction Viewer POC
- openspec/prompts/poc/Generate-OCR-Viewer-POC.md — Generate OCR Viewer POC
- openspec/prompts/poc/Generate-Processing-Status-POC.md — Generate Processing Status POC
- openspec/prompts/poc/Generate-Upload-POC.md — Generate Upload POC
- openspec/prompts/README.md — Bold IDP Prompt Library
- openspec/prompts/scaffold/Generate-Project-Scaffold.md — Generate Bold IDP Client Scaffold
- openspec/prompts/shared/Master-DRS-Generation-Prompt.md — Master DRS Generation Prompt
- openspec/prompts/shared/Master-Module-Generation-Prompt.md — Master Module Generation Prompt
- openspec/README.md — Bold IDP OpenSpec
- openspec/specs/identity/S-010/part-01-services-and-store.md — S-010-IMPL Client (bold-idp) — Part 1 of 5: Services and store [S-010, S-004R]
- openspec/specs/identity/S-010/part-02-access-shell-and-routing.md — S-010-IMPL Client (bold-idp) — Part 2 of 5: Access, shell and routing [S-010]
- openspec/specs/identity/S-010/part-03-authentication-pages.md — S-010-IMPL Client (bold-idp) — Part 3 of 5: Authentication pages [S-010]
- openspec/specs/identity/S-010/part-04-administration.md — S-010-IMPL Client (bold-idp) — Part 4 of 5: Administration [S-010]
- openspec/specs/identity/S-010/part-05-tests.md — S-010-IMPL Client (bold-idp) — Part 5 of 5: Tests [S-010]
- openspec/specs/identity/S-010/README.md — S-010-IMPL Client (bold-idp): implementation spec [S-010, S-009]
- openspec/specs/INDEX.md — Specification Index [S-004R, S-009, S-009B, S-009A, S-009C, S-009D, S-005R]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-01-wiring-and-domain.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 1 of 10: Wiring edits and domain model [S-009C, S-009D]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-02-application-email-core.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 2 of 10: Email intake application layer (contracts, processor, registration) [S-009C]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-03-application-email-services.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 3 of 10: Email intake application layer (sign-in and source service) [S-009C]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-04-application-folder.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 4 of 10: Watched folder application layer [S-009D]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-05-infrastructure-email-stores.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 5 of 10: Email intake infrastructure (registration, stores, simulated mailboxes) [S-009C, S-009D]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-06-infrastructure-email-live.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 6 of 10: Email intake infrastructure (Microsoft Graph, Gmail and OAuth providers)
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-07-folder-infrastructure-and-api.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 7 of 10: Watched folder infrastructure and both API controllers [S-009D, S-009C]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-08-unit-tests-email.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 8 of 10: Email intake unit tests [S-009C]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-09-folder-and-integration-tests.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 9 of 10: Watched folder unit tests and API integration tests [S-009D, S-009C]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/part-10-docs-and-specs.md — Email and folder intake implementation guide, server (bold-idp-server) — Part 10 of 10: Setup guide and behaviour specs [S-009C, S-009D, S-009]
- openspec/specs/integrations/565804-EmailFolderImplementationdocs/Client/S-009-IMPL/README.md — Email and folder intake implementation guide, server (bold-idp-server): implementation spec [S-009, S-009C, S-009D]
- openspec/specs/integrations/565804-EmailSources-spec/spec.md — S-009C Client Email Sources [S-009C, S-009]
- openspec/specs/integrations/565804-FolderWatcher-spec/spec.md — S-009D Client Watched Folders (local folder) [S-009D, S-009C, S-009]
- openspec/specs/integrations/S-009B/spec.md — S-009B Client Export & Delivery Experience [S-009B, S-009A, S-009, S-004R]
- openspec/specs/integrations/spec.md — S-009 Integrations — Specification (leaf) [S-009, WP-012, WP-013, S-009C, S-009D]
- openspec/specs/review-experience/S-004R/spec.md — S-004R Enterprise Review Experience — Client Specification [S-004R]
- openspec/specs/review-experience/S-004R/v1-client-workflow-addendum.md — S-004R Addendum: IDP V1 Client Workflow, Field-Level Review and Export Visibility [S-004R]
- openspec/specs/schema-management/S-005R/alignment-report.md — S-005R Client Architecture Alignment Report [S-005R]
- openspec/specs/schema-management/S-005R/client-specification.md — S-005R Enterprise Schema Administration And Metadata Experience — Client Specification [S-005R, S-004R]
- openspec/specs/schema-management/S-005R/governance-clarification-register.md — S-005R Governance Clarification Register [S-005R]
- openspec/specs/schema-management/S-005R/m1-baseline-failure-register.md — M1-R1 Baseline failure register [S-004R]
- openspec/specs/schema-management/S-005R/m1-r2-governance-register.md — M1-R2 governance register [S-004R, S-005R]
- openspec/specs/schema-management/S-005R/m1-server-contract-evidence.md — M1-R1 Server contract evidence [S-005R]
- openspec/specs/schema-management/S-005R/planning.md — S-005R Client Planning [S-005R, S-004R]
- openspec/specs/schema-management/S-005R/S-005R-Schema-Management-Enhancement.md — S-005R Enterprise IDP Solution [S-005R]
- openspec/specs/schema-management/S-005R/schema-package-api-contract.md — Schema package Web API: client contract
- openspec/specs/schema-management/S-005R/spec.md — S-005R Enterprise Schema Administration And Metadata Experience — Client Specification [S-005R]
- openspec/specs/schema-management/S-005R/viewer-metadata-placement-decision.md — Viewer metadata placement decision
- openspec/specs/schema-management/S-005R/workpackages/client/Client-Work-Package-Dependency-Diagram.md — Client Work Package Dependency Diagram
- openspec/specs/schema-management/S-005R/workpackages/client/Coverage-Matrix.md — Coverage Matrix [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/README.md — S-005R Client Work Packages [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/Recommended-Client-Implementation-Order.md — Recommended Client Implementation Order
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-05-New-Schema-Dialog.md — WP-S005R-05 New Schema Dialog [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-06-Duplicate-Dialog.md — WP-S005R-06 Duplicate Dialog [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-07-Schema-Designer-Enhancements.md — WP-S005R-07 Schema Designer Enhancements [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-08-Classifier-Enhancements.md — WP-S005R-08 Classifier Enhancements [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-09-Mapping-Enhancements.md — WP-S005R-09 Mapping Enhancements [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-10-Validation-Experience.md — WP-S005R-10 Validation Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-11-Test-Assets-Management.md — WP-S005R-11 Test Assets Management [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-12-Documentation-Editor.md — WP-S005R-12 Documentation Editor [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-13-Schema-Catalog-Grid-Enhancements.md — WP-S005R-13 Schema Catalog Grid Enhancements [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/client/WP-S005R-14-Enterprise-UX-Enhancements.md — WP-S005R-14 Enterprise UX Enhancements [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/README.md — S-005R Work Packages [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-01-Metadata-Consumption-Foundation.md — WP-S005R-01 Metadata Consumption Foundation [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-02-Repository-Metadata-Integration.md — WP-S005R-02 Repository Metadata Integration [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-03-Review-Queue-Metadata-Integration.md — WP-S005R-03 Review Queue Metadata Integration [S-005R, S-004R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-04-Review-Workspace-Metadata-Integration.md — WP-S005R-04 Review Workspace Metadata Integration [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-05-Viewer-Metadata-Panel.md — WP-S005R-05 Viewer Metadata Panel [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-06-History-Metadata-Integration.md — WP-S005R-06 History Metadata Integration [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-07-Schema-Administration-Shell.md — WP-S005R-07 Schema Administration Shell [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-08-Schema-Catalog-Experience.md — WP-S005R-08 Schema Catalog Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-09-Schema-Package-Workspace.md — WP-S005R-09 Schema Package Workspace [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-10-schema.json-Designer.md — WP-S005R-10 schema.json Designer [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-11-classifier.json-Designer.md — WP-S005R-11 classifier.json Designer [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-12-Mapping-Registry-Experience.md — WP-S005R-12 Mapping Registry Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-13-Test-Asset-Experience.md — WP-S005R-13 Test Asset Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-14-README-Experience.md — WP-S005R-14 README Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-15-Schema-Creation-Experience.md — WP-S005R-15 Schema Creation Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-16-Governance-Package-Restrictions.md — WP-S005R-16 Governance & Package Restrictions [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-17-Future-Compatibility-Foundation.md — WP-S005R-17 Future Compatibility Foundation [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-18-Custom-Schema-Creation-Experience.md — WP-S005R-18 Custom Schema Creation Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-19-Tenant-Defined-Package-Management.md — WP-S005R-19 Tenant Defined Package Management [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-20-Package-Governance-Experience.md — WP-S005R-20 Package Governance Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-21-Package-Lifecycle-Management.md — WP-S005R-21 Package Lifecycle Management [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-22-Package-Import-Experience.md — WP-S005R-22 Package Import Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-23-Package-Export-Experience.md — WP-S005R-23 Package Export Experience [S-005R]
- openspec/specs/schema-management/S-005R/workpackages/WP-S005R-24-Package-Version-Management.md — WP-S005R-24 Package Version Management [S-005R]
- openspec/specs/schema-management/S-005R/wp22-path-a-spec-draft.md — WP-S005R-22 Path A Spec Draft
- openspec/specs/schema-management/S-005R/wp23-wp24-path-a-spec-draft.md — WP-S005R-23 and WP-S005R-24 Path A Spec Draft
- openspec/standards/AI-Generation-Rules.md — Bold IDP
- openspec/standards/Coding-Standards.md — Bold IDP
- openspec/standards/Development-Standards.md — Bold IDP
- openspec/templates/Client-Work-Package-Template.md — Bold IDP
- openspec/templates/DRS-Template.md — Bold IDP
- openspec/templates/Phase-0-DRS-Template.md — Bold IDP
- openspec/templates/Phase-1-DRS-Template.md — Bold IDP
- openspec/templates/Work-Package-Template.md — Bold IDP
- openspec/uiux/Design-Tokens.md — Bold IDP
- openspec/uiux/Navigation-Specification.md — Bold IDP
- openspec/uiux/Page-Layouts.md — Bold IDP
- openspec/uiux/Screen-Catalog.md — Bold IDP
- openspec/uiux/Syncfusion-Component-Standards.md — Bold IDP
- openspec/uiux/Syncfusion-Theme-Standards.md — Bold IDP
- openspec/uiux/Syncfusion-Wrappers.md — Bold IDP
- openspec/uiux/UI-Standards.md — Bold IDP
- openspec/uiux/Workbench-Guidelines.md — Bold IDP
- openspec/vision/Product-Vision.md — Bold IDP Product Vision
- openspec/workpackages/foundation/WP-001-Application-Shell.md — Bold IDP [WP-001, WP-002, WP-003, WP-004, WP-005, WP-006, WP-007, WP-008, WP-009]
- openspec/workpackages/foundation/WP-002-Authentication.md — Bold IDP [WP-002, WP-001, WP-003, WP-004, WP-005]
- openspec/workpackages/phase1/WP-101-Phase-1-Module-Implementation-Roadmap.md — Bold IDP [WP-101]
- openspec/workpackages/phase1/WP-102-Upload-Module.md — Bold IDP [WP-102]
- openspec/workpackages/product/Review-Workbench.md — Bold IDP [WP-011, S-004R]
- openspec/workpackages/product/WP-006-Document-Repository.md — Bold IDP [D-026, WP-006, WP-001, WP-007, WP-008, WP-009, WP-010, WP-011]
- openspec/workpackages/product/WP-007-Processing-Status.md — Bold IDP [D-026, WP-007, WP-006, WP-008, WP-009, WP-010, WP-011]
- openspec/workpackages/product/WP-008-Classification-Viewer.md — Bold IDP [D-026, WP-008]
- openspec/workpackages/product/WP-009-Extraction-Viewer.md — Bold IDP [D-026, WP-009, WP-010]
- openspec/workpackages/product/WP-010-Validation-Experience.md — Bold IDP [S-004R, D-026, WP-010]
- openspec/workpackages/product/WP-011-Document-Viewer.md — WP-011 Document Viewer [WP-011, D-026]

## Known discoverability issues

- No duplicate identifiers were detected in the current scan.

## Reserved future architecture folders

- openspec/governance/
- openspec/asynchronous-processing/
- openspec/repository/
- openspec/review/
- openspec/schema-management/
- openspec/validation/
- openspec/review-decision/
- openspec/review-workflow/
- openspec/batch-processing/
- openspec/monitoring/
- openspec/analytics/
- openspec/administration/
- openspec/integrations/
- openspec/security/
- openspec/notifications/
- openspec/platform/

## Validation summary

- 255 architecture and governance files were scanned.
- 0 duplicate identifier groups were detected.
- 0 open decision records remain unresolved.
- The repository now has a live inventory snapshot rather than a purely manual index.
