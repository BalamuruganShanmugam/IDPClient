# Extraction Field Contracts

## Purpose

Define the field-level payload expectations for the extraction viewer and downstream review workflow.

## Field Contract Principles

1. Field names are stable display labels supplied by the server.
2. Field values are the extracted values for display and review.
3. Confidence indicates the extraction certainty for the field.
4. Source identifies the extraction origin, such as OCR, template, model, or rule.
5. Validation status indicates whether the server has already reviewed or flagged the field.
6. Bounding box references are optional and reserved for document highlight integration.

## ExtractedFieldDto

```ts
export interface ExtractedFieldDto {
  fieldName: string;
  fieldValue: string;
  confidence: number;
  pageNumber: number;
  source: string;
  validationStatus: string;
  boundingBoxReference?: string;
}
```

## Validation Rules

- `fieldName` must be non-empty.
- `fieldValue` may be empty but should be normalized to a string.
- `confidence` must be a number in the inclusive range 0-100.
- `pageNumber` must be a positive integer when present.
- `source` should identify the extraction origin.
- `validationStatus` must be a server-controlled status string.

## Confidence Buckets

- High: greater than or equal to 90
- Medium: greater than or equal to 75 and less than 90
- Low: less than 75

These buckets are presentation conventions used by WP-009.

## Presentation Expectations

The client shall use the field contract to render:
- grid rows
- field detail panel content
- confidence badges
- count summaries by confidence bucket

The client shall not mutate field values in WP-009.

## Optional Future Fields

The contract may later be extended with:
- normalizedValue
- validationMessage
- reviewNotes
- highlightCoordinates
- extractedBy
- extractionRuleId

Any future extension must remain backward compatible with the current DTO shape.