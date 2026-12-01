import type { MockTenant } from '@/store/tenantSlice';
import type { MockUser } from '@/store/authSlice';

export type MockDocument = {
  documentId: string;
  fileName: string;
  displayFileName?: string;
  documentType?: string;
  fileSignature?: string;
  status: 'Completed' | 'Queued' | 'Processing' | 'Failed' | 'Uploaded';
  documentStatus?: 'Completed' | 'Queued' | 'Processing' | 'Failed' | 'Uploaded';
  currentStage?: WorkflowStage;
  progress?: number;
  workflowStage?: WorkflowStage;
  confidence: number;
  source?: string;
  receivedAt?: string;
  updatedAt?: string;
  uploadedBy?: string;
  tenantId?: string;
};

export type MockProcessingStatusStageState = 'completed' | 'active' | 'pending' | 'failed';

export type MockProcessingStatusStage = {
  key: string;
  label: string;
  state: MockProcessingStatusStageState;
  updatedAt?: string;
  message?: string;
};

export type MockProcessingStatusRecord = {
  documentId: string;
  documentName: string;
  currentStage: WorkflowStage;
  status: 'Queued' | 'Processing' | 'Completed' | 'Failed' | 'Review Required';
  progress: number;
  confidence: number;
  startTime: string;
  lastUpdated: string;
  durationLabel: string;
  messages: string[];
  stages: MockProcessingStatusStage[];
  metrics: {
    ocrConfidence: number;
    classificationConfidence: number;
    extractionConfidence: number;
    validationStatus: 'Passed' | 'Warning' | 'Failed';
  };
};

export const workflowStages = [
  'Upload',
  'Document Registered',
  'Processing Status',
  'OCR',
  'Extraction Result',
  'Classification Result',
  'Validation Result',
  'Review Workbench',
  'Workflow / Approval',
] as const;

export type WorkflowStage = (typeof workflowStages)[number];

export const mockClassificationResult = {
  documentId: 'CTR003',
  predictedType: 'Contract',
  confidence: 94,
  route: 'Review Workbench',
  alternatives: [
    { label: 'Invoice', confidence: 3 },
    { label: 'Receipt', confidence: 2 },
    { label: 'Contract', confidence: 94 },
  ],
};

export const mockValidationResult = {
  documentId: 'INV001',
  status: 'Passed',
  confidence: 97,
  checks: [
    { name: 'Required fields present', result: 'Passed' },
    { name: 'Duplicate detected', result: 'Passed' },
    { name: 'Tenant scope', result: 'Passed' },
    { name: 'Review threshold', result: 'Passed' },
  ],
};

export const mockWorkflowApproval = {
  documentId: 'INV001',
  status: 'Awaiting approval',
  nextAction: 'Approve or reject the reviewed record',
  approver: 'John',
};

export const mockTenant: MockTenant = {
  tenantId: '11111111-1111-1111-1111-111111111111',
  tenantName: 'Mock tenant',
};

export const mockUser: MockUser = {
  userId: '4d2c9b6a-7c40-4e6f-98c2-1fd3f8fba102',
  userName: 'John',
  email: 'john@bold-idp.local',
  role: 'TenantAdmin',
  tenantId: mockTenant.tenantId,
  tenantName: mockTenant.tenantName,
};

export const mockDashboardSummary = {
  recentDocuments: 5,
  processingDocuments: 2,
  completedDocuments: 18,
  failedDocuments: 1,
};

export let mockDocuments: MockDocument[] = [
  { documentId: 'INV001', fileName: 'invoice-1001.pdf', displayFileName: 'invoice-1001.pdf', documentType: 'Invoice', status: 'Completed', workflowStage: 'Workflow / Approval', confidence: 96, source: 'Upload', receivedAt: '2026-10-11T09:30:00.000Z', updatedAt: '2026-10-11T10:15:00.000Z', uploadedBy: 'John' },
  { documentId: 'REC002', fileName: 'receipt-225.pdf', displayFileName: 'receipt-225.pdf', documentType: 'Receipt', status: 'Queued', workflowStage: 'Document Registered', confidence: 87, source: 'Email', receivedAt: '2026-10-11T09:42:00.000Z', updatedAt: '2026-10-11T09:43:00.000Z', uploadedBy: 'John' },
  { documentId: 'CTR003', fileName: 'contract-2026.pdf', displayFileName: 'contract-2026.pdf', documentType: 'Contract', status: 'Processing', workflowStage: 'OCR', confidence: 81, source: 'API', receivedAt: '2026-10-11T09:46:00.000Z', updatedAt: '2026-10-11T09:58:00.000Z', uploadedBy: 'John' },
  { documentId: 'STM004', fileName: 'statement-august.pdf', displayFileName: 'statement-august.pdf', documentType: 'Statement', status: 'Processing', workflowStage: 'Extraction Result', confidence: 89, source: 'Scanner', receivedAt: '2026-10-11T09:52:00.000Z', updatedAt: '2026-10-11T10:00:00.000Z', uploadedBy: 'John' },
  { documentId: 'PO005', fileName: 'purchase-order-77.pdf', displayFileName: 'purchase-order-77.pdf', documentType: 'Purchase Order', status: 'Processing', workflowStage: 'Classification Result', confidence: 83, source: 'Upload', receivedAt: '2026-10-11T09:58:00.000Z', updatedAt: '2026-10-11T10:03:00.000Z', uploadedBy: 'John' },
  { documentId: 'BIL006', fileName: 'bill-426.pdf', displayFileName: 'bill-426.pdf', documentType: 'Bill', status: 'Failed', workflowStage: 'Validation Result', confidence: 68, source: 'Upload', receivedAt: '2026-10-11T10:01:00.000Z', updatedAt: '2026-10-11T10:06:00.000Z', uploadedBy: 'John' },
];

