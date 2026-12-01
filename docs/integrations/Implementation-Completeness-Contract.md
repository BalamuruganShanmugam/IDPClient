# Bold IDP — Integrations Implementation Completeness Contract

- **Document ID:** REQ-INTEGRATIONS-001-ICC
- **Version:** 1.0
- **Status:** Draft Baseline
- **Audience:** a coding assistant or engineer implementing any Integrations package, on the server (`bold-idp-server`) or the client (`bold-idp`)
- **Purpose:** state what "complete and flawless" means in terms a tool can measure, so a package is either finished or it is not. This document adds no feature; it constrains how the features in [REQ-INTEGRATIONS-001-Requirements.md](REQ-INTEGRATIONS-001-Requirements.md) and [Integrations-API-Contract.md](Integrations-API-Contract.md) are built and proved.

Honest limit: no document can guarantee a defect-free implementation. This one guarantees that every requirement has a stated, tool-checkable proof, that ambiguity stops work instead of being guessed, and that the proof is recorded as real output (`TF-08`). Tools available in this client repository today are `tsc -b` (type check and build), `vite build` and `vitest` with Testing Library, `jsdom` and `msw`. There is no linter, no accessibility test library and no browser-automation runner in `package.json`; where a criterion needs one it is marked **needs tooling decision** in §4 rather than silently dropped.

---

## 1. Reading order and gates (every task)

1. `AGENTS.md` → run the Context Gate (`python .agent/tools/harness.py context start feature --task <T-id>` and the follow-up `pass` / `check` calls). Do not open `src/**`, install dependencies or build until `CONTEXT READY`.
2. [Integrations-Reconciliation-Register.md](Integrations-Reconciliation-Register.md) §3 — note any open decision that affects the task, and use its **default**.
3. [Integrations-API-Contract.md](Integrations-API-Contract.md) — the sections the package cites.
4. [Integrations-Connector-Config-Schemas.md](Integrations-Connector-Config-Schemas.md) — for any connector.
5. The package document (`CLIENTPKG-0xx` or `WP-01x`) and the task card.
6. One task per branch and pull request (`TF-01`). Naming per the Naming & PR Standard; `<ID>` is the tracking id digits.

**Stop conditions.** The implementer stops and records a decision in `.agent/DECISIONS-REQUIRED.md` (not a guess in code) when: the contract and a package disagree; a DTO member, status, route, error code, copy string or default is needed and not defined; a requirement needs a dependency that is not installed; a gate fails (*Gate failure → ask the user*, `AGENTS.md` rule 11). Never weaken a gate to pass (rule 2). `NOT RUN` is never `PASS` (rule 3).

---

## 2. Specification quality bar (what every package document must contain)

A package that lacks any row is not ready for implementation and is a specification defect.

| # | Must contain | Applies to |
|---|---|---|
| S-01 | Objective, In and Out scope (`TF-05`), numbered functional requirements | all |
| S-02 | Every route used, with method, path, permission, request body, response body (by contract section) and every status code the caller must handle | all |
| S-03 | TypeScript or C# shapes that match the contract member for member (names, nullability, enums) | all |
| S-04 | A state matrix: loading, empty, error, success, partial, forbidden, timeout, each with exact visible text and recovery action | UI |
| S-05 | Form fields with type, required, default, validation rule, error text and where it shows; dirty-state behaviour | UI |
| S-06 | Accessibility: roles, names, keyboard map, focus order and focus return, live-region announcements | UI |
| S-07 | Responsive behaviour at ≥ 1024 px and below | UI |
| S-08 | Exact copy table; reason-code to sentence map | UI |
| S-09 | Test IDs and the test plan, each test stating the behaviour it proves | all |
| S-10 | Security model: authorization per route/control, tenant scoping, secret handling, what must never be logged or stored | all |
| S-11 | Audit events emitted, from the contract catalogue | server |
| S-12 | Acceptance criteria, each observable by a test or tool (`TF-02`); human-only judgements moved to a named review step (`TF-03`) | all |
| S-13 | Dependencies and risks with mitigations | all |

---

## 3. Package completion conditions

A package is complete only when **every** condition holds and the evidence is recorded in the task card (`TF-08`).

