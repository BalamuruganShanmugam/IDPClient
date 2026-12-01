# BUG FIX WORKFLOW
## Bold IDP Enterprise Defect Resolution Workflow

---

# Purpose

The Bug Fix Workflow governs:

```text
UI Issues

Functional Defects

Regression Defects

Production Issues

Performance Issues

Stability Issues
```

Examples:

```text
Horizontal Scrollbar Issue

Confidence Column Rendering

Repository Alignment Issue

Status Update Defect

Polling Issues
```

---

# Workflow

```text
Defect Report
↓
requirements-analyst
↓
task-planner
↓
implementer OR frontend-implementer
↓
test-engineer
↓
reviewer
↓
spec update (automatic: openspec spec + Implementation Log row)
↓
Ready For Merge
```

---

# Notes

Specification update is **required** for every bug fix that changes code under `src/`
(policy: `.agent/policies/spec-sync.md`). Do it automatically, without asking:

- record the corrected behaviour as the expected behaviour in the linked `openspec` spec
  (add or fix the rule if the spec was silent or wrong)
- add a row for the task under `# Implementation Log`

`task.py done` refuses until the spec is updated.

Use spec-writer for larger spec changes:

```text
Acceptance Criteria Changes

Ownership Changes

Behavior Changes

Architecture Changes
```

---

# Deliverables

Generate:

```text
Root Cause Analysis

Fix Plan

Evidence Report

Regression Validation

Compliance Report
```

---

# Stop Conditions

```text
Ownership Conflict

Dependency Conflict

Scope Expansion

Architecture Violation
```

---

# Success Criteria

✅ Root Cause Identified

✅ Fix Implemented

✅ Spec Updated (Implementation Log row)

✅ Regression Safe

✅ Ownership Compliant

✅ Ready For Merge