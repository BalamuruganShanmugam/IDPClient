# Bold IDP Project Context

## Project summary

Bold IDP is an enterprise intelligent document processing platform for multi-tenant SaaS deployment.

The documented product scope covers:

- platform foundation and security
- tenant management and governance
- document ingestion and repository services
- OCR, classification, extraction, and validation
- human review and approval workflows
- enterprise integrations and reporting
- future AI-ready extension points

## Specification sources

The canonical human-readable specification area is the top-level openspec/ folder.

### openspec mapping

- openspec/Architecture-Principles.md
- openspec/Development-Standards.md
- openspec/Product-Vision.md
- openspec/Phase-0-Platform-Foundation.md
- openspec/Phase-1-Core-IDP.md

The existing harness documents remain in docs/harness/ as the control-plane and delivery baseline references.

## Architecture map

### Foundation layer

- authentication and identity
- SSO
- user management
- role-based access control
- tenant management
- organization management
- audit and compliance
- notifications
- administration portal
- configuration center

### Processing layer

- ingestion
- repository
- OCR processing
- classification
- extraction
- validation
- human review
- workflow routing

### Integration layer

- REST APIs and webhooks
- database export targets, data lakes and analytics platforms
- SAP, Microsoft Dynamics 365, Salesforce and SharePoint through the generic connectors (native adapters follow; see `docs/integrations/`)

### Insight layer

- dashboards
- operational reporting
- compliance reporting
- SLA and throughput visibility

### AI readiness layer

- summarization
- conversational search
- contract intelligence
- risk analysis
- future copilots

## Boundaries

- tenant data must remain isolated
- security controls may not be weakened without human approval
- scope expansions beyond the BRD / HLR belong in DECISIONS-REQUIRED.md
- product documents are the source of truth until implementation manifests exist

## Risk-gated paths

- authentication and identity
- SSO and MFA
- tenant and organization management
- RBAC and permission changes
- audit logging and retention
- integrations and exports
- workflow routing and approval logic
- security configuration and policies
- any public API or contract surface

## Knowledge sources

- docs/brd/Business-Requirements.md
- docs/hlr/Phase0-Platform-Foundation-HLR.md
- docs/hlr/Phase1-Core-IDP-HLR.md
- docs/harness/Product-Vision-Harness.md
- docs/harness/Phase-0-Platform-Foundation-Harness.md
- docs/harness/Phase-1-Core-IDP-Harness.md
- openspec/Architecture-Principles.md
- openspec/Development-Standards.md
- openspec/Product-Vision.md
- openspec/Phase-0-Platform-Foundation.md
- openspec/Phase-1-Core-IDP.md

## Skill slots

- requirement decomposition
- architecture alignment
- phase planning
- security review preparation
- release readiness preparation
- future implementation scaffolding

## Testing approach

At bootstrap, verification is document-centric:

- traceability from BRD to HLR to harness docs
- consistency of phase scope
- consistency of risks and approval points

When implementation arrives, the first evidence gates should be build, test, diff coverage, and security scanning.

## Known debt

- no implementation manifests are present yet
- no generated lock file has been created yet
- no executable gates are configured yet
- stack selection remains tentative until implementation files exist

## Governance state

- canonical governance files now exist under .agent/governance/
- control-plane validators now exist under .agent/control-plane/
- OpenSpec remains the canonical specification source of truth
- docs/harness remains the control-plane and delivery baseline reference

## Known governance conflicts

- S-003A is reused across three files and must be normalized in a future migration
- WP-011 is reused across two work packages and must be normalized in a future migration
- several harness documents overlap with OpenSpec by design and must stay traceable rather than merged blindly