### 3.1 Contract conformance (client and server)

| # | Condition | Proof |
|---|---|---|
| C-01 | Every route in the package exists with the contract's method, path, permission, request and response shape, status codes and error codes | Server: route test per row of the route table. Client: a typed API function per route; MSW-backed test per function asserting method, path, headers, body and the parsed result |
| C-02 | Every enum value in contract §2 is handled; an unknown enum value renders a neutral fallback and never crashes | Client test feeding an unknown `state`, `health.status`, `status`, `outcome` and `reason` |
| C-03 | Unknown members in server requests are rejected with `400 INT-VALIDATION` (contract C-09); unknown members in server responses are ignored by the client | Server test; client test |
| C-04 | The OpenAPI document regenerates and contains every new route and DTO | Server build output diff recorded; client **contract-drift check** compares its typed models with the published OpenAPI schema member names (**needs tooling decision**: generate types from OpenAPI, or a vitest check reading a checked-in copy) |
| C-05 | No existing contract changed (`NFR-12`) | Server: existing suite green; upload route golden test unchanged. Client: existing tests green, no edit to an existing public type except additive members |
| C-06 | Paging, sorting, filtering follow contract §1.2 exactly; `pageSize` > 100 and unknown `sort` are 400 | Server tests; client sends only documented params |

### 3.2 Security

| # | Condition | Proof |
|---|---|---|
| X-01 | No read route returns a secret, token, link URL, signing key or private key; only masked fingerprints | Server: serialization test over every read DTO scanning for forbidden member names and for the test secret value; Client: tests below |
| X-02 | Cross-tenant access returns `404` on every route | Server: two-tenant test per route family |
| X-03 | Missing permission is `403` per route; missing authentication is `401` (needs `TEN-07` landed first) | Server: per-route auth test matrix |
| X-04 | One-time secrets (API client secret, link URL/token, environment-variable value) are shown once and absent afterwards | Client: render, dismiss, then assert the value is absent from the DOM, from `queryClient.getQueryCache()` / mutation cache, from `localStorage`, `sessionStorage` and from `console` output captured during the test |
| X-05 | No secret in logs, audit records, delivery records, job payloads, error messages | Server: log-capture test with a sentinel secret; audit record assertion |
| X-06 | SSRF guard, archive limits, CSV neutralisation, public upload controls (`GAP-SEC-01…05`) | Server unit tests with the specific hostile inputs (private/metadata IPs, DNS rebinding stub, redirect, zip bomb, `..` entries, `=cmd()` cells, replayed/expired/exhausted token) |
| X-07 | Dependency vulnerability scan has no high or critical finding for any new package (`GAP-SEC-09`) | Scan output recorded; `NOT RUN` if the scanner is unavailable, and the task then stays open |

### 3.3 UI correctness (client)

| # | Condition | Proof |
|---|---|---|
| U-01 | Every cell of every state matrix is implemented | One test per matrix row asserting the exact text (from the copy table) and the recovery control |
| U-02 | Every form validation and server field-error mapping works; a server `errors[].field` is shown on that field | Component tests with MSW returning 400 with `field` values |
| U-03 | Version conflict (`409 INT-VERSION-CONFLICT`), name conflict, test-required, rate-limit and forbidden responses each produce the specified message and keep user input | MSW tests per code |
| U-04 | Destructive actions need a confirmation naming the resource (`UI-09`); cancel changes nothing | Tests asserting no request is sent on cancel |
| U-05 | Permissions: each control is visible exactly when the contract §1.4 table says | Test rendering with each permission subset |
| U-06 | Keyboard: every interactive element reachable and operable; tab bar arrow-key navigation; dialogs trap and return focus; Esc closes where specified | Testing Library `userEvent.keyboard` tests; focus assertions |
| U-07 | Accessible names, roles and states are present (`role="tablist"`, `aria-selected`, dialog `aria-labelledby`, table headers, live regions for async results) | Queries by role and name in tests; **automated rule checking needs tooling decision** (a library such as `jest-axe` is not installed) |
| U-08 | Light and dark themes render from tokens only; no new hex literal in the diff | Diff check: `git diff` contains no new `#rrggbb` outside the token files (script or reviewed step); visual check is a named human step (`TF-03`) |
| U-09 | Layout holds at 1024 px with no horizontal scroll of the card grid; defined behaviour below | Human review step with a recorded viewport; jsdom cannot prove layout |
| U-10 | The schema-driven form renders every connector's schema from the catalogue fixture without connector-specific code | A test that iterates all 16 catalogue fixtures and fills and submits each form |
| U-11 | No `any`, no `@ts-ignore`, no mock data in shipped code, no console output in production paths | `tsc -b` clean; repository search recorded |
| U-12 | `tsc -b && vite build` succeeds | Command output recorded |
| U-13 | `vitest run` passes with the new tests | Pass/fail counts recorded |

