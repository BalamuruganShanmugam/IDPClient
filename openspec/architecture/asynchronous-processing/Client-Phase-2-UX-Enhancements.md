# Client Integration - Phase 2
## Enterprise IDP Asynchronous Processing Client Experience Enhancement

---

# Governance Header

```text
Specification:       Client-Phase-2-UX-Enhancements (S-003A family, Phase 2)
Module Owner:        Processing
Specification Owner: Processing
Roadmap Phase:      Processing lifecycle, after S-003A Phase 1
Depends On:         S-003A-Client-Integration-Phase1 (implemented)
Consumed By:        S-003R (Repository), S-004R (Review) - as shared components only
Forward References: S-003B Schema Foundation, S-004 Review Workflow (not dependencies)
```

---

# Objective

Enhance the asynchronous processing experience introduced in Phase 1 with:

```text
Failure Handling

Progress Visualization

Reusable Lifecycle Components

Workspace Auto Transition

Improved Upload Experience

Accessibility Compliance

Design Token Standardization
```

---

# Ownership Boundary

## S-003A (this specification) owns ONLY

```text
ProcessingFailedView

FailureSummaryCard

ProcessingErrorPanel

ProgressBar

ProgressSummary

StatusBadge

LifecycleIndicator

Workspace Polling

Automatic Workspace Transition

Upload Success Experience

Processing Lifecycle Visualization
```

## Owned elsewhere

> Repository rendering, layout, columns, navigation and responsiveness are owned by
> S-003R Repository Experience.

> Review experience ownership belongs to S-004R Review Experience.

This specification must not define repository grid layout, columns, column widths,
row navigation, repository wireframes or repository responsive layouts, and must not
define review-workspace behavior (including any read-only workspace).

S-003R and S-004R consume the components in this specification; they do not redefine them.

---

# Business Context

Phase 1 delivered upload lifecycle awareness, status APIs, polling, repository status
display and review-workspace lifecycle validation. Phase 2 standardizes the visual and
interaction layer of those capabilities.

---

# Scope

```text
Failed State Experience

Progress Components

Lifecycle Components

Workspace Polling and Automatic Transition

Upload Success Experience

Shared Responsive Rules for Owned Components

Design Tokens

Accessibility Standards
```

---

# Out of Scope

```text
Repository Grid, Columns, Navigation, Wireframes (S-003R)

Read-Only Workspace and any Review Experience (S-004R)

Review Workflow, Approve, Reject, Save Draft, Review Assignment

Schema Management

Decision Engine

Audit Timeline

Retry Processing
```

---

# UX Goals

Users must understand, without opening the document: status, current stage, progress,
failure cause, review readiness and the available navigation path.

---

# Lifecycle And Progress Mapping

## Complete Stage Mapping

| currentStage (backend) | Business status | Progress |
|---|---|---|
| Queued | Queued | 0% |
| ClassificationProcessing | Processing | 50% |
| ExtractionProcessing | Processing | 75% |
| ExtractionCompleted | ReviewRequired | 100% |

## Rules

1. Use backend `progress` whenever present. The table above is the fallback when it is absent.
2. There is exactly one 100% state: `currentStage = ExtractionCompleted`. `ReviewRequired`
   is the business status that accompanies it; it is not a separate stage.
3. `Approved` and `Completed` documents keep `currentStage = ExtractionCompleted` and 100%.
   They do not introduce another 100% stage.
4. `Failed` documents keep the last reported `currentStage` and `progress`; the bar is
   rendered in the danger state and is never shown as 100%.
5. Progress never decreases in the UI. A lower value received while status is Queued or
   Processing is ignored.
6. Stage names come from the backend `currentStage`. They are not hardcoded; the table
   only supplies display labels (for example `ClassificationProcessing` -> "Classification Processing").

---

# Step 12 - Failed State Handling

## Objective

Provide a dedicated experience for failed document processing.

## Components

```text
ProcessingFailedView   (page-level view)

FailureSummaryCard     (document name, status, reason, last updated)

ProcessingErrorPanel   (failure code and guidance text)
```

## Display

Heading: `Document Processing Failed`

```text
Document Name
Current Status
Current Stage
Failure Reason
Failure Code
Last Updated
```

Example:

```text
Document Processing Failed

Reason:
Extraction process failed.

Please contact administrator.
```

## Failure Contract (client requirements)

The client retrieves failure information from the existing status endpoint:

```http
GET /api/v1/documents/{documentId}/status
```

