# Document Extraction Model

## Purpose

Define the enterprise extraction data model used by WP-009 and the downstream review flow (read-only WP-010 and the follow-on editing package).

## Domain Role

The extraction model represents the server-authored, read-only view of a document's extracted content after OCR and classification have completed.

The model is responsible for:
- document identity and extraction metadata
- lifecycle status alignment
- overall extraction confidence
- per-field extraction values and provenance
- future review and validation handoff

## Core Concepts

### DocumentExtractionDto
Represents the extraction snapshot for a single document.

### ExtractedFieldDto
Represents one extracted field, its value, confidence, source, page number, and validation state.

### Lifecycle Alignment
The extraction model must carry lifecycle values returned from the server:
- DocumentStatus
- CurrentStage
- Progress

These values must be displayed verbatim by the client and must not be inferred locally.

## Data Ownership

The source of truth is the server extraction endpoint.

The client may derive presentation metrics such as:
- high-confidence count
- medium-confidence count
- low-confidence count
- selected field detail summary

The client shall not derive persistence, approval, or validation decisions.

## Minimal Contract

```ts
export interface DocumentExtractionDto {
  documentId: string;
  documentName: string;
  documentType: string;
  documentStatus: string;
  currentStage: string;
  progress: number;
  overallConfidence: number;
  extractedAt: string;
  extractionEngine: string;
  extractionVersion: string;
  fields: ExtractedFieldDto[];
}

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

## Constraints

- Confidence values are numeric percentages between 0 and 100.
- Progress values are numeric percentages between 0 and 100.
- Timestamps must be ISO-8601 strings.
- Field values may be empty when extraction is uncertain, but the field entry must remain present when the server returns it.
- The model is read-only in WP-009.

## Handoff To The Follow-On Editing Package

The follow-on editing work package (WP-010 is read-only) may extend this model with:
- editable review notes
- field correction state
- validation outcome
- approval decisions
- reviewer assignment metadata

These fields should be added without breaking the WP-009 read-only contract.