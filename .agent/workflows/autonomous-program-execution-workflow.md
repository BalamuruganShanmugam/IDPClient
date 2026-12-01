# Autonomous Program Execution Workflow
## Bold IDP Enterprise Harness Workflow

**Version:** 1.0 · **Status:** Approved · **Classification:** Enterprise Governance Workflow

---

# Purpose

The Autonomous Program Execution Workflow provides controlled enterprise-grade autonomous delivery for approved specifications.

The workflow is responsible for:

```text
Autonomous Work Package Selection

Autonomous Task Execution

Autonomous Progress Tracking

Autonomous Runtime State Management

Autonomous Validation

Autonomous Review Coordination

Autonomous Security Coordination

Autonomous Compliance Coordination

Controlled Failure Recovery

Resumable Delivery

Governance Enforcement

Evidence Generation

Delivery Readiness Assessment
```

---

# Vision

Users should not manually determine:

```text
Which Work Package To Execute

What Order To Execute

When To Validate

When To Review

When To Stop

When To Continue

How To Resume

How To Recover From Failure
```

The workflow manages execution lifecycle automatically.

---

# Enterprise Objectives

Enable:

```text
Specification Driven Development

Governance First Delivery

Autonomous Delivery

Auditability

Traceability

Compliance

Controlled Execution

Runtime Awareness

Resumability

Enterprise Scale Operations
```

---

# Supported Repositories

## Client Repository

Examples:

```text
Review Experience

Repository Experience

Upload Experience

React UI

TypeScript

Syncfusion

Routing

Accessibility

UX Workflows
```

Primary Agent:

```text
frontend-implementer
```

## Server Repository

Examples:

```text
CQRS

DDD

MediatR

EF Core

Application Services

Infrastructure

Persistence

Events

Hosted Services

API Endpoints
```

Primary Agent:

```text
implementer
```

## Shared API Repository Work

Examples:

```text
OpenAPI

Contracts

Api Controllers

Swagger

Versioning
```

Primary Agent:

```text
api-implementer
```

---

# Workflow Entry Criteria

The workflow may start only when all required planning artifacts exist.

## Required

```text
Approved Specification

Feature Decomposition

Backlog

Implementation Plan

Approved Architecture

Implementation Roadmap
```

## Required Files

```text
.agent/plans/

    <Specification>-Feature-Decomposition.md

    <Specification>-Backlog.md

    <Specification>-Implementation-Plan.md
```

## Examples

```text
S-004R-Feature-Decomposition.md

S-004R-Backlog.md

S-004R-Implementation-Plan.md
```

---

# Startup Initialization

Before execution:

Read Agent Configuration:

```text
.agent/agents/

    AGENT-MANIFEST.md

    HARNESS-AGENT-RULES.md
```

Read Governance:

```text
.agent/governance/

    ARCHITECTURE-INDEX.md

    MODULE-OWNERSHIP.md

    SPECIFICATION-OWNERSHIP.md

    IMPLEMENTATION-ROADMAP.md

    DEFINITION-OF-READY.md

    DEFINITION-OF-DONE.md
```

Read Runtime:

```text
.agent/runtime/

    PROJECT-MANIFEST.yaml

    GOVERNANCE-MANIFEST.yaml

    RUNTIME-STATE.yaml

    WORKFLOW-STATE.yaml
```

Read Planning Artifacts:

```text
Specification

Feature Decomposition

Backlog

Implementation Plan
```

---

# Execution Lifecycle

```text
Requested
↓
Governance Validation
↓
Architecture Validation
↓
Dependency Validation
↓
Runtime Validation
↓
Work Package Selection
↓
Implementation
↓
Testing
↓
Review
↓
Security Review
↓
Compliance Review
↓
Package Approval
↓
Runtime State Update
↓
Next Work Package
↓
Final Validation
↓
Completed
```

---

# Runtime State Management

Runtime File:

```text
.agent/runtime/RUNTIME-STATE.yaml
```