### 3.4 Server behaviour

| # | Condition | Proof |
|---|---|---|
| B-01 | Every requirement ID mapped to the task passes its test (traceability table in the WP) | Test names contain the requirement ID so a search proves coverage |
| B-02 | State machines in contract §2 reject illegal transitions with `409 INT-STATE-INVALID` | Table-driven transition tests |
| B-03 | Idempotency: re-ingest creates no duplicate; re-delivery with the same key sends once or is deduplicated downstream; keys match contract §7.3 | Integration tests with a recording fake target |
| B-04 | Retry schedule matches the contract formula; dead-letter and manual retry work; a permanent failure is not retried | Deterministic-clock tests |
| B-05 | A failing connector never blocks or corrupts the core pipeline (`G8`, `SRC-C08`, `DST-C10`) | Fault-injection test: connector throws, document states unchanged |
| B-06 | Audit event written for every action in contract §9.2 with the right actor, target, outcome and redacted changes | Test per action |
| B-07 | Architecture tests pass, including the domain vendor ban extended with `AWSSDK` before T-208 | `dotnet test tests/BoldIdp.ArchitectureTests` |
| B-08 | Performance targets `NFR-01…04` | Load-test output recorded in the Hardening wave; earlier tasks record `NOT RUN` for these |

---

## 4. Open tooling decisions that block full automation

| # | Need | Gap | Default until decided |
|---|---|---|---|
| TD-01 | Automated accessibility checks | No axe-style library in `package.json` | Role/name/keyboard tests with Testing Library; the remaining checks are a named human review step. Adding a dev dependency needs approval |
| TD-02 | API drift check | No OpenAPI tooling in the client | Hand-written typed models plus MSW fixtures copied from contract examples; revisit when the server publishes OpenAPI |
| TD-03 | QR code for mobile links | No QR library installed | Show the link and a copy control; QR is optional and needs a dependency decision (`CLIENTPKG-013`) |
| TD-04 | Visual regression, light and dark | No browser runner | Named human review step with screenshots attached to the PR |
| TD-05 | Lint and format gate | No linter in `package.json` | `tsc -b` is the only static gate; do not add formatting sweeps (`AGENTS.md` rule 6) |

Each row is a decision for the user. Until then the default holds and the package records the affected criterion as a human review step, never as passed.

---

## 5. Traceability rule

Every package document ends with a traceability table: **requirement ID → implementing task → test file and test name**. A requirement ID with no test is an open defect of the package. The server WPs carry the table for `SRC-*`, `DST-*`, `CFG-*`, `TEN-*`, `REL-*`, `PIPE-*`, `NFR-*` and `GAP-SEC-*`; the client packages carry it for `UI-*`, `IC-*` and the client-side parts of the same IDs.

## 6. Spec-defect protocol

If an implementer finds a gap, conflict or ambiguity in any Integrations document:

1. Stop work on that point; continue unblocked work (`AGENTS.md`: park the decision).
2. Add a row to `.agent/DECISIONS-REQUIRED.md` with the document, section and exactly one question, and propose the default.
3. Do not change the contract in a feature PR. A contract change is its own task and its own PR (`AGENTS.md` rule 4, public-API-stability).
4. Record the point in the task card Log.

## 7. Review cadence

After the framework wave and after each vertical slice, run an independent document-and-contract review (`ce-doc-review`) against the contract and the implemented routes before the next wave starts. Findings that change a contract go through §6.
