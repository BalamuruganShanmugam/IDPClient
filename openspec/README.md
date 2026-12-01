# Bold IDP OpenSpec

This folder is the specification area for Bold IDP.

## Mapping from current harness documents

| Current harness document | OpenSpec location | Purpose |
|---|---|---|
| docs/harness/Product-Vision-Harness.md | openspec/vision/Product-Vision.md | Product vision and strategic direction |
| docs/harness/Phase-0-Platform-Foundation-Harness.md | openspec/phase0/Phase-0-Platform-Foundation.md | Platform foundation specification |
| docs/harness/Phase-1-Core-IDP-Harness.md | openspec/phase1/Phase-1-Core-IDP.md | Core IDP release specification |
| Architecture Principles document | openspec/architecture/Architecture-Principles.md | Frontend architecture baseline |
| Phase 0 module planning | openspec/catalogs/Phase-0-Module-Catalog.md | Phase 0 foundation module registry |
| Phase 1 module planning | openspec/catalogs/Phase-1-Module-Catalog.md | Phase 1 core IDP module registry |

## Precedence between specification trees

- `docs/work-packages/CLIENTPKG-0xx` supersede the older `openspec/workpackages/product/WP-0xx` files where they differ.
- Leaf specs in `openspec/specs/` (see `INDEX.md`) are the citable specs for the Context Gate.
- Integrations are specified in `docs/integrations/` (entry point `README.md`) and cited by `openspec/specs/integrations/spec.md`.

## Folder intent

- keep product and architecture specifications in one place
- keep implementation code in src/
- keep harness and control-plane files in .agent/
- use the OpenSpec folder as the human-readable specification source of truth

## Recommended structure

- openspec/architecture/Architecture-Principles.md
- openspec/architecture/Api-Integration-Map.md
- openspec/standards/Development-Standards.md
- openspec/vision/Product-Vision.md
- openspec/prompts/README.md
- openspec/prompts/shared/Master-DRS-Generation-Prompt.md
- openspec/prompts/shared/Master-Module-Generation-Prompt.md
- openspec/prompts/scaffold/Generate-Project-Scaffold.md
- openspec/prompts/poc/Generate-Authentication-POC.md
- openspec/prompts/poc/Generate-Dashboard-POC.md
- openspec/prompts/poc/Generate-Upload-POC.md
- openspec/prompts/poc/Generate-Processing-Status-POC.md
- openspec/prompts/poc/Generate-OCR-Viewer-POC.md
- openspec/prompts/poc/Generate-Extraction-Viewer-POC.md
- openspec/prompts/phase0/Generate-Authentication-Module.md
- openspec/prompts/phase0/Generate-SSO-Module.md
- openspec/prompts/phase0/Generate-RBAC-Module.md
- openspec/phase0/Phase-0-Platform-Foundation.md
- openspec/catalogs/Phase-0-Module-Catalog.md
- openspec/catalogs/Phase-1-Module-Catalog.md
- openspec/phase1/Phase-1-Core-IDP.md
- openspec/workpackages/phase1/
- openspec/poc/POC-Vision.md
- openspec/poc/POC-Architecture.md
- openspec/poc/POC-Scope.md
- openspec/poc/POC-Mock-Data-Contract.md
- openspec/poc/Authentication-POC-DRS.md
- openspec/poc/Dashboard-POC-DRS.md
- openspec/poc/Upload-POC-DRS.md
- openspec/poc/Processing-Status-POC-DRS.md
- openspec/poc/OCR-Viewer-POC-DRS.md
- openspec/poc/Extraction-Viewer-POC-DRS.md
- openspec/standards/Coding-Standards.md
- openspec/standards/AI-Generation-Rules.md
- openspec/agents/Agent-Catalog.md
- openspec/templates/DRS-Template.md
- openspec/templates/Phase-0-DRS-Template.md
- openspec/templates/Phase-1-DRS-Template.md
- openspec/uiux/UI-Standards.md
- openspec/uiux/Screen-Catalog.md
- openspec/uiux/Syncfusion-Theme-Standards.md
- openspec/uiux/Syncfusion-Component-Standards.md
- openspec/uiux/Navigation-Specification.md
- openspec/uiux/Design-Tokens.md
- openspec/uiux/Page-Layouts.md
- openspec/uiux/Workbench-Guidelines.md
- openspec/uiux/Syncfusion-Wrappers.md

## POC pack

The UI-only proof-of-concept specification pack is located in:

- openspec/poc/POC-Vision.md
- openspec/poc/POC-Architecture.md
- openspec/poc/POC-Scope.md
- openspec/poc/POC-Mock-Data-Contract.md
- openspec/poc/Authentication-POC-DRS.md
- openspec/poc/Dashboard-POC-DRS.md
- openspec/poc/Upload-POC-DRS.md
- openspec/poc/Processing-Status-POC-DRS.md
- openspec/poc/OCR-Viewer-POC-DRS.md
- openspec/poc/Extraction-Viewer-POC-DRS.md
- openspec/poc/ai-prompts/

## Prompt library

The versioned OpenSpec prompt library is located in:

- openspec/prompts/README.md
- openspec/prompts/shared/
- openspec/prompts/scaffold/
- openspec/prompts/poc/
- openspec/prompts/phase0/

## UI/UX configuration layer

The prototype-aligned UI/UX baseline is located in:

- openspec/uiux/UI-Standards.md
- openspec/uiux/Screen-Catalog.md
- openspec/uiux/Syncfusion-Theme-Standards.md
- openspec/uiux/Syncfusion-Component-Standards.md
- openspec/uiux/Navigation-Specification.md
- openspec/uiux/Design-Tokens.md
- openspec/uiux/Page-Layouts.md
- openspec/uiux/Workbench-Guidelines.md
- openspec/uiux/Syncfusion-Wrappers.md

## API integration layer

The client-to-server API contract and base URL convention are defined in:

- openspec/architecture/Api-Integration-Map.md
- openspec/architecture/Api-Mock-Contract-List.md

