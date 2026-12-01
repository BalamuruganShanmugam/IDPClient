# Bold IDP Harness Tools

Python utilities for the Bold IDP verification harness.

## Files

| File | Purpose | Status |
|------|---------|--------|
| `__init__.py` | Package marker | ✅ Complete |
| `hyaml.py` | YAML parser for harness.yaml | ✅ Complete |
| `parsers.py` | Evidence metric extractors | ✅ Complete |
| `harness.py` | Gate runner, validator, lock manager | ⚠️ Stub (needs full port) |
| `context_gate.py` | Context gating (before src/** reads) | ⚠️ Stub (working basics) |
| `task.py` | Task state machine | ⚠️ Stub (working basics) |

## Usage

```bash
# Validate harness configuration
python .agent/tools/harness.py validate

# Check for drift
python .agent/tools/harness.py doctor

# Lock tool versions
python .agent/tools/harness.py lock

# Start a Context Gate (before any src/** reads)
python .agent/tools/harness.py context start bugfix --task T-001
python .agent/tools/harness.py context pass ORIENT --task T-001 --evidence "branch EJ2-123"
python .agent/tools/harness.py context check --task T-001   # CONTEXT READY

# Manage tasks
python .agent/tools/task.py status
python .agent/tools/task.py next
python .agent/tools/task.py done

# Run gates
python .agent/tools/harness.py gate run --lane inner --scope diff
python .agent/tools/harness.py gate list
```

## Implementation Status

### Complete

- ✅ `hyaml.py` — Safe YAML parser (200 lines)
- ✅ `parsers.py` — Metric extractors for JUnit, coverage, lint, SARIF, Stryker (400 lines)

### Stub (Working Basics)

- ⚠️ `harness.py` — Command structure + validation placeholder
- ⚠️ `context_gate.py` — Context start/pass/check logic
- ⚠️ `task.py` — Task add/next/done/status logic

### Port From Reference

Full implementations exist in:
```
.reference_harness_repo/ej2-pdfviewer-library/.agent/bin/
  ├── harness.py (~2000 lines)
  ├── context_gate.py (~600 lines)
  ├── task.py (~1800 lines)
  ├── parsers.py (~300 lines)
  └── hyaml.py (~200 lines)
```

To upgrade stubs to full implementations:
1. Copy reference file to corresponding file here
2. Replace package paths (`.reference_harness_repo/ej2-pdfviewer-library` → `bold-idp`)
3. Replace gate IDs with IDP-specific ones (from `.agent/harness.yaml`)
4. Replace workflow paths (pdfviewer-specific → IDP-specific)
5. Run tests and validation

## Reference

- `.agent/AGENTS.md` — Agent entry point and rules
- `.agent/task-loop.md` — 7-phase operating loop
- `.agent/harness.yaml` — Contract definition