Required fields when `status = Failed`:

| Field | Type | Required | Client use |
|---|---|---|---|
| status | string | yes | Must equal `Failed` |
| currentStage | string | yes | Stage at which processing failed |
| failureReason | string | yes | Human-readable text shown in FailureSummaryCard |
| failureCode | string | yes | Shown in ProcessingErrorPanel; used for failure state mapping |
| lastUpdatedUtc | ISO-8601 UTC | yes | Shown as "Last Updated", rendered in local time |
| progress | number | no | Last progress, shown on the danger-state bar |

Example:

```json
{
  "documentId": "a6ddab0d-7cb8-4fe5-bccc-66160d3a82d5",
  "status": "Failed",
  "currentStage": "ExtractionProcessing",
  "progress": 75,
  "failureCode": "EXTRACTION_FAILED",
  "failureReason": "Extraction process failed.",
  "lastUpdatedUtc": "2026-10-20T10:15:30Z"
}
```

Rules:

```text
No new endpoint is introduced. FailureReason, FailureCode and LastUpdated are read
from the status response used by useDocumentStatusQuery.

If failureReason is missing, display: "Document processing failed. Please contact administrator."

If failureCode is missing, omit the code line (do not display "undefined").

failureReason is rendered as plain text, never as HTML.
```

Dependency note: `failureReason`, `failureCode` and `lastUpdatedUtc` on the status
response are a server contract requirement. The client must tolerate their absence
using the fallbacks above.

## Failure State Mapping

The UI failure state is derived from `failureCode` (primary) and `currentStage` (secondary).

| UI failure state | Backend condition | Display title |
|---|---|---|
| Classification Failure | `failureCode = CLASSIFICATION_FAILED`, or status Failed and currentStage `ClassificationProcessing` | Classification failed |
| Extraction Failure | `failureCode = EXTRACTION_FAILED`, or status Failed and currentStage `ExtractionProcessing` | Extraction failed |
| Document Loading Failure | `failureCode = DOCUMENT_LOAD_FAILED`, or the document content request fails for a document that is not Failed | Document could not be loaded |
| Background Processing Failure | status Failed with any other / unknown `failureCode` | Background processing failed |
| Processing Timeout | `failureCode = PROCESSING_TIMEOUT` | Processing timed out |

Evaluation order: `failureCode` match first, then `currentStage` match, then Background
Processing Failure as the default. Codes are matched case-insensitively.

## Failed Document Route

```text
Route:  /documents/:documentId/review   (the existing document workspace route)

View:   ProcessingFailedView
```

Behavior:

1. Opening a Failed document from any entry point (including repository row navigation,
   which is owned by S-003R) lands on the route above.
2. The route resolves the document lifecycle first. When `status = Failed` it renders
   ProcessingFailedView, composed of FailureSummaryCard and ProcessingErrorPanel.
   ProcessingFailedView is the Failed-status rendering of the Phase 1 processing screen;
   it replaces that view for Failed documents and does not add a new route.
3. The view must not load the PDF viewer, extraction fields or any review component, and
   must not issue the workspace or document-content requests.
4. Polling is not started for Failed documents.
5. Primary action: `Back To Repository`, navigating to the repository route.

## Retry Processing (Future)

Standard chosen: **no Retry button is displayed in Phase 2.**

```text
Retry Processing is not implemented in Phase 2.

No Retry control (enabled or disabled) is rendered.

A later specification will introduce Retry together with its backend contract.
```

## Acceptance Criteria

```text
AC-12.1  Given a status response with status=Failed, the page shows the heading
         "Document Processing Failed", the document name, failureReason, failureCode
         and lastUpdatedUtc.

AC-12.2  For a Failed document, zero requests are made to the review-workspace and
         document-content endpoints (verified by test).

AC-12.3  For each row of the Failure State Mapping table, a test asserts the expected
         title for the given failureCode / currentStage input.

AC-12.4  With failureReason absent, the fallback text is shown and no "undefined" or
         "null" text appears.

AC-12.5  The only action rendered is "Back To Repository"; no element with the text
         "Retry" exists.

AC-12.6  At widths 360px, 768px and 1200px, FailureSummaryCard has no horizontal scroll.
```

---

# Step 13 - Processing Progress Components

## Objective

Provide standardized progress visualization.

## Components

```text
ProgressBar

ProgressSummary
```

## Usage

```text
Upload Success Screen

Processing Screen / Workspace

Any consumer such as the Repository (S-003R) and future dashboards
```

