# Bold IDP Harness Readiness Checklist

## Current verdict

The repository has a complete governance scaffold, but it is not production-ready yet.

The blocker is runtime evidence: no executable gate has been run, no evidence artifact exists, and the harness lock is still draft-only.

## Checklist legend

- ✅ Ready
- ⚠️ Partially ready
- ❌ Missing or blocked

## File-by-file readiness checklist

| File | Status | Exact gap | Required action |
|---|---|---|---|
| .agent/harness.yaml | ⚠️ | Declares runtime/gates, but still points at draft runtime artifacts and has no measured gate thresholds | Keep as orchestration source, then wire real gate commands and thresholds when build tooling is available |
| .agent/runtime/harness.lock | ❌ | Draft versions only; ratchet floors disabled; no evidence-backed version state | Replace draft values with measured lock state after successful gate runs |
| .agent/runtime/PROJECT-MANIFEST.yaml | ⚠️ | Registry exists, but it is still declarative and not verified against actual toolchain outputs | Sync it with the real project manifests and stack once implementation files exist |
| .agent/runtime/GOVERNANCE-MANIFEST.yaml | ✅ | No structural gap; it correctly lists governance, references, and reports | Keep updated if governance files change |
| .agent/runtime/EVIDENCE-MANIFEST.yaml | ❌ | All evidence arrays are empty; no runtime evidence has been collected | Populate with ownership, dependency, roadmap, architecture, duplication, and implementation evidence from actual runs |
| .agent/runtime/RUNTIME-STATE.yaml | ❌ | Readiness is recorded as pending/blocked; no validation results are proven | Update only after real gate execution produces pass/fail evidence |
| .agent/runtime/ownership-gate.yaml | ❌ | Contains policy text only; no executable command or parser threshold | Bind to a real ownership validation command and expected output threshold |
| .agent/runtime/dependency-gate.yaml | ❌ | Contains policy text only; no executable command or parser threshold | Bind to a real dependency validation command and expected output threshold |
| .agent/runtime/roadmap-gate.yaml | ❌ | Contains policy text only; no executable command or parser threshold | Bind to a real roadmap validation command and expected output threshold |
| .agent/runtime/architecture-gate.yaml | ❌ | Contains policy text only; no executable command or parser threshold | Bind to a real architecture boundary validation command and expected output threshold |
| .agent/runtime/duplication-gate.yaml | ❌ | Contains policy text only; no executable command or parser threshold | Bind to a real duplication scan command and expected output threshold |
| .agent/control-plane/IMPLEMENTATION-GATE.md | ⚠️ | Describes the gate, but does not execute it | Keep as policy; runtime layer must enforce it with tooling |
| .agent/control-plane/OWNERSHIP-VALIDATOR.md | ⚠️ | Validation shape exists, but the file is descriptive rather than executable | Keep as authority reference; add a runnable gate implementation when tooling exists |
| .agent/control-plane/ROADMAP-VALIDATOR.md | ⚠️ | Validation shape exists, but the file is descriptive rather than executable | Keep as authority reference; add a runnable gate implementation when tooling exists |
| .agent/control-plane/DEPENDENCY-VALIDATOR.md | ⚠️ | Validation shape exists, but the file is descriptive rather than executable | Keep as authority reference; add a runnable gate implementation when tooling exists |
| .agent/control-plane/ARCHITECTURE-BOUNDARY-VALIDATOR.md | ⚠️ | Validation shape exists, but the file is descriptive rather than executable | Keep as authority reference; add a runnable gate implementation when tooling exists |
| .agent/control-plane/IMPLEMENTATION-CHECKLIST.md | ✅ | No structural gap; checklist is present | Keep as the required completion record |
| .agent/governance/ARCHITECTURE-INDEX.md | ⚠️ | Registry is manually curated and not generated from a live scan | Rebuild from a live repository inventory before claiming full discoverability |
| .agent/governance/MODULE-OWNERSHIP.md | ✅ | No structural gap; ownership matrix exists | Keep aligned to the canonical architecture index |
| .agent/governance/SPECIFICATION-OWNERSHIP.md | ⚠️ | Canonical ownership exists, but file-by-file traceability is not automatically generated | Expand traceability as specs change |
| .agent/governance/HARNESS-GUIDELINES.md | ✅ | No structural gap; routing rules exist | Keep aligned to the index and ownership files |
| .agent/governance/IMPLEMENTATION-ROADMAP.md | ✅ | No structural gap; roadmap sequence exists | Keep updated when future phases are introduced |
| .agent/governance/DUPLICATE-SPECIFICATION-REPORT.md | ✅ | Known duplicates are reported | Refresh when new collisions appear |
| .agent/governance/MIGRATION-PLAN.md | ⚠️ | Migration entries are recommended, not exhaustive | Extend it with every newly discovered file conflict |
| .agent/governance/HARNESS-READINESS-REPORT.md | ⚠️ | Good summary, but still lacks live runtime evidence | Re-score after the first successful gate run |
| .agent/governance/CREATOR-FILE-ASSESSMENT.md | ✅ | No current gap in the assessment itself | Keep updated if creator files are introduced |
| .agent/PROJECT-STATE.md | ⚠️ | Correctly marks runtime gates as pending, but still reflects bootstrap state | Update only after actual runtime proof exists |
| .agent/DECISIONS-REQUIRED.md | ⚠️ | Open decisions are documented, but none are closed yet | Resolve the implementation stack and first slice before production claims |
| .agent/project-context.md | ✅ | Current governance state is recorded | Keep in sync when assumptions change |

## Critical blockers by severity

### Blocker A - No executable runtime gates

Affected files:

- .agent/runtime/ownership-gate.yaml
- .agent/runtime/dependency-gate.yaml
- .agent/runtime/roadmap-gate.yaml
- .agent/runtime/architecture-gate.yaml
- .agent/runtime/duplication-gate.yaml

### Blocker B - No evidence-backed runtime state

Affected files:

- .agent/runtime/EVIDENCE-MANIFEST.yaml
- .agent/runtime/RUNTIME-STATE.yaml
- .agent/runtime/harness.lock

### Blocker C - No live inventory scan behind the index

Affected files:

- .agent/governance/ARCHITECTURE-INDEX.md
- .agent/governance/SPECIFICATION-OWNERSHIP.md
- .agent/governance/MIGRATION-PLAN.md

### Blocker D - Decisions remain open

Affected files:

- .agent/DECISIONS-REQUIRED.md
- .agent/PROJECT-STATE.md

## Minimum completion criteria

The harness setup is not production-ready until all of the following are true:

1. Each runtime gate is backed by a real command and parser.
2. At least one gate run produces evidence artifacts.
3. The runtime lock is regenerated from actual results.
4. The architecture index is refreshed from a live repository scan.
5. The open decisions in .agent/DECISIONS-REQUIRED.md are resolved or explicitly deferred.
