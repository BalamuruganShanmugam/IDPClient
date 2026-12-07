# S-012 Auto Approval (Phase 1)

Spec format: leaf-v3
Specification ID: S-012
Domain: operate
Repository: client and server
Status: IMPLEMENTED
Task: IDP-273473

# Overview

A document is approved automatically when every mandatory field has a value and every mandatory field's confidence is at or above its configured threshold. Otherwise the document goes to the existing review flow. Auto approval is always on in Phase 1.

# Goals

- Auto approve documents that need no human check.
- Show an "Auto Approved" status in the client.

# Non Goals

Business rules, table rules, severity-based validation, a custom rule engine, approval workflows, and any global or schema-level on/off setting.

# Requirements

- **R1** WHEN extraction finishes THE SYSTEM SHALL evaluate the document: it is auto approved only if every mandatory field has a non-empty value AND its confidence >= the field's configured confidence threshold.
- **R2** IF a mandatory field has no configured threshold THEN THE SYSTEM SHALL use 0.90.
- **R3** IF any mandatory field is missing, empty, has no confidence, or is below its threshold THEN THE SYSTEM SHALL send the document to the existing review flow, unchanged.
- **R4** WHEN a document is auto approved THE SYSTEM SHALL record a system-actor audit event and expose an `autoApproved` flag in the server DTOs.
- **R5** THE CLIENT SHALL show an "Auto Approved" status indicator for such documents, and SHALL NOT compute the decision itself.
- Confidence uses the server scale 0.0 to 1.0 (client shows percent).

# Acceptance Criteria

- **AC-1** All mandatory fields present and >= threshold: Approve.
- **AC-2** One mandatory field empty: Review.
- **AC-3** One mandatory field at threshold minus a little: Review; exactly at threshold: Approve.
- **AC-4** No threshold configured: 0.89 Review, 0.90 Approve.
- **AC-5** Non-mandatory fields never affect the decision.

# Implementation Log

| Task | Date | Summary |
|---|---|---|
| IDP-273473 | 2026-12-04 | Phase 1 auto approval. Server: AutoApprovalEvaluator (mandatory fields + per-field threshold, default 0.90), pipeline completes the document with an AutoApproved audit event, `autoApproved` on repository DTO. Client: Auto Approved badge in the repository grid. Server unit tests 2196/2197 (1 pre-existing failure, Engine_Is_Registered_Through_Application_DI); client tsc clean, document-repository vitest pass. |
