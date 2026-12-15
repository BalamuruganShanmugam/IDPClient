# Bold IDP - Document Details Page Latest Extraction State Handling

## Overview

This document defines the expected behavior for displaying document details and extraction results within the **Documents module**.

The goal is to ensure that the Documents page consistently displays the latest available extraction data regardless of whether the document was:

- Auto Approved
- Manually Approved
- Saved as Draft
- Rejected
- Pending Review

This behavior aligns with common practices used by enterprise Intelligent Document Processing (IDP) platforms such as:

- Rossum
- ABBYY Vantage
- UiPath Document Understanding

---

# Problem Statement

Currently, when a document is opened from the Documents page:

1. Auto Approved documents may display an empty Extraction Results panel.
2. Manually Approved documents may not display reviewer-corrected values.
3. Documents with saved draft changes may not display the latest draft values.
4. Users may see empty or outdated extraction data even though extraction and review data exist.

This creates inconsistency between:

- Review Module
- Document Details Module
- Exported Data
- Audit History

The Documents page should always represent the current state of the document.

---

# Competitor Reference Behavior

## Rossum

### Auto Approved Documents

Rossum continues to display:

- Extracted fields
- Confidence values
- Validation results
- Audit trail

Auto-approved documents remain fully viewable.

### Manual Approval

After reviewer corrections and approval:

- Corrected values become official values
- Subsequent openings display corrected values
- Exports use corrected values

### Draft Changes

Draft modifications are persisted.

When reopening the document:

- Latest saved draft values are displayed
- Review status remains active until approval

### Key Principle

The document detail page is always the source of truth.

---

## ABBYY Vantage

### Verification Completed

After verification:

- Corrected values become final extraction values
- Final values are shown when reopening the document

### Draft State

Draft modifications remain available.

Opening the document later displays:

- Most recently saved values
- Current review status

### Key Principle

Documents always reflect the most recently saved state.

---

## UiPath Document Understanding

### Auto Approved Documents

Users can still inspect:

- Extracted fields
- Confidence values
- Validation status

Approval does not remove extraction results.

### Manually Reviewed Documents

Human-corrected values become persisted document values.

### Draft Changes

Validation drafts are saved and displayed when reopening.

### Key Principle

The review panel is not removed simply because processing has completed.

---

# General Rule

## Source Of Truth Rule

The Documents page must always display the latest available extraction state.

Priority order:

```text
Approved Values
      ↓
Draft Values
      ↓
Original Extracted Values
```

---

# Document Lifecycle States

## Auto Approved

### Processing Flow

```text
Upload
    ↓
Classification
    ↓
Extraction
    ↓
Mandatory Field Validation Passed
    ↓
Confidence Validation Passed
    ↓
Auto Approved
    ↓
Completed
```

### Expected Behavior

When opened from Documents:

#### PDF Viewer

- Display document normally

#### Extraction Results Panel

Display:

- Extracted Fields
- Confidence Scores
- Validation Results
- Auto Approval Information

#### Editing

```text
Read Only
```

#### Status

```text
Auto Approved
```

### Not Expected

Do not display:

```text
Fields: 0
No Extracted Fields
Extraction Data Is Not Available
```

when extraction data exists.

---

# Manually Approved Documents

## Processing Flow

```text
Upload
    ↓
Needs Review
    ↓
User Corrects Fields
    ↓
Approve
    ↓
Completed
```

---

## Example

### Original OCR Values

```text
Vendor Name = TechCore Solutons Inc
Total Amount = 1026
```

### Reviewer Corrected Values

```text
Vendor Name = TechCore Solutions Inc
Total Amount = 10260
```

### Expected Document Details Display

```text
Vendor Name = TechCore Solutions Inc
Total Amount = 10260
```

### Status

```text
Approved
```

### Editing

```text
Read Only
```

---

## Not Expected

The system must not display:

```text
Vendor Name = TechCore Solutons Inc
Total Amount = 1026
```

when approved values exist.

The system must not display:

```text
No Extracted Fields
```

when extraction data exists.

---

# Draft Documents

## Processing Flow

```text
Needs Review
    ↓
User Modifies Fields
    ↓
Save Draft
    ↓
Leave Review Page
```

---

## Persisted Data

When Save Draft is executed, the system must persist:

- Modified field values
- Confidence information
- Validation state
- Review progress
- Modified flags
- Last modified timestamp

