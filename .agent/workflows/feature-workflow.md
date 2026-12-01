# FEATURE WORKFLOW
## Bold IDP Enterprise Feature Delivery Workflow

---

# Purpose

The Feature Workflow governs the implementation of:

```text
New Capabilities

Business Enhancements

Major Functional Features

Platform Features

User Experience Enhancements

Integration Features
```

This workflow ensures complete governance from requirement intake through production readiness.

---

# Applicable Specifications

Examples:

```text
S-003A Asynchronous Processing

S-003R Repository Experience

S-003B Schema Foundation

S-003C Decision Engine

S-004 Review Workflow

Future Feature Specifications
```

---

# Workflow

```text
Business Request
↓
requirements-analyst
↓
spec-writer
↓
task-planner
↓
implementer OR frontend-implementer
↓
test-engineer
↓
reviewer
↓
security-auditor
↓
spec update (automatic: openspec spec + Implementation Log row)
↓
Ready For Merge
```

**Spec sync (mandatory):** after implementation, update the linked `openspec` spec automatically so it
describes what was built, and add a row for the task under `# Implementation Log`. `task.py done`
refuses otherwise. Policy: `.agent/policies/spec-sync.md`.

---

# Agent Responsibilities

## requirements-analyst

Generate:

```text
Capability Analysis

Ownership Analysis

Dependency Analysis

Roadmap Placement
```

Result:

```text
PASS | FAIL
```

---

## spec-writer

Generate:

```text
Specification

Acceptance Criteria

Architecture Constraints

Dependencies
```

Result:

```text
PASS | FAIL
```

---

## task-planner

Generate:

```text
Implementation Plan

Component Reuse Report

Testing Plan

Compliance Requirements
```

Artifact:

```text
.agent/plans/<SPECIFICATION>-IMPLEMENTATION-PLAN.md
```

Result:

```text
READY FOR IMPLEMENTATION

or

BLOCKED
```

---

## implementer / frontend-implementer

Generate:

```text
Implementation

Evidence Report

Compliance Report
```

Result:

```text
READY FOR TESTING
```

---

## test-engineer

Generate:

```text
Coverage Report

Validation Report

Accessibility Report

Regression Report
```

Result:

```text
PASS | FAIL
```

---

## reviewer

Generate:

```text
Functional Review

Architecture Review

Governance Review
```

Result:

```text
PASS

PASS WITH RISKS

FAIL
```

---

## security-auditor

Generate:

```text
Threat Assessment

Security Findings

Compliance Assessment
```

Result:

```text
PASS | FAIL
```

---

# Workflow Stop Conditions

Stop immediately when:

```text
Ownership Violation

Dependency Violation

Roadmap Violation

Architecture Violation

Runtime Gate Failure

Security Failure
```

---

# Success Criteria

✅ Ownership Validated

✅ Architecture Validated

✅ Testing Completed

✅ Security Approved

✅ Evidence Generated

✅ Spec Updated (Implementation Log row)

✅ Compliance Generated

✅ Ready For Production
