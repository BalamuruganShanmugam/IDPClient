import type { DocumentExtractionDto, DocumentReviewAuditEntry, DocumentReviewDto, DocumentReviewFieldDto, DocumentWorkspaceDto, ExtractedFieldDto, ReviewFieldFormat, ReviewValidationStatus } from '@/features/documents/models';

type ReviewSummary = {
  validCount: number;
  warningCount: number;
  errorCount: number;
  missingCount: number;
  hasBlockingIssues: boolean;
  overallStatus: ReviewValidationStatus;
};

const fieldRulePatterns: Array<{ match: RegExp; required?: boolean; maxLength?: number; pattern?: string; format?: ReviewFieldFormat }> = [
  { match: /vendor/i, required: true, maxLength: 120 },
  { match: /invoice\s*(no|number)/i, required: true, maxLength: 40, pattern: '^[A-Za-z0-9._/-]+$', format: 'identifier' },
  { match: /date/i, required: true, format: 'date' },
  { match: /currency/i, required: true, maxLength: 3, pattern: '^[A-Z]{3}$', format: 'identifier' },
  { match: /total|amount|tax|net/i, required: true, format: 'currency' },
  { match: /reference|po/i, maxLength: 40, pattern: '^[A-Za-z0-9._/-]+$', format: 'identifier' },
];

function inferFieldRule(fieldName: string): Pick<DocumentReviewFieldDto, 'isRequired' | 'maxLength' | 'pattern' | 'format'> {
  const rule = fieldRulePatterns.find((candidate) => candidate.match.test(fieldName));

  return {
    isRequired: rule?.required ?? false,
    maxLength: rule?.maxLength,
    pattern: rule?.pattern,
    format: rule?.format ?? 'text',
  };
}

function formatFallbackDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '2026-10-15';
  }

  return parsed.toISOString().slice(0, 10);
}

function createFallbackFields(workspace: DocumentWorkspaceDto): DocumentReviewFieldDto[] {
  return [
    {
      fieldName: 'Vendor Name',
      fieldValue: workspace.displayFileName.replace(/\.pdf$/i, ''),
      originalValue: workspace.displayFileName.replace(/\.pdf$/i, ''),
      confidence: Math.max(90, workspace.confidence ?? 0),
      validationStatus: 'Valid',
      isRequired: true,
      maxLength: 120,
      format: 'text',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-vendor',
    },
    {
      fieldName: 'Invoice Number',
      fieldValue: `${workspace.documentId}-REV`,
      originalValue: `${workspace.documentId}-REV`,
      confidence: 82,
      validationStatus: 'Warning',
      validationMessage: 'Check invoice number against the source document.',
      isRequired: true,
      maxLength: 40,
      pattern: '^[A-Za-z0-9._/-]+$',
      format: 'identifier',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-invoice',
    },
    {
      fieldName: 'Invoice Date',
      fieldValue: formatFallbackDate(workspace.receivedAt),
      originalValue: formatFallbackDate(workspace.receivedAt),
      confidence: 88,
      validationStatus: 'Valid',
      isRequired: true,
      format: 'date',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-date',
    },
    {
      fieldName: 'Currency',
      fieldValue: 'USD',
      originalValue: 'USD',
      confidence: 99,
      validationStatus: 'Valid',
      isRequired: true,
      maxLength: 3,
      pattern: '^[A-Z]{3}$',
      format: 'identifier',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-currency',
    },
    {
      fieldName: 'Net Amount',
      fieldValue: '950.00',
      originalValue: '950.00',
      confidence: 93,
      validationStatus: 'Valid',
      isRequired: true,
      format: 'currency',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-net',
    },
    {
      fieldName: 'Tax',
      fieldValue: '95.00',
      originalValue: '95.00',
      confidence: 89,
      validationStatus: 'Warning',
      validationMessage: 'Confirm tax amount before approval.',
      isRequired: true,
      format: 'currency',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-tax',
    },
    {
      fieldName: 'Total Amount',
      fieldValue: '1045.00',
      originalValue: '1045.00',
      confidence: 96,
      validationStatus: 'Valid',
      isRequired: true,
      format: 'currency',
      pageNumber: 1,
      editable: true,
      boundingBoxReference: 'page-1-box-total',
    },
  ];
}

export function buildReviewField(field: ExtractedFieldDto): DocumentReviewFieldDto {
  const rule = inferFieldRule(field.fieldName);

  return {
    fieldName: field.fieldName,
    fieldValue: field.fieldValue,
    originalValue: field.fieldValue,
    confidence: field.confidence,
    validationStatus: field.validationStatus as ReviewValidationStatus,
    validationMessage: field.validationStatus === 'Verified' ? undefined : 'Check this field before approval.',
    isRequired: rule.isRequired,
    maxLength: rule.maxLength,
    pattern: rule.pattern,
    format: rule.format,
    pageNumber: field.pageNumber,
    boundingBoxReference: field.boundingBoxReference,
    editable: true,
  };
}