---

## Expected Behavior

When opened from Documents:

Display:

- Latest draft values
- Extraction panel
- Validation information
- Review status

### Status

```text
Needs Review
```

or

```text
Draft Saved
```

based on implementation.

---

## Example

### Original OCR

```text
Vendor Name = TechCore Solutons
```

### Draft Saved

```text
Vendor Name = TechCore Solution
```

### Documents Page

Must display:

```text
Vendor Name = TechCore Solution
```

---

## Not Expected

Do not reload:

```text
Vendor Name = TechCore Solutons
```

when draft values exist.

Do not show:

```text
No Extracted Fields
```

when extraction data exists.

---

# Rejected Documents

## Expected Behavior

Documents should continue displaying:

- Latest extracted values
- Latest reviewer modifications
- Rejection details
- Rejection reason

### Status

```text
Rejected
```

### Editing

```text
Read Only
```

---

# Review Panel Visibility Rules

| Document State | Show Fields | Editable |
|----------------|------------|-----------|
| Auto Approved | Yes | No |
| Approved | Yes | No |
| Draft Saved | Yes | Based on Permissions |
| Needs Review | Yes | Based on Permissions |
| Rejected | Yes | No |

---

# Extraction Results Rules

## Show Extraction Data If

Any of the following exists:

- Original extraction values
- Draft values
- Approved values

The Extraction Results panel must be visible.

---

## Empty Panel Allowed Only If

One of the following conditions is true:

### Extraction Never Ran

```text
Classification Completed
Extraction Not Executed
```

### Extraction Failed

```text
OCR Failure
Model Failure
Processing Failure
```

### No Extraction Data Persisted

```text
Extraction Result Record Missing
```

Only under these circumstances may the UI display:

```text
Fields: 0
No Extracted Fields
Extraction Data Is Not Available
```

---

# Documents Details API Requirements

## Auto Approved

```json
{
  "documentStatus": "AutoApproved",
  "fields": [...]
}
```

---

## Approved

```json
{
  "documentStatus": "Approved",
  "fields": [...]
}
```

---

## Draft

```json
{
  "documentStatus": "NeedsReview",
  "draftExists": true,
  "fields": [...]
}
```

---

## Rejected

```json
{
  "documentStatus": "Rejected",
  "fields": [...]
}
```

---

# Data Retrieval Logic

When loading document details:

```text
If Approved Values Exist
    Use Approved Values

Else If Draft Values Exist
    Use Draft Values

Else
    Use Original Extraction Values
```

---

# UI Requirements

## Auto Approved

Display:

- Auto Approved badge
- Extraction fields
- Confidence scores
- Document history

Hide:

- Approve button
- Reject button
- Save Draft button

---

## Approved

Display:

- Approved badge
- Corrected values
- Modification history

Hide:

- Approve button
- Reject button
- Save Draft button

---

## Draft

Display:

- Draft badge
- Modification indicators
- Latest draft values

Show actions based on permissions:

- Continue Review
- Approve
- Reject

---

# Audit History Requirements

The system must retain:

### Original OCR Value

```text
TechCore Solutons Inc
```

### Draft Value

```text
TechCore Solution
```

### Approved Value

```text
TechCore Solutions Inc
```

### Audit Entry Example

```text
Field Updated
Field: Vendor Name
Old Value: TechCore Solutons Inc
New Value: TechCore Solutions Inc
Modified By: User
Modified Date: 2026-12-09
```

---

# Acceptance Criteria

## Auto Approved Documents

- Extracted fields are visible.
- Confidence scores are visible.
- Auto Approved status is displayed.
- View is read-only.
- Empty extraction panel is not displayed when data exists.

---

## Manually Approved Documents

- Corrected values are displayed.
- Approved values are treated as final values.
- Original OCR values are not shown as primary values.
- View is read-only.

---

## Draft Documents

- Latest draft values are displayed.
- Draft modifications persist after navigation.
- Reopening the document shows saved draft values.
- Review status remains active.

---

## Rejected Documents

- Latest saved values remain visible.
- Rejection information remains visible.
- View is read-only.

---

## General

- Documents page always represents the current document state.
- Users can inspect extraction results regardless of review status.
- Extraction panel is hidden only when extraction data genuinely does not exist.
- Approved values take precedence over draft values.
- Draft values take precedence over original extraction values.
- Document Details page acts as the single source of truth for document viewing.