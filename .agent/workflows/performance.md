---
id: performance
kind: workflow
version: 1
appliesTo: [all]
invokes: [requirements-analyst, implementer, frontend-implementer, test-engineer, reviewer]
requires: [definition-of-done]
binding: [spec-before-code, no-weakening, gate-failure-ask-user, spec-sync]
---

# performance: bundle size, load time, rendering and memory

## Context Gate

Before you read any `src/**` file, open the gate and pass each step:

```bash
python3 .agent/tools/harness.py context start performance --task <T-id>
python3 .agent/tools/harness.py context pass <GATE> --task <T-id> --evidence "..."
python3 .agent/tools/harness.py context check --task <T-id>   # must print CONTEXT READY
```

Pass ORIENT, ROUTE, REQUIREMENT, SPEC (one leaf-v3 spec under `openspec/specs/`, found through `openspec/specs/INDEX.md`), SCOPE and LOCKED, in that order.

## The rule this workflow enforces

Measure before you optimise, and measure again after. Without numbers, a change with no effect looks the same as an improvement.

## 1. Measure the baseline

Record in the task log before you change anything:

- The metric: chunk sizes from the `vite build` output, page load time, render time of a screen (for example the document review grid), or heap growth.
- The current value, taken from a tool: the `vite build` size report, or the browser Performance and Memory panels.
- The workload, precise enough to repeat: route, document count, document type, browser and version.
- At least three runs, so you can see the variance.

## 2. Profile to find the cause

Use the browser profiler or the build output to find where the time or bytes go. State it as a share: "61% of the main chunk is the Syncfusion grid" can be acted on; "the bundle is large" cannot.

## 3. Set the target

Write a number and the reason for it, for example "main chunk under 600 kB gzip so first load on the upload page stays under 2 s". A target gives the work a stopping point.

## 4. Optimise one change at a time (`implementer` or `frontend-implementer`)

Measure after each change. Try the cheaper fixes first: remove unneeded work, lazy-load routes and heavy components, memoise expensive renders, then micro-optimise only if needed. Do not add a dependency for this without asking the user.

## 5. Verify

Measure the metric the same way as the baseline. Then run:

```bash
python3 .agent/tools/harness.py gate run --lane inner --task <T-id>
```

Correctness gates must still pass; this is where speed-for-correctness trades hide. If any gate fails or is NOT RUN, stop and ask the user "fix or skip?" (policy `gate-failure-ask-user`).

## 6. Review and close (`reviewer`)

Record baseline, target and result next to each other in the spec's `# Implementation Log` row (policy `spec-sync`). Run `python3 .agent/tools/task.py done`. Naming: branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Bug(<ID>): ...` or `Feature(<ID>): ...`.

## Definition of done

- [ ] Baseline measured and recorded before any change
- [ ] Cause found by profiling and stated as a share
- [ ] Target stated as a number with a reason
- [ ] Result measured the same way as the baseline
- [ ] Inner lane passes
