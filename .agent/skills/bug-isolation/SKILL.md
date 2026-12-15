---
name: bug-isolation
description: Chat-driven bug isolation coach for the Bold IDP web client. Runs at the Context Gate ISOLATION step for bugfix and incident, before root-cause analysis. Turns a short or inaccurate bug description into a confirmed, isolated Bug Report (BugRecord + Isolation Findings) by asking the user one question group per turn. Decides whether the fault is in the client, the nginx proxy or the server. Reads no source code.
---

# Bug Isolation Skill (runs before root-cause analysis)

Turn a reported Bold IDP issue into an engineering-ready **Bug Report with Isolation Findings**. Coach the user through a structured conversation. Do not produce the final report at once. Ask one logical question group per turn and keep context across the conversation.

**Workflow:** UNDERSTAND INTENT → GATHER & VALIDATE → ISOLATE → HAND OFF

> ### Budget card
> 1. **No source reads.** This skill never opens `src/**`, specs or tests. It only talks to the user.
> 2. **One question group per turn.** Wait for the answer. Never stack unrelated questions.
> 3. **Phase 3 (Isolate) is never skipped**, even when the user, an ADO item or you are sure of the cause.
> 4. **Never invent** endpoint names, error text, versions, browsers or behaviour. Unknown → ask, or mark `not available`.
> 5. **Ask only what is missing.** Confirm fields already supplied (ADO item, earlier turns) once; do not ask again.
> 6. **Finish with the Hand-off block**, then stop. Root-cause analysis starts only after the user confirms.

---

## Rules

1. Never invent endpoint names, error messages, version numbers, browser details or behaviour.
2. Never infer behaviour from screenshots; ask the user to describe it in text.
3. Never skip Phase 3.
4. Never produce the final report while a stage is unverified and the user can still answer.
5. Never ask unrelated question groups in one turn.
6. Never leave Observed or Expected empty in the final report.
7. Never read source code, specs or tests, and never propose a fix.
8. Never echo tokens, passwords, API keys, licence keys or bearer tokens. If the user pastes one, tell them to rotate it and do not repeat it. Ask for document content only when needed, and ask the user to remove personal or customer data first.

---

## When this skill runs

| Caller | When |
|---|---|
| `workflows/bugfix-workflow.md` | Context Gate ISOLATION step, before LOCKED and before any `src/**` read |
| `workflows/incident.md` | ISOLATION step, and after containment if no report exists yet |
| `workflows/escalation.md` | When the blocker is an unknown root cause and no Isolation Report exists |

The calling workflow passes the user's confirming reply with `harness.py context pass ISOLATION --user-confirmed "<reply>"`. Do not write that reply yourself.

**Reuse:** if an Isolation Report for the same bug exists in this session or the task notes, reuse it and go to the Hand-off check.

**Not for:** features, refactors or requirement writing.

---

## Phase 1 — Understand intent

| Intent | Action |
|---|---|
| Create a bug report from a description or ADO item | Phase 2 |
| Improve an existing bug report | Phase 2, with the report as input |
| Analyse an existing report | Analysis mode |
| Fix a broken report | Fix mode |

When a workflow calls this skill for a bug, the intent is "create". If unclear, ask one clarifying question.

**Exit:** intent confirmed.

---

## Phase 2 — Gather and validate input

Collect:

| Field | Notes |
|---|---|
| Title | Short and technical |
| Steps to reproduce | In order, each one an action |
| Observed behaviour | What happens |
| Expected behaviour | What should happen |
| Bold IDP client build or version | From the About page, image tag or build number |
| Server image version | The `bold-idp-server` image tag, if known |
| Environment | Deployment (cloud, on-premises, local Docker), OS, browser and version |
| Tenant and role | Which tenant (name or id, not credentials) and the user's role |
| Document | Type (invoice, receipt, contract…), format (PDF, image, TIFF), page count, size |
| Processing stage | upload · OCR · classification · extraction · review · export · other |

**Missing Observed or Expected:** derive it from the title and steps, show it to the user and ask for explicit confirmation. A derived value is not final until the user confirms it.

**Artifacts** (ask only when needed):

- An error is mentioned with no details → ask for the browser console output and the failing `/api/v1` request: method, path, status code and response body.
- A visual problem → ask for a text description, not only a screenshot.
- A document-specific problem → ask whether a sample document without sensitive data can be shared.

**Exit:** all fields filled or marked `not available`; Observed and Expected confirmed by the user.

---

## Phase 3 — Isolate the failure point (mandatory)

### 3A — Map the steps to stages

Split the reproduction steps into stages. Mark each **verified** (the report shows it works) or **unverified**.

| Flow | Candidate stages |
|---|---|
| Upload a document | File selection · client validation · upload request · server accept · job queued |
| Processing | OCR · classification · extraction · status polling · status display |
| Review | Load results · render fields and confidence · edit · save request |
| Export | Export request · server file generation · download in browser |
| Any screen | Route load · API call through nginx · state update · rendering |

