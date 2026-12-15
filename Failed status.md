---

# Failed Documents

## Overview

Documents that cannot be successfully processed should be moved to the **Failed** state instead of the Review queue.

A document should only enter the Review queue when user action can resolve the issue.

If the system cannot classify, extract, or process the document due to file-level problems, the document should be placed in the Failed state with a clear failure reason.

This aligns with common IDP platform behavior used by:

- Rossum
- ABBYY Vantage
- UiPath Document Understanding

---

# Competitor Reference Behavior

## Rossum

Rossum does not route non-processable files to manual validation when there is no actionable review work.

### Empty Page

Typical behavior:

```text
Failed
Reason: No readable content detected
```

### Corrupted File

Typical behavior:

```text
Failed
Reason: Unable to process document
```

or

```text
Failed
Reason: Invalid document structure
```

---

## ABBYY Vantage

### Empty Page

Typical behavior:

```text
Failed
Reason: No text detected
```

or

```text
Failed
Reason: No extractable content found
```

### Corrupted File

Typical behavior:

```text
Failed
Reason: Unable to open document
```

or

```text
Failed
Reason: Invalid document format
```

---

## UiPath Document Understanding

### Empty Page

Typical behavior:

```text
Failed
Reason: No content detected
```

### Corrupted File

Typical behavior:

```text
Failed
Reason: Document parsing failed
```

or

```text
Failed
Reason: Document could not be opened
```

---

# Failed Document Handling Rules

The following document types should not enter:

```text
Review Required
In Review
Auto Approval
Completed
```

when the document cannot be processed at a file level.

Instead, they must be moved directly to:

```text
Failed
```

with an appropriate failure reason.

---

# Scenario 1: Empty Page Document

## Processing Flow

```text
Upload
    ↓
Document Loaded
    ↓
OCR/Text Extraction
    ↓
No Readable Content Detected
    ↓
Failed
```

---

## Examples

### Empty PDF

```text
Blank PDF
```

### Blank Scan

```text
Scanned white page
```

### Empty Image

```text
White image with no content
```

---

## Expected Behavior

### Status

```text
Failed
```

### Failure Reason

Recommended value:

```text
No Extractable Content Found
```

### Description

```text
The document does not contain any readable text or content that can be processed.
```

---

## Not Expected

Do not send document to:

```text
Review Required
```

Do not allow reviewers to manually process:

```text
Completely blank pages
```

because there is nothing available to review.

---

# Scenario 2: Corrupted Document

## Processing Flow

```text
Upload
    ↓
File Validation
    ↓
PDF/Image Parsing Failure
    ↓
Failed
```

---

## Examples

### Corrupted PDF

```text
Damaged PDF structure
```

### Partially Downloaded File

```text
Incomplete file upload
```

### Invalid PDF Format

```text
Unsupported PDF content structure
```

---

## Expected Behavior

### Status

```text
Failed
```

### Failure Reason

Recommended value:

```text
Invalid or Corrupted Document
```

### Description

```text
The uploaded file could not be opened or processed because it is damaged, incomplete, or invalid.
```

---

## Not Expected

Do not route document to:

```text
Review Required
```

because manual review cannot repair a corrupted file.

---

# Failure Reason Standardization

To ensure consistency across the application, use business-friendly failure reasons instead of technical exception messages.

---

## Recommended Failure Reasons

| Failure Type | Status | Failure Reason |
|-------------|----------|----------------|
| Empty Page | Failed | No Extractable Content Found |
| Corrupted PDF | Failed | Invalid or Corrupted Document |
| Password Protected PDF | Failed | Password-Protected Document |
| Unsupported Format | Failed | Unsupported File Format |
| OCR Failure | Failed | Text Extraction Failed |
| Classification Failure | Failed | Unable to Classify Document |
| Processing Timeout | Failed | Processing Timeout |
| Image Too Poor Quality | Failed | Insufficient Image Quality |

---

# Failed Tab UI Requirements

## Documents Grid

Add a Failure Reason column.

### Example

| Document | Status | Failure Reason |
|-----------|----------|----------------|
| empty_page.pdf | Failed | No Extractable Content Found |
| invoice_corrupted.pdf | Failed | Invalid or Corrupted Document |
| secured_invoice.pdf | Failed | Password-Protected Document |

---

# Failed Document Details Page

Users should still be able to open a failed document.

Display:

- Original document preview (if available)
- Failure status
- Failure reason
- Failure timestamp
- Processing history

---

## Empty Page Example

```text
Status: Failed

Failure Reason:
No Extractable Content Found

Description:
The document does not contain any readable text or content that can be processed.
```

---

## Corrupted Document Example

```text
Status: Failed

Failure Reason:
Invalid or Corrupted Document

Description:
The uploaded file could not be opened or processed because it is damaged, incomplete, or invalid.
```

---

# Reprocessing Rules

Failed documents should support:

```text
Reprocess
```

when the failure reason may be recoverable.

Examples:

```text
OCR failure
Classification failure
Temporary processing error
```

---

Failed documents should not automatically succeed through reprocessing for:

```text
Completely empty pages
Corrupted files
Unsupported file formats
```

unless a new valid file is uploaded.

---

# Technical Validation

## Empty Page Detection

When:

```text
OCR Text Length = 0
AND
No extractable content found
```

then:

```json
{
  "documentStatus": "Failed",
  "failureReason": "No Extractable Content Found"
}
```

---

## Corrupted File Detection

When:

```text
PDF parsing fails
OR
Image loading fails
OR
Document structure is invalid
```

then:

```json
{
  "documentStatus": "Failed",
  "failureReason": "Invalid or Corrupted Document"
}
```

---

# Acceptance Criteria

## Empty Page Documents

- Document moves to Failed state.
- Document does not enter Review queue.
- Failure reason is displayed as "No Extractable Content Found".
- User can view failure details.
- User can see processing history.

---

## Corrupted Documents

- Document moves to Failed state.
- Document does not enter Review queue.
- Failure reason is displayed as "Invalid or Corrupted Document".
- User can view failure details.
- User can see processing history.

---

## General

- Failed documents display user-friendly failure reasons.
- Technical exception messages are not shown to end users.
- Review Required queue only contains documents that can be resolved by user review actions.
- File-level processing failures are routed to the Failed state.
- Failed documents remain visible for investigation and auditing.