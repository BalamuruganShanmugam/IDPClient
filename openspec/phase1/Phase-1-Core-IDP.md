# Bold IDP Phase 1 Core IDP

## Purpose

Define the first production-ready document intelligence release.

## Scope

- document ingestion
- document repository
- OCR processing
- document classification
- data extraction
- validation engine
- human review workbench
- workflow management
- enterprise integration
- dashboards and analytics
- reporting

## Supported channels

Every channel is a connector; see `docs/integrations/` for the specification.

- web upload, including multi-file and drag and drop
- batch upload
- mobile upload link
- shared folder and network drive
- SFTP
- SharePoint, OneDrive, Google Drive
- Azure Blob Storage, Amazon S3
- REST API (tenant-scoped API client)
- email (no connector specified yet; decision INT-D01)

## Supported outputs

- REST API
- webhook
- database (SQL Server, PostgreSQL)
- data lake
- analytics platform
- SAP, Microsoft Dynamics 365, Salesforce and SharePoint through the connectors above; native adapters are a follow-on increment (decision INT-D02)

## Core outcomes

- automated document understanding
- controlled exception handling
- approval workflows
- operational visibility
- enterprise system integration