Example:

```yaml
workflow: S-004R
repository: client
status: in_progress
current_work_package: WP-CS004R-06
completed_packages:
  - WP-CS004R-01
  - WP-CS004R-02
  - WP-CS004R-03
failed_packages: []
blocked_packages: []
remaining_packages:
  - WP-CS004R-07
  - WP-CS004R-08
```

---

# Work Package Discovery

The workflow automatically discovers:

```text
Work Packages

Dependencies

Blocked Packages

Completed Packages

Pending Packages

Failed Packages
```

Source:

```text
Implementation Plan

Backlog

Runtime State
```

---

# Work Package Selection Rules

Select:

```text
Next Ready Package
```

Requirements:

```text
Dependencies Complete

Ownership Valid

Architecture Valid

Roadmap Valid

No Blocking Defect
```

---

# Agent Routing

## Frontend

Route:

```text
frontend-implementer
```

Examples:

```text
React

Syncfusion

UI Components

Review Workspace

Queue Experience

Viewer Integration
```

## Backend

Route:

```text
implementer
```

Examples:

```text
CQRS

DDD

Persistence

Infrastructure

Domain Logic

Event Processing
```

## API

Route:

```text
api-implementer
```

Examples:

```text
Endpoints

Swagger

OpenAPI

Contracts

Versioning
```

---

# Task Loop Framework

Every Work Package executes:

```text
Load Package
↓
Validate Dependencies
↓
Implement Scope
↓
Run Tests
↓
Review
↓
Security Validation
↓
Compliance Validation
↓
Evidence Collection
↓
Approve Package
↓
Update Runtime State
↓
Select Next Package
```

---

# Client Validation Gates

Required:

```text
Ownership Gate

Dependency Gate

Roadmap Gate

Architecture Gate

Protected Component Gate

Viewer Preservation Gate

Accessibility Gate

Routing Gate

State Management Gate
```

---

# Protected Client Components

Must never be replaced.

Examples:

```text
DocumentViewerPanel

DocumentNavigationService

ViewerSynchronizationService

HighlightOverlayLayer

ExtractionViewerPage
```

Only additive extension allowed.

---

# Server Validation Gates

Required:

```text
Ownership Gate

Dependency Gate

Roadmap Gate

Architecture Gate

CQRS Gate

DDD Gate

EF Core Gate

OpenAPI Gate

Event Driven Gate

Documentation Gate
```

---

# Testing Loop

Generate:

```text
Unit Tests

Integration Tests

Regression Tests

Component Tests

Architecture Tests
```

Required:

```text
Pass
```

before advancement.

---

# Review Loop

Validate:

```text
Requirements

Acceptance Criteria

Architecture

Governance

Traceability

Specification Alignment
```

Output:

```text
Review Report
```

---

# Security Loop

Required when package contains:

```text
Authentication

Authorization

Audit

Sensitive Data

API Endpoints

Storage

Infrastructure
```

Generate:

```text
Security Report
```

---

# Compliance Loop

Generate:

```text
Ownership Compliance

Dependency Compliance

Architecture Compliance

Accessibility Compliance

Runtime Compliance

Security Compliance
```

---

# Evidence Collection

Store:

```text
.agent/evidence/

    requirements/

    planning/

    implementation/

    testing/

    review/

    security/

    compliance/
```

for every completed package.

---

# Autonomous Continuation Rules

Workflow continues automatically when:

```text
All Tests Passed

Review Passed

Security Passed

Compliance Passed

No Blocking Dependency

No Governance Violation
```

Then:

```text
Mark Package Completed
↓
Update Runtime State
↓
Execute Next Package
```

---

# Failure Handling

If a package fails:

```text
Stop Work Package
↓
Capture Failure
↓
Generate Failure Report
↓
Generate Remediation Item
↓
Update Runtime State
↓
Mark Package Failed
```

---

# Blocked Workflow Rules

Transition to:

```text
BLOCKED
```

