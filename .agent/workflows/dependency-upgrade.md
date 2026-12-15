---
id: dependency-upgrade
kind: workflow
version: 1
appliesTo: [all]
invokes: [implementer, test-engineer, security-auditor, reviewer]
requires: [definition-of-done, security-review, release-readiness]
binding: [autonomy-boundary, no-weakening, gate-failure-ask-user, spec-sync]
---

# dependency-upgrade: change a package or base image version

## Context Gate

Before you read any `src/**` file, open the gate and pass each step:

```bash
python3 .agent/tools/harness.py context start dependency-upgrade --task <T-id>
python3 .agent/tools/harness.py context pass <GATE> --task <T-id> --evidence "..."
python3 .agent/tools/harness.py context check --task <T-id>   # must print CONTEXT READY
```

Pass ORIENT, ROUTE, REQUIREMENT, SPEC (one leaf-v3 spec under `openspec/specs/`, found through `openspec/specs/INDEX.md`), SCOPE and LOCKED, in that order.

## 1. Classify the upgrade

| Class | Response |
|---|---|
| Security patch | Do first; usually mechanical |
| Routine patch or minor | Group several in one task |
| Major version | Its own task, with a migration plan |
| React, Vite or TypeScript major | Its own task; tell the user it is a project event |
| New dependency | Ask the user first (policy `autonomy-boundary`) |
| Dockerfile base image (`node:22-alpine`, `nginx:1.27-alpine`) | Needs the user's approval before the change |

For a new dependency, give the user its purpose, why existing code or packages cannot do it, its licence, maintenance activity and size.

## 2. Read the changelog

Read the release notes for every version between the current and the target, not just the target. Record breaking changes that affect this client in the task log. Inferring a migration from the new API misses behaviour changes.

## 3. Upgrade

- All `@syncfusion/*` packages stay on one matching version. A partial upgrade causes errors that look like application bugs. Do not change how the Syncfusion licence key is supplied.
- One package, or one matched set, per commit, with `package-lock.json` in the same commit.
- `security-auditor` checks `npm audit` output for new advisories.

## 4. Verify the whole client

A dependency can affect any code path, so run full verification, including the Docker gates:

```bash
python3 .agent/tools/harness.py gate run --lane inner --task <T-id>
python3 .agent/tools/harness.py gate run --lane all --scope full --task <T-id>
```

The inner lane runs 00-install to 07-harness-verify, including 05-syncfusion-license and 06-syncfusion-banner. Full verification adds 08-docker-build and 09-image-smoke. If any gate fails or is NOT RUN, stop and ask the user "fix or skip?" (policy `gate-failure-ask-user`).

Also check for new deprecation warnings and for bundle size growth in the `vite build` output.

## 5. Close

Add the spec `# Implementation Log` row (policy `spec-sync`) and run `python3 .agent/tools/task.py done`. Naming: branch `IDP-<ID>`, commit `<ID>: <summary>`, PR title `Feature(<ID>): ...` or `Bug(<ID>): ...`.

## Definition of done

- [ ] Changelogs read for every version in between; breaking changes recorded
- [ ] `@syncfusion/*` packages on one version
- [ ] Base image and new dependency changes approved by the user
- [ ] No new `npm audit` advisories
- [ ] Inner lane and full verification pass, including Docker gates