## ProgressBar Standards

```text
Height:          8px
Border radius:   999px
Width:           100% of container
Values:          0-100, integer, clamped
```

## Progress Rendering Standard

Progress is always rendered on three separate lines:

```text
Line 1:  Progress Bar
Line 2:  Percentage
Line 3:  Current Stage
```

Correct:

```text
████████████░░░░░░░░░

75%

Extraction Processing
```

Incorrect (never used anywhere, including wireframes):

```text
████████████░░░░░░░░░ 75% Extraction Processing
```

## ProgressSummary

Displays: Current Status, Current Stage, Progress, Last Updated.

```text
Status:
Processing

Stage:
Extraction Processing

Progress:
75%

Last Updated:
10:15:30
```

## Animation Standards

```text
Fill transition property:   width
Fill transition duration:   300ms
Easing:                     ease-out
Initial render:             no animation (renders at the current value)
Data update frequency:      driven by polling, at most one value per 5000ms
Progress text update:       immediate, no counting animation
Reduced motion:             when prefers-reduced-motion: reduce, duration is 0ms
```

## Acceptance Criteria

```text
AC-13.1  ProgressBar renders an element 8px high with a 999px radius and 100% width.

AC-13.2  For input progress 0, 50, 75 and 100, the rendered fill width is 0%, 50%,
         75% and 100%; values below 0 or above 100 are clamped.

AC-13.3  Percentage and Current Stage are rendered in separate elements from the bar
         and from each other (three distinct elements in DOM order).

AC-13.4  The fill has a 300ms width transition; with prefers-reduced-motion it has none.

AC-13.5  The bar exposes role="progressbar" with aria-valuemin=0, aria-valuemax=100 and
         aria-valuenow equal to the displayed value.

AC-13.6  ProgressSummary shows all four fields for every status in the lifecycle model.
```

---

# Step 14 - Lifecycle Components

## Objective

Create reusable lifecycle components shared across modules.

## StatusBadge

Supported states: Queued, Processing, ReviewRequired, Approved, Completed, Failed.

| State | Label | Color | Non-color indicator |
|---|---|---|---|
| Queued | Queued | Gray | clock icon |
| Processing | Processing | Blue | spinner icon |
| ReviewRequired | Needs Review | Orange | ⚠ |
| Approved | Approved | Green | ✔ |
| Completed | Completed | Green | ✔ |
| Failed | Failed | Red | ✖ |

Colors must meet WCAG AA contrast (4.5:1 for badge text).

## LifecycleIndicator

Visualizes position in the lifecycle:

```text
Queued
↓
Processing
↓
Needs Review
```

Each step has a state of completed, active, pending or failed. The failed state marks
the step at which processing failed.

Consumers: any module. S-003R and S-004R may embed the component but do not redefine it.

## Acceptance Criteria

```text
AC-14.1  StatusBadge renders the label, color class and non-color indicator in the
         table above for all six states (parameterised test).

AC-14.2  LifecycleIndicator marks exactly one step active for Queued, Processing and
         ReviewRequired inputs, and marks the failing step failed for Failed input.

AC-14.3  StatusBadge and LifecycleIndicator are each implemented once and imported by
         every consumer; no duplicate badge implementation is added by S-003A work.

AC-14.4  Badge text contrast is at least 4.5:1 (checked against design tokens).
```

---

# Repository Rendering (Referenced Only)

> Repository rendering, layout, columns, navigation and responsiveness are owned by
> S-003R Repository Experience.

S-003A only supplies the shared components (StatusBadge, ProgressBar, LifecycleIndicator)
that S-003R may use.

---

# Step 15 - Workspace Polling And Automatic Transition

## Objective

Automatically transition the workspace when processing completes.

## Polling Rules

```text
Interval:   5000ms (default)
Poll while: Queued, Processing
Stop when:  ReviewRequired, Approved, Completed, Failed
```

## Polling Failure Handling

When a status request fails while polling:

```text
1. Keep showing the last known status; do not clear the screen.
2. Retry with exponential backoff.
3. After retries are exhausted, stop automatic polling and show the error notification.
4. A manual "Refresh" control restarts polling and resets the backoff.
```

Retry strategy:

```text
Initial delay:       5000ms
Multiplier:          2
Delays:              5s, 10s, 20s, 40s
Maximum delay:       60s
Maximum retries:     4 consecutive failures
Reset:               one successful response resets the counter and the 5s interval
```