export function setMockDocuments(documents: MockDocument[]) {
  mockDocuments = [...documents];
}

export function addMockDocument(document: MockDocument) {
  mockDocuments = [
    document,
    ...mockDocuments.filter((item) => item.documentId !== document.documentId && item.fileSignature !== document.fileSignature),
  ];
}

export const mockOcrResult = {
  documentId: 'INV001',
  status: 'Completed',
  confidence: 95,
  rawText: 'Northwind Traders\nInvoice INV-1001\nTotal USD 4500.00',
};

export const mockExtractionResult = {
  documentId: 'INV001',
  vendorName: 'Northwind',
  invoiceNumber: 'INV-1001',
  invoiceDate: '2026-10-11',
  currency: 'USD',
  tax: 450,
  totalAmount: 4500,
  confidence: 96,
};

export const mockProcessingStages = [
  'Upload',
  'Document Registered',
  'Processing Status',
  'OCR Processing',
  'Extraction Processing',
  'Classification Result',
  'Validation Result',
  'Review Workbench',
  'Workflow / Approval',
  'Completed',
];

export const mockProcessingStatusRecords: Record<string, MockProcessingStatusRecord> = {
  INV001: {
    documentId: 'INV001',
    documentName: 'invoice-1001.pdf',
    currentStage: 'Workflow / Approval',
    status: 'Completed',
    progress: 100,
    confidence: 96,
    startTime: '2026-10-11T09:30:00.000Z',
    lastUpdated: '2026-10-11T10:15:00.000Z',
    durationLabel: '45m',
    messages: ['OCR complete', 'Extraction validated', 'Ready for approval'],
    stages: [
      { key: 'Upload', label: 'Upload', state: 'completed', updatedAt: '2026-10-11T09:30:00.000Z' },
      { key: 'Document Registered', label: 'Document Registered', state: 'completed', updatedAt: '2026-10-11T09:33:00.000Z' },
      { key: 'Processing Status', label: 'Processing Status', state: 'completed', updatedAt: '2026-10-11T09:40:00.000Z' },
      { key: 'OCR', label: 'OCR', state: 'completed', updatedAt: '2026-10-11T09:48:00.000Z' },
      { key: 'Extraction Result', label: 'Extraction Result', state: 'completed', updatedAt: '2026-10-11T09:55:00.000Z' },
      { key: 'Classification Result', label: 'Classification Result', state: 'completed', updatedAt: '2026-10-11T10:00:00.000Z' },
      { key: 'Validation Result', label: 'Validation Result', state: 'completed', updatedAt: '2026-10-11T10:08:00.000Z' },
      { key: 'Review Workbench', label: 'Review Workbench', state: 'completed', updatedAt: '2026-10-11T10:11:00.000Z' },
      { key: 'Workflow / Approval', label: 'Workflow / Approval', state: 'completed', updatedAt: '2026-10-11T10:15:00.000Z' },
    ],
    metrics: {
      ocrConfidence: 95,
      classificationConfidence: 94,
      extractionConfidence: 96,
      validationStatus: 'Passed',
    },
  },
  CTR003: {
    documentId: 'CTR003',
    documentName: 'contract-2026.pdf',
    currentStage: 'OCR',
    status: 'Processing',
    progress: 40,
    confidence: 81,
    startTime: '2026-10-11T09:46:00.000Z',
    lastUpdated: '2026-10-11T09:58:00.000Z',
    durationLabel: '12m',
    messages: ['OCR is currently running', 'Awaiting extraction handoff'],
    stages: [
      { key: 'Upload', label: 'Upload', state: 'completed', updatedAt: '2026-10-11T09:46:00.000Z' },
      { key: 'Document Registered', label: 'Document Registered', state: 'completed', updatedAt: '2026-10-11T09:48:00.000Z' },
      { key: 'Processing Status', label: 'Processing Status', state: 'completed', updatedAt: '2026-10-11T09:50:00.000Z' },
      { key: 'OCR', label: 'OCR', state: 'active', updatedAt: '2026-10-11T09:58:00.000Z', message: 'OCR is processing this file' },
      { key: 'Extraction Result', label: 'Extraction Result', state: 'pending' },
      { key: 'Classification Result', label: 'Classification Result', state: 'pending' },
      { key: 'Validation Result', label: 'Validation Result', state: 'pending' },
      { key: 'Review Workbench', label: 'Review Workbench', state: 'pending' },
      { key: 'Workflow / Approval', label: 'Workflow / Approval', state: 'pending' },
    ],
    metrics: {
      ocrConfidence: 81,
      classificationConfidence: 0,
      extractionConfidence: 0,
      validationStatus: 'Warning',
    },
  },
  BIL006: {
    documentId: 'BIL006',
    documentName: 'bill-426.pdf',
    currentStage: 'Validation Result',
    status: 'Failed',
    progress: 82,
    confidence: 68,
    startTime: '2026-10-11T10:01:00.000Z',
    lastUpdated: '2026-10-11T10:06:00.000Z',
    durationLabel: '5m',
    messages: ['Validation failed on duplicate detection', 'Review required before release'],
    stages: [
      { key: 'Upload', label: 'Upload', state: 'completed', updatedAt: '2026-10-11T10:01:00.000Z' },
      { key: 'Document Registered', label: 'Document Registered', state: 'completed', updatedAt: '2026-10-11T10:02:00.000Z' },
      { key: 'Processing Status', label: 'Processing Status', state: 'completed', updatedAt: '2026-10-11T10:03:00.000Z' },
      { key: 'OCR', label: 'OCR', state: 'completed', updatedAt: '2026-10-11T10:04:00.000Z' },
      { key: 'Extraction Result', label: 'Extraction Result', state: 'completed', updatedAt: '2026-10-11T10:04:30.000Z' },
      { key: 'Classification Result', label: 'Classification Result', state: 'completed', updatedAt: '2026-10-11T10:05:00.000Z' },
      { key: 'Validation Result', label: 'Validation Result', state: 'failed', updatedAt: '2026-10-11T10:06:00.000Z', message: 'Validation rule failed' },
      { key: 'Review Workbench', label: 'Review Workbench', state: 'pending' },
      { key: 'Workflow / Approval', label: 'Workflow / Approval', state: 'pending' },
    ],
    metrics: {
      ocrConfidence: 84,
      classificationConfidence: 72,
      extractionConfidence: 70,
      validationStatus: 'Failed',
    },
  },
};

