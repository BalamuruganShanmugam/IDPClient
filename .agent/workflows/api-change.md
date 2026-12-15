---
id: api-change
kind: workflow
version: 1
appliesTo: [all]
invokes: [requirements-analyst, spec-writer, implementer, frontend-implementer, test-engineer, reviewer]
requires: [definition-of-done, release-readiness]
binding: [autonomy-boundary, spec-before-code, no-weakening, gate-failure-ask-user, spec-sync]
---

# api-change: the client's use of the server REST API changes

## Context Gate

Before you read any `src/**` file, open the gate and pass each step:

```bash
python3 .agent/tools/harness.py context start api-change --task <T-id>
python3 .agent/tools/harness.py context pass <GATE> --task <T-id> --evidence "..."
python3 .agent/tools/harness.py context check --task <T-id>   # must print CONTEXT READY
```

Pass ORIENT, ROUTE, REQUIREMENT, SPEC (one leaf-v3 spec under `openspec/specs/`, found through `openspec/specs/INDEX.md`), SCOPE and LOCKED, in that order.

## How the client reaches the API

The client calls the server REST API under `/api/v1` on the same origin. nginx in the client image proxies those calls to the server. The contract is owned by the `bold-idp-server` repository, so a contract change spans both repositories.

## 1. Classify the change (`requirements-analyst`)

| Class | Meaning | Path |
|---|---|---|
| Additive | New optional field, endpoint or query parameter; existing calls still work | Proceed |
| Behavioural | Same shape, different meaning (status, paging, defaults) | Park for the user |
| Breaking | Removed or renamed endpoint, field, route or status code | Park for the user |

Behavioural changes are the riskiest because no compiler flags them. Say so in the analysis.

## 2. Park breaking and behavioural changes

Write the change, its class, affected screens and calls, your recommendation and the alternatives to `.agent/DECISIONS-REQUIRED.md`, then ask the user. Removals and renames need user approval (policy `autonomy-boundary`). Mark the task blocked until the user answers.

## 3. Coordinate with the server

- Use the same ADO id in both repositories: branch `IDP-<ID>`, commit `<ID>: <summary>`.
- The server change lands first. The client must not call an endpoint or field that the deployed server does not serve.
- Link the client PR and the server PR to each other in both PR bodies.

## 4. Spec, then code (`spec-writer`, then `implementer` or `frontend-implementer`)

Update the openspec spec with the new request and response shapes before code. Update the client API types and calls, and handle the old shape during rollout when the server supports both. `test-engineer` adds tests for the new shape and for error responses.

## 5. Verify

```bash
python3 .agent/tools/harness.py gate run --lane inner --task <T-id>
python3 .agent/tools/harness.py gate run --lane all --scope full --task <T-id>
```

Full verification adds outer-lane 08-docker-build and 09-image-smoke, which exercise the nginx proxy. If any gate fails or is NOT RUN, stop and ask the user "fix or skip?" (policy `gate-failure-ask-user`).

## 6. Review and close (`reviewer`)

Add the `# Implementation Log` row to the spec (policy `spec-sync`), then run `python3 .agent/tools/task.py done`. PR title: `Feature(<ID>): ...` or `Bug(<ID>): ...`.

## Definition of done

- [ ] Change classified; behavioural changes flagged
- [ ] Breaking or behavioural change approved by the user
- [ ] Server PR merged or ready first; both PRs link each other
- [ ] Spec updated before code; Implementation Log row added
- [ ] Inner lane and full verification pass
