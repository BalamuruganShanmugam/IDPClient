# Bold IDP Harness Tools

Python 3 tools for the Bold IDP client verification harness. They need only the Python standard library. Run them with `python3` from the repository root.

## Files

| File | Purpose | Origin |
|------|---------|--------|
| `harness.py` | Gate runner, contract validator, lock manager, doctor, control-plane verify | Ported from the bold-documents harness, with Bold IDP additions |
| `parsers.py` | Turns tool output into metrics (exit code, JUnit, coverage, SARIF, ...) | bold-documents |
| `hyaml.py` | Small YAML reader for `harness.yaml` (no anchors, no flow mappings) | bold-documents |
| `context_gate.py` | Context Gate: ORIENT, ROUTE, REQUIREMENT, SPEC, SCOPE or ISOLATION, LOCKED | Bold IDP |
| `task.py` | Task state machine; `done` reads the gate evidence | Bold IDP |
| `ctx.py` | Context and token budget helpers | Bold IDP |

The Bold IDP additions to `harness.py` are:

- the `context` subcommand, which calls `context_gate.py`;
- the `tree` fingerprint in `gate-summary.json`, so `task.py done` refuses evidence from before the last edit;
- the ask-the-user block printed when a blocking gate fails (policy `gate-failure-ask-user`);
- `verify` checks this repository's control plane: files without frontmatter are warnings, and routing is checked against the Context Gate types;
- `doctor` treats a missing outer-lane tool (Docker) as a warning, because those gates run in CI.

## Gates

The gates are defined in `.agent/harness.yaml`. They run sorted by lane, then by id.

| Lane | Gates |
|---|---|
| inner | `00-install`, `01-typecheck`, `02-lint`, `03-build`, `04-tests`, `05-syncfusion-license`, `06-syncfusion-banner`, `07-harness-verify` |
| outer | `08-docker-build`, `09-image-smoke` |

## Usage

```bash
# Contract, drift and tools
python3 .agent/tools/harness.py validate
python3 .agent/tools/harness.py doctor
python3 .agent/tools/harness.py lock        # after a gate or dependency change
python3 .agent/tools/harness.py cp-lock     # write HARNESS-LOCK.json from the current control plane (after a reviewed change)
python3 .agent/tools/harness.py verify

# Context Gate (before any src/** read)
python3 .agent/tools/harness.py context start feature --task T-001
python3 .agent/tools/harness.py context pass ORIENT --task T-001 --evidence "..."
python3 .agent/tools/harness.py context check --task T-001   # CONTEXT READY

# Gates
python3 .agent/tools/harness.py gate list
python3 .agent/tools/harness.py gate run --lane inner --task T-001
python3 .agent/tools/harness.py gate run --lane all --scope full --task T-001
python3 .agent/tools/harness.py gate run --gate 04-tests --task T-001

# Tasks
python3 .agent/tools/task.py status
python3 .agent/tools/task.py next
python3 .agent/tools/task.py done
```

## Evidence

Each run writes `.agent/evidence/<task>/gate-summary.json` and one `<gate>.log` per gate. A run without `--task` and without an active task writes to `.agent/evidence/adhoc/`.

## Spec navigation, SPEC gate and done rules

**`openspec/specs/INDEX.md`** is the one entry point to specs. It has three tables, in this order, with every path repo-relative and in backticks:

| Heading | Columns |
|---|---|
| `## Citable specs` | `Domain`, `Spec id`, `Path`, `Scope`, `Repository` |
| `## Not citable` | `Path`, `Reason`, `Use instead` |
| `## Not specs` | `Path`, `What it is` (a path ending in `/` covers the whole folder) |

**SPEC gate** (`context pass SPEC --evidence <path>`) checks, in order, and stops at the first failure:

1. the path is an existing `openspec/specs/**/spec.md`;
2. `INDEX.md` exists and has a `## Citable specs` table;
3. no folder is a task-spec copy (`FEAT-`, `BUG-`, `TASK-<digits>`): use the parent leaf;
4. the path is not covered by `Not specs`;
5. the path is not a `Not citable` row: the refusal names what to use instead;
6. the path is a `Citable specs` row: the refusal lists the domain's citable specs;
7. the spec has a `Spec format: leaf-v3` line;
8. a new (untracked) leaf needs `--user-confirmed "<reply>"`.

The stored SPEC evidence is the repo-relative path. ISOLATION needs `REGRESSION: <test path>::<test name>`; SCOPE needs `TESTS: <test path>[, ...]` (`TESTS: existing` only for refactor, dependency-upgrade, escalation). Test paths: client `*.test.*` / `*.spec.*`, `/__tests__/`, `src/test/`, `/test-utils/`; server `tests/**/*.cs`; harness self-tests `.agent/tools/tests/test_*.py`.

**`verify`** prints `-- spec navigation --` and fails on a missing INDEX, a dangling INDEX path, a non-leaf-v3 citable spec, a duplicate spec id, an unlisted `spec.md`, or a task-spec copy under `openspec/specs/`. The lock (`cp-lock`) also hashes `skills/<name>/SKILL.md`, `pr-templates/*.md` and `tools/*.py`.

**`task.py done`** for a `feature`, `bugfix` or `incident` that changed a product file under `src/`:

- refuses when no test file changed;
- refuses when the linked spec was not updated, lost leaf-v3, or has no `# Implementation Log` row for the task;
- refuses when another `openspec/specs/**/spec.md` changed, was added or was deleted (`INDEX.md` does not count);
- refuses a new spec that is not the linked spec or has no `Citable specs` row.

`--override` skips none of these; only `--approved-by "<name>"` does, and it is journalled. Test-only changes and changes outside `src/` are not checked.

Self-tests: `python3 -m unittest discover -s .agent/tools/tests`.

## Reference

- `.agent/ONBOARDING.md` - entry point
- `.agent/task-loop.md` - operating loop
- `openspec/specs/INDEX.md` - spec index
- `openspec/specs/harness/spec.md` - harness spec