export function getMockProcessingStatusRecord(documentId: string, documentName?: string): MockProcessingStatusRecord {
  const record = mockProcessingStatusRecords[documentId];
  if (record) {
    return record;
  }

  const relatedDocument = mockDocuments.find((document) => document.documentId === documentId);
  const inferredName = documentName ?? relatedDocument?.fileName ?? `${documentId}.pdf`;
  const inferredStage = relatedDocument?.currentStage ?? relatedDocument?.workflowStage ?? 'Document Registered';
  const relatedStatus = relatedDocument?.documentStatus ?? relatedDocument?.status;
  const status: MockProcessingStatusRecord['status'] = relatedStatus === 'Completed'
    ? 'Completed'
    : relatedStatus === 'Failed'
      ? 'Failed'
      : 'Processing';

  return {
    documentId,
    documentName: inferredName,
    currentStage: inferredStage,
    status,
    progress: typeof relatedDocument?.progress === 'number' ? relatedDocument.progress : status === 'Completed' ? 100 : status === 'Failed' ? 82 : 50,
    confidence: relatedDocument?.confidence ?? 80,
    startTime: relatedDocument?.receivedAt ?? '2026-10-11T09:30:00.000Z',
    lastUpdated: relatedDocument?.updatedAt ?? relatedDocument?.receivedAt ?? '2026-10-11T09:35:00.000Z',
    durationLabel: '15m',
    messages: ['Processing information available.'],
    stages: mockProcessingStatusRecords.CTR003.stages.map((stage) => ({ ...stage, state: stage.state === 'active' ? 'completed' : 'pending' })),
    metrics: {
      ocrConfidence: relatedDocument?.confidence ?? 80,
      classificationConfidence: relatedDocument?.confidence ?? 78,
      extractionConfidence: relatedDocument?.confidence ?? 76,
      validationStatus: status === 'Failed' ? 'Failed' : 'Passed',
    },
  };
}