Error notification:

```text
After the 1st failure:      no notification (silent retry)
After the 3rd failure:      inline, non-blocking warning
                            "Unable to refresh status. Retrying..." (role="status")
After retries exhausted:    inline error with a Refresh button
                            "Unable to refresh status." (role="alert")
HTTP 401/403/404:           no retry; show the error immediately
Notification clears:        automatically on the next successful response
```

## Hidden Tab Behavior

```text
Tab hidden (document.visibilityState = "hidden"):
  - Suspend polling: no new status requests; pending retry timers are cancelled.
  - An in-flight request may complete and its result is applied.

Tab restored (visibilityState = "visible"):
  - Immediately issue one status request (do not wait for the next interval).
  - Resume the 5000ms interval if the document is still Queued or Processing.
  - Reset the backoff counter.
  - Apply the response to synchronize UI state: status, stage, progress and, if the
    status is now ReviewRequired, trigger the automatic transition.
  - If the document reached a terminal state while hidden, the UI shows it at once
    with no intermediate states replayed.
```

## Automatic Transition

```text
Processing screen
↓ status becomes ReviewRequired
Load PDF Viewer, Load Extraction Data, Activate Review Layout
```

No manual refresh, workspace reopen or page reload may be required. A transition to
`Failed` renders ProcessingFailedView with no reload.

Review layout contents after transition are owned by S-004R / the review workspace;
this specification defines only the trigger and the no-reload guarantee.

## Acceptance Criteria

```text
AC-15.1  With status Queued or Processing, one request is made every 5000ms
         (fake-timer test); none after a terminal status.

AC-15.2  A response of ReviewRequired triggers the transition without navigation or
         reload, and the viewer/workspace requests start only after that response.

AC-15.3  After 4 consecutive failures the request delays are 5s, 10s, 20s, 40s, then
         polling stops and the "Unable to refresh status." alert with Refresh appears.

AC-15.4  One successful response clears the notification and resets the delay to 5s.

AC-15.5  When visibility becomes hidden, no requests are made over a 30s fake-timer
         window; when it becomes visible, one request is made within 100ms.

AC-15.6  A response of Failed ends polling and renders ProcessingFailedView.
```

---

# Step 16 - Upload Success Experience

## Objective

Provide an enterprise-grade asynchronous upload completion experience.

## Flow

```text
Upload
↓
Upload Success
↓
Processing Started
↓
Repository Monitoring (owned by S-003R)
↓
Needs Review
↓
Review Workspace (owned by S-004R)
```

## Upload Success Screen

Heading: `Document Uploaded Successfully`

Shows: Document Name, Status, Current Stage, Progress (using ProgressBar, three-line standard).

Actions:

```text
Primary:    Go To Repository
Secondary:  Upload Another Document (resets the upload form)
```

## Processing Lifecycle Visualization

Displays three steps: Classification, Extraction, Review Preparation. The current step
is determined by `currentStage` from the backend; stage names are not hardcoded.

| currentStage | Active step |
|---|---|
| Queued | none (all pending) |
| ClassificationProcessing | Classification |
| ExtractionProcessing | Extraction |
| ExtractionCompleted | Review Preparation (completed) |

## Acceptance Criteria

```text
AC-16.1  After a successful upload response, the screen shows the heading, document
         name, status, stage and progress, and the route does not change to a review route.

AC-16.2  "Go To Repository" navigates to the repository route.

AC-16.3  "Upload Another Document" returns the form to its initial empty state.

AC-16.4  For each row of the table above, the correct visualization step is active.
```

---

# Shared Responsive Design Standards

Applies to components owned by this specification only: ProcessingFailedView,
FailureSummaryCard, ProcessingErrorPanel, ProgressBar, ProgressSummary, StatusBadge,
LifecycleIndicator and the Upload Success screen.

```text
Desktop:  1200px+
Tablet:   768px - 1199px
Mobile:   below 768px
```

Requirements:

```text
No horizontal scrolling at 360px, 768px or 1200px.

Touch targets (buttons) are at least 44px x 44px on mobile.

LifecycleIndicator may stack vertically on mobile.
```

---

# Design System Tokens

## Spacing

```text
space-1 = 4px   space-2 = 8px   space-3 = 12px  space-4 = 16px  space-5 = 20px
space-6 = 24px  space-8 = 32px  space-10 = 40px space-12 = 48px
```

## Typography