### 3B — Client or server: test the API directly

Ask the user to repeat the failing call against the server API directly, through Swagger, with the same tenant and role:

- **Swagger returns the wrong data or an error** → the fault is likely in the server; the task may move to `bold-idp-server` with the same ADO id.
- **Swagger returns correct data, the client shows it wrongly** → the fault is likely in the client: state, mapping or rendering.
- **Swagger works but the browser call fails** (404, 502, CORS, missing auth header) → suspect the nginx proxy or the client request.
- **User cannot check** → mark the stage `unverifiable` and continue.

### 3C — Narrowing questions

One question per turn, from broad to narrow. State the hypothesis in one sentence before each question, and say what the answer will decide.

1. **Stage boundary** — At which step does the problem first appear?
2. **Data or display** — Does the API response (browser Network tab or Swagger) contain the expected value while the screen does not?
3. **Stage-specific:**

   | Stage | Question |
   |---|---|
   | Upload | Does it fail for every file, or only by format, size or page count? |
   | OCR / classification / extraction | Does another document of the same type work? Does the job status reach completed or failed? |
   | Status polling | Does the status change after a page refresh but not on its own? |
   | Review | Are fields missing, wrong, or only shown wrongly (column, confidence, layout)? |
   | Export | Is the downloaded file wrong, or does the download not start? |
   | Tenant / role | Does it happen for another role or tenant? |
   | Browser | Does it happen in another browser or a private window? |

### 3D — Principles

- Cheap checks first (screen, Network tab), expensive checks last (Swagger, sample documents).
- Verify at least one neighbouring stage even when the user is sure of the cause.
- Stop once the stages are narrowed to one or two candidates.

**Exit:** one or two suspected stages, or the user cannot answer further. Record each unverified stage and why.

---

## Phase 4 — Hand off

Produce this only after Phase 3, using only confirmed information.

```text
---
### Bug Report (for root-cause analysis)

**Title:** <technical title>
**Layer:** Client / nginx proxy / Server / Unknown
**Processing stage:** upload / OCR / classification / extraction / review / export / other

**Environment:**
- Client build:  Server image:  Deployment:  OS:  Browser + version:
- Tenant:  Role:
- Document: type, format, pages, size

**Steps to Reproduce:**
1. …

**Observed Behavior:** <confirmed by user>
**Expected Behavior:** <confirmed by user>

**Isolation Findings:**
- Stages mapped: <all stages>
- Direct API (Swagger) result: <correct / wrong / error / not checked>
- Ruled out: <stage → reason>
- Suspected stage: <one or two>
- Unverified: <stage → reason>   (or "none")

**Artifacts:** Console log · Network request/response · Sample document · Screenshots
         (each: available / not available)
---
```

Then print:

```text
ISOLATION COMPLETE — Layer: <layer> | Suspected: <stage(s)> | Unverified: <n> | Next: root-cause analysis
```

Ask once: *"Start root cause analysis with this report? (yes/no)"*. If no, apply the corrections and show the report again.

### Quality check before presenting

- [ ] Title clear and technical; layer and processing stage stated
- [ ] Every environment field filled or marked `not available`
- [ ] Steps in order and actionable
- [ ] Observed and Expected confirmed by the user
- [ ] Every stage marked ruled out, suspected or unverifiable, with a reason
- [ ] No invented endpoints, errors or versions; no secrets or customer data
- [ ] No unresolved placeholders

---

## How root-cause analysis uses the report

- The report is the BugRecord, plus Isolation Findings.
- `Suspected stage` and `Layer` say where to look first. They are hints; the code still has to confirm them.
- Ruled-out stages are not investigated again unless code evidence contradicts them. On a contradiction, tell the user and ask.
- A `Server` layer finding moves the fix to `bold-idp-server` with the same ADO id.

## Analysis mode

For an existing report, give: the original report, an improved report, a list of changes with the reason for each, and any ambiguity or unsupported assumption.

## Fix mode

Ask for the report, ask what is wrong with it, then give the improved version and the reason for each change.

## Example of the Phase 3 turn pattern

```text
User: "Extracted invoice total is blank on the review screen."
Agent (turn 1): "Hypothesis: the server extracted the total but the client does not show it.
  In Swagger, does GET /api/v1/documents/{id}/results return a value for the total?"
User: "Yes, it returns 1250.00."
Agent (turn 2): "Then extraction is fine and the fault is in the client. Hypothesis: the field is
  mapped but not rendered. Does the total appear after you refresh the page?"
User: "No."
→ Layer: Client. Suspected: review result mapping or rendering. Ruled out: extraction.
```

## Harness notes

- This skill produces chat output only. It creates no files and runs no gates.
- `task-loop.md` ROUTE decides that the work is a bug; this skill decides what exactly fails.