when:

```text
Specification Gap

Architecture Conflict

Missing Dependency

Security Failure

Critical Test Failure

Governance Violation
```

---

# Remediation Workflow

For every failure:

Create:

```text
Decision Record

Backlog Item

Failure Report

Remediation Plan
```

Update:

```text
Runtime State

Backlog

Evidence
```

---

# Risk Classification

## Accepted Risk

Workflow may continue.

Examples:

```text
Known Technical Debt

Deferred Enhancement

Future Optimization
```

## Blocking Risk

Workflow must stop.

Examples:

```text
Missing API Contract

Specification Conflict

Security Vulnerability

Architecture Violation
```

---

# Autonomous Resume

Supported:

```text
Agent Restart

Session Restart

Branch Switch

Runtime Interruption

Repository Restart
```

Resume From:

```text
Last Successful Work Package
```

Never restart from specification root.

---

# Dependency Management

Automatically validate:

```text
Specification Dependencies

Backlog Dependencies

Work Package Dependencies

Cross-Team Dependencies

Repository Dependencies
```

before execution.

---

# Release Readiness Gate

Before specification closure validate:

```text
100% Work Packages Complete

100% Reviews Complete

100% Evidence Complete

100% Compliance Complete

100% Security Complete

100% Validation Complete

0 Critical Defects

0 Blocking Risks
```

---

# Completion Criteria

Specification completion requires:

```text
✅ All Work Packages Complete

✅ No Failed Packages

✅ No Blocked Packages

✅ All Reviews Passed

✅ Security Approved

✅ Compliance Approved

✅ Evidence Complete

✅ Runtime State Finalized

✅ Final Validation Passed
```

---

# Final Workflow Report

Generate:

```text
Workflow Type

Specification

Repository

Ownership

Executed Packages

Failed Packages

Blocked Packages

Generated Evidence

Generated Reports

Generated Compliance Artifacts

Security Assessment

Final Status
```

---

# Final Status Values

Allowed:

```text
COMPLETED

COMPLETED_WITH_RISKS

BLOCKED

FAILED

READY_FOR_TESTING

READY_FOR_REVIEW

READY_FOR_RELEASE
```

---

# Autonomous Execution Policy

## Allowed Automatic Continuation

```text
PASS

PASS_WITH_ACCEPTED_RISK

COMPLETED_WITH_DOCUMENTED_TECHNICAL_DEBT
```

## Mandatory Stop Conditions

```text
Specification Gap

Architecture Violation

Security Failure

Critical Test Failure

Missing Dependency

Governance Violation

Ownership Conflict
```

---

# Enterprise Definition Of Done

A specification reaches final completion only when:

```text
✅ Governance Approved

✅ Architecture Approved

✅ Dependencies Closed

✅ Work Packages Complete

✅ Testing Complete

✅ Reviews Complete

✅ Security Complete

✅ Compliance Complete

✅ Evidence Complete

✅ Release Validation Complete
```

---

# Success Criteria

```text
✅ Fully Autonomous Work Package Selection

✅ Fully Autonomous Progression

✅ Fully Autonomous Validation

✅ Fully Autonomous Resume

✅ Governance First Execution

✅ Runtime Awareness

✅ Security Awareness

✅ Compliance Awareness

✅ Audit Ready Delivery

✅ Enterprise Traceability

✅ Enterprise IDP Compliance

✅ Production Readiness
```

---

# How It Behaves When Issues Occur

## Non-blocking issue

```text
WP-08
↓
Known Dependency Missing
↓
Backlog Item Created
↓
Risk Accepted
↓
Continue Execution
```

## Blocking issue

```text
WP-06
↓
Specification Conflict Found
↓
Failure Report Created
↓
Runtime Updated
↓
Workflow Status = BLOCKED
↓
Execution Stops
```

## After resolution

```text
Workflow Restart
↓
Runtime State Read
↓
Resume From Last Successful Work Package
↓
Continue Execution
```

---