export function buildReviewDraft(workspace: DocumentWorkspaceDto, extraction?: DocumentExtractionDto | null): DocumentReviewDto {
  const extractedFields = extraction?.fields?.length ? extraction.fields.map((field) => buildReviewField(field)) : createFallbackFields(workspace);
  const auditTrail = [
    {
      action: 'Document loaded',
      at: workspace.updatedAt,
      actor: workspace.uploadedBy,
      status: 'Validated' as const,
      note: 'Review workspace opened from document context.',
    },
    {
      action: 'Draft review prepared',
      at: new Date().toISOString(),
      actor: 'System',
      status: 'Draft' as const,
      note: 'Editable review fields were initialized.',
    },
  ];

  return {
    documentId: workspace.documentId,
    documentName: workspace.displayFileName,
    documentType: workspace.documentType,
    documentStatus: workspace.documentStatus,
    currentStage: workspace.currentStage,
    progress: workspace.progress,
    overallConfidence: extraction?.overallConfidence ?? workspace.confidence ?? 0,
    reviewStatus: 'Draft',
    reviewMode: 'Human review',
    lastReviewedAt: undefined,
    lastReviewedBy: undefined,
    reviewerNotes: undefined,
    fields: extractedFields,
    auditTrail,
  };
}

export function validateReviewField(field: DocumentReviewFieldDto): DocumentReviewFieldDto {
  const value = field.fieldValue.trim();
  const updated = { ...field };

  if (field.isRequired && !value) {
    return { ...updated, validationStatus: 'Missing', validationMessage: 'This field is required.' };
  }

  if (field.maxLength !== undefined && value.length > field.maxLength) {
    return { ...updated, validationStatus: 'Error', validationMessage: `The value must be ${field.maxLength} characters or fewer.` };
  }

  if (field.pattern) {
    const pattern = new RegExp(field.pattern);
    if (!pattern.test(value)) {
      return { ...updated, validationStatus: 'Error', validationMessage: 'The value does not match the expected format.' };
    }
  }

  if (field.format === 'date' && Number.isNaN(Date.parse(value))) {
    return { ...updated, validationStatus: 'Error', validationMessage: 'Enter a valid date.' };
  }

  if (field.format === 'currency') {
    const numericValue = Number(value.replace(/,/g, ''));
    if (Number.isNaN(numericValue)) {
      return { ...updated, validationStatus: 'Error', validationMessage: 'Enter a valid amount.' };
    }
  }

  if (field.format === 'number') {
    const numericValue = Number(value.replace(/,/g, ''));
    if (Number.isNaN(numericValue)) {
      return { ...updated, validationStatus: 'Error', validationMessage: 'Enter a valid number.' };
    }
  }

  if (field.confidence < 75) {
    return { ...updated, validationStatus: 'Warning', validationMessage: 'Low confidence. Review this field against the document.' };
  }

  if (field.confidence < 90) {
    return { ...updated, validationStatus: 'Warning', validationMessage: 'Confirm this field before approval.' };
  }

  return { ...updated, validationStatus: 'Valid', validationMessage: undefined };
}

export function validateReviewFields(fields: DocumentReviewFieldDto[]) {
  const validatedFields = fields.map((field) => validateReviewField(field));

  return {
    fields: validatedFields,
    summary: summarizeReviewFields(validatedFields),
  };
}

export function summarizeReviewFields(fields: DocumentReviewFieldDto[]): ReviewSummary {
  const summary = fields.reduce<ReviewSummary>((accumulator, field) => {
    if (field.validationStatus === 'Valid') {
      accumulator.validCount += 1;
    } else if (field.validationStatus === 'Warning') {
      accumulator.warningCount += 1;
    } else if (field.validationStatus === 'Missing') {
      accumulator.missingCount += 1;
    } else {
      accumulator.errorCount += 1;
    }

    return accumulator;
  }, {
    validCount: 0,
    warningCount: 0,
    errorCount: 0,
    missingCount: 0,
    hasBlockingIssues: false,
    overallStatus: 'Valid',
  });

  summary.hasBlockingIssues = summary.errorCount > 0 || summary.missingCount > 0;
  summary.overallStatus = summary.hasBlockingIssues ? 'Error' : summary.warningCount > 0 ? 'Warning' : 'Valid';

  return summary;
}

export function createReviewAuditEntry(action: string, actor: string, status: DocumentReviewAuditEntry['status'], note?: string) {
  return {
    action,
    actor,
    status,
    note,
    at: new Date().toISOString(),
  };
}