```text
Page Heading        24px / 600
Section Heading     20px / 600
Card Title          16px / 600
Body Text           14px / 400
Caption             12px / 400
Status Badge        12px / 600
Progress Percentage 14px / 600
```

---

# Accessibility Standards

Baseline: WCAG 2.1 AA.

## Keyboard Navigation

```text
All interactive owned components are reachable with Tab in visual order.
Buttons activate with Enter and Space.
No keyboard traps; no positive tabindex.
```

## Focus Management

```text
Visible focus indicator on every interactive element (at least 3:1 contrast).
When the processing screen is replaced by ProcessingFailedView, focus moves to its heading
(heading has tabindex="-1").
When the automatic transition to the review layout occurs, focus moves to the main
region heading of the new view, and is not left on a removed element.
After Upload Another Document, focus moves to the first form control.
```

## Accessible Row Selection And Row Click Navigation

Row rendering and navigation are owned by S-003R. S-003A requires that S-003A components
placed in a row do not interfere with it:

```text
StatusBadge, ProgressBar and LifecycleIndicator are non-interactive (no focusable
elements, no click handlers), so they never block row activation.

They expose their value as text (not only color) so row-level accessible names that
include status and progress can be built by S-003R.
```

## Screen Reader Announcements

```text
Status changes during polling:   announced in a polite live region (aria-live="polite"),
                                 e.g. "Status: Processing, Extraction Processing, 75 percent."
                                 Announced only when status or stage changes, not on every poll.

Failed state:                    assertive live region (role="alert"):
                                 "Document processing failed. {failureReason}"

Transition to review:            polite: "Document is ready for review."

Polling error:                   per Polling Failure Handling (role="status" warning,
                                 role="alert" when retries are exhausted).
```

## Progress Updates

```text
ProgressBar uses role="progressbar" with aria-valuenow/min/max and an aria-label
"Processing progress".
Progress value changes are not announced individually; only stage/status changes are
announced (above).
```

## Color Independence

Status is never conveyed by color alone (see StatusBadge indicators).

## Acceptance Criteria

```text
AC-A.1  An automated axe check reports zero violations on ProcessingFailedView,
        Upload Success screen, ProgressSummary and LifecycleIndicator.

AC-A.2  A keyboard-only test completes "Go To Repository" and "Back To Repository".

AC-A.3  Focus is on the failure heading after a Processing -> Failed render.

AC-A.4  A status change from Processing to ReviewRequired produces exactly one live
        region announcement; unchanged polls produce none.

AC-A.5  The Failed render produces one role="alert" announcement containing failureReason.
```

---

# Testing Requirements

```text
Unit tests:       stage/progress mapping, failure state mapping, backoff schedule,
                  StatusBadge states, ProgressBar clamping.
Component tests:  ProcessingFailedView, ProgressBar/ProgressSummary, LifecycleIndicator,
                  Upload Success screen.
Hook tests:       polling interval, stop on terminal states, backoff, hidden-tab
                  suspend/resume (fake timers).
Accessibility:    axe checks listed in AC-A.1.
```

---

# Acceptance Criteria (Specification Level)

The specification is complete when every criterion below is verified by an automated test
or an explicit inspection recorded in the evidence report:

```text
✅ AC-12.1 - AC-12.6   Failed state
✅ AC-13.1 - AC-13.6   Progress components
✅ AC-14.1 - AC-14.4   Lifecycle components
✅ AC-15.1 - AC-15.6   Polling, hidden tab, automatic transition
✅ AC-16.1 - AC-16.4   Upload success experience
✅ AC-A.1  - AC-A.5    Accessibility
✅ No repository layout, column, navigation or review-workspace behavior is introduced
   by this specification (verified by diff review against the Ownership Boundary)
✅ Responsive: owned components have no horizontal scroll at 360px, 768px and 1200px
```

---

# Definition Of Done

```text
Upload
↓
Upload Success (S-003A)
↓
Repository monitoring of Queued -> Classification -> Extraction -> Needs Review (S-003R)
↓
Workspace opens; polling and automatic transition on ReviewRequired (S-003A)
↓
Review experience (S-004R)
```

---

# Expected Outcome

```text
✅ Failure handling, with a defined contract and mapping
✅ A single, unambiguous progress model and rendering standard
✅ Reusable StatusBadge, ProgressBar, ProgressSummary, LifecycleIndicator
✅ Resilient polling with backoff and hidden-tab handling
✅ Measurable accessibility and animation standards
✅ No ownership overlap with S-003R, S-004R or S-003B
```
