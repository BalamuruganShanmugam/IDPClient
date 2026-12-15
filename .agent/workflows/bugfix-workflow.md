---
id: bugfix
kind: workflow
version: 1
appliesTo: [all]
binding: [autonomy-boundary, context-before-source, spec-before-code, test-first, no-weakening, gate-failure-ask-user, spec-sync]
---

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

## Spec selection

At the SPEC step of the Context Gate:

1. Open `openspec/specs/INDEX.md`.
2. Pick the one `Citable specs` row whose Scope covers the defect, and pass its path to `harness.py context pass SPEC`.
3. Update that file in place. Never copy a task spec into `openspec/specs/`, and do not edit any other `spec.md` (`task.py done` refuses spec changes outside the linked spec).
4. When no row fits, ask the person first. Only after they confirm in chat, create a new leaf from `.agent/templates/spec.md`, add its `Citable specs` row, and pass SPEC with `--user-confirmed "<their reply>"`.

## Regression test first

1. At ISOLATION, name the regression test: `REGRESSION: <test path>::<test name>` (policy: `.agent/policies/test-first.md`).
2. Write it and run it before the fix: show it failing (`python3 .agent/tools/ctx.py test` summary).
3. Fix, run it again and show it passing. Put both summaries in the task report.
4. `task.py done` refuses a change under `src/` with no test change; `--override` does not skip it.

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

✅ Inner-Lane Harness Passing (`python3 .agent/tools/harness.py gate run --lane inner` — mandatory before PR or task completion; report `BLOCKED` if environment prevents execution, never `PASS`)

✅ Spec Updated (Implementation Log row)

✅ Regression Safe

✅ Ownership Compliant

✅ Ready For Merge