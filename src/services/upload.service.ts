import { delay } from './api.service';
import { isServerApiConfigured, requestMultipart } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { addMockDocument, mockDocuments, mockTenant, mockUser, type MockDocument } from './mockData';
import { notifyDocumentRepositoryChanged } from './document.service';

export type UploadSourceChannel = 'web' | 'drag-and-drop' | 'api' | 'email' | 'sharepoint';

export type UploadResult = {
  uploadId: string;
  document: MockDocument;
  status: 'completed' | 'processing';
  message: string;
  /** Backend-reported lifecycle values from the async upload response. */
  currentStage?: string;
  progress?: number;
};

export type UploadProgressSnapshot = {
  uploadId: string;
  progressPercent: number;
  bytesSent: number;
  totalBytes: number;
  currentPhase: 'validating' | 'uploading' | 'processing' | 'completed' | 'failed';
  statusLabel: string;
  retryable: boolean;
};

export type UploadRequest = {
  file: File;
  sourceChannel?: UploadSourceChannel;
  notes?: string;
  documentTypeHint?: string;
  tenantId?: string;
  userId?: string;
};

const SUPPORTED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

function createUploadId(file: File) {
  return `upl_${Date.now()}_${file.name.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}`;
}

function createDocumentId(file: File) {
  const prefix = file.name.split('.')[0]?.replace(/[^a-z0-9]+/gi, '').slice(0, 6).toUpperCase() || 'DOC';
  return `${prefix}${Math.floor(Date.now() % 100000)}`;
}

function createFileSignature(file: File, tenantId: string) {
  return [tenantId, file.name.trim().toLowerCase(), file.size, file.type, file.lastModified].join('|');
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function splitFileName(fileName: string) {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');

  if (lastDot <= 0) {
    return { baseName: trimmed, extension: '' };
  }

  return {
    baseName: trimmed.slice(0, lastDot),
    extension: trimmed.slice(lastDot),
  };
}

function buildUniqueUploadFile(file: File, tenantId: string) {
  const existingNames = new Set(
    mockDocuments
      .filter((document) => document.tenantId == null || document.tenantId === tenantId)
      .flatMap((document) => [document.fileName, document.displayFileName])
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .map((value) => normalizeText(value)),
  );

  let resolvedName = file.name.trim();

  if (existingNames.has(normalizeText(resolvedName))) {
    const { baseName, extension } = splitFileName(resolvedName);
    let increment = 1;

    do {
      resolvedName = `${baseName} (${increment})${extension}`;
      increment += 1;
    } while (existingNames.has(normalizeText(resolvedName)));
  }

  const uploadFile = resolvedName === file.name
    ? file
    : new File([file], resolvedName, { type: file.type, lastModified: file.lastModified });

  return {
    file: uploadFile,
    fileSignature: createFileSignature(uploadFile, tenantId),
    wasRenamed: uploadFile.name !== file.name,
  };
}

function getUploadResponseStatus(responseStatus: string | undefined) {
  const normalizedStatus = typeof responseStatus === 'string'
    ? responseStatus.trim().toLowerCase()
    : '';

  if (!normalizedStatus) {
    return { documentStatus: 'Uploaded' as const, currentStage: 'Document Registered' as const, progress: 5 };
  }

  if (normalizedStatus.includes('extractioncompleted')) {
    return { documentStatus: 'Processing' as const, currentStage: 'Review Workbench' as const, progress: 90 };
  }

  if (normalizedStatus.includes('completed')) {
    return { documentStatus: 'Completed' as const, currentStage: 'Workflow / Approval' as const, progress: 100 };
  }

  if (normalizedStatus.includes('processing')) {
    return { documentStatus: 'Processing' as const, currentStage: 'OCR' as const, progress: 35 };
  }

  if (normalizedStatus.includes('queued')) {
    return { documentStatus: 'Queued' as const, currentStage: 'Document Registered' as const, progress: 10 };
  }

  if (normalizedStatus.includes('failed')) {
    return { documentStatus: 'Failed' as const, currentStage: 'Validation Result' as const, progress: 82 };
  }

  return { documentStatus: 'Uploaded' as const, currentStage: 'Document Registered' as const, progress: 5 };
}

function toMockDocument(file: File, request: UploadRequest): MockDocument {
  const receivedAt = new Date().toISOString();
  const confidence = Math.max(72, Math.min(99, 90 - Math.floor(file.size / 400000)));
  const tenantId = request.tenantId ?? mockTenant.tenantId;

  return {
    documentId: createDocumentId(file),
    fileName: file.name,
    displayFileName: file.name,
    fileSignature: createFileSignature(file, tenantId),
    status: 'Queued',
    documentStatus: 'Queued',
    currentStage: 'Document Registered',
    progress: 10,
    confidence,
    source: request.sourceChannel ?? 'web',
    receivedAt,
    uploadedBy: mockUser.userName,
    tenantId,
  };
}

export const MAX_UPLOAD_MB = 50;
const SUPPORTED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

function fileExtension(name: string) {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function formatMb(bytes: number) {
  return (bytes / (1024 * 1024)).toFixed(1);
}

export function validateUploadFile(file: File) {
  // Browsers sometimes report an empty MIME type for valid files, so fall back to the extension in that case only.
  const typeKnown = file.type !== '';
  const supported = typeKnown ? SUPPORTED_TYPES.has(file.type) : SUPPORTED_EXTENSIONS.has(fileExtension(file.name));
  if (!supported) {
    return 'Unsupported file type. Use PDF, JPG, or PNG.';
  }

  if (file.size <= 0) {
    return 'File is empty.';
  }

  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `File exceeds ${MAX_UPLOAD_MB} MB (selected file is ${formatMb(file.size)} MB).`;
  }

  return null;
}

export function createProgressSnapshot(file: File, uploadId: string, progressPercent: number, phase: UploadProgressSnapshot['currentPhase']): UploadProgressSnapshot {
  return {
    uploadId,
    progressPercent,
    bytesSent: Math.round((file.size * progressPercent) / 100),
    totalBytes: file.size,
    currentPhase: phase,
    statusLabel: phase === 'completed' ? 'Completed' : phase === 'failed' ? 'Failed' : phase === 'processing' ? 'Processing' : phase === 'uploading' ? 'Uploading' : 'Validating',
    retryable: phase === 'failed',
  };
}

export async function uploadDocument(request: UploadRequest): Promise<UploadResult> {
  const validationError = validateUploadFile(request.file);
  if (validationError) {
    throw new Error(validationError);
  }

  const tenantId = request.tenantId ?? mockTenant.tenantId;
  const userId = request.userId ?? mockUser.userId;
  const preparedUpload = buildUniqueUploadFile(request.file, tenantId);
  const { file: uploadFile, fileSignature, wasRenamed } = preparedUpload;

  const formData = new FormData();
  formData.append('Document', uploadFile, uploadFile.name);
  formData.append('file', uploadFile, uploadFile.name);
  formData.append('fileName', uploadFile.name);
  formData.append('fileType', uploadFile.type);
  formData.append('fileSize', String(uploadFile.size));
  // TEMPORARY
  // Remove when SDK-015 Multi-Tenant Framework is implemented.
  // TenantId intentionally not sent; server resolves the default tenant.
  formData.append('UserId', userId);
  formData.append('SourceSystem', 'bold-idp-web');
  formData.append('SourceDocumentType', request.documentTypeHint?.trim() || 'General');
  formData.append('sourceChannel', request.sourceChannel ?? 'web');
  if (request.notes) formData.append('notes', request.notes);
  if (request.documentTypeHint) formData.append('documentTypeHint', request.documentTypeHint);

  try {
    const response = await requestMultipart<{
      uploadId?: string;
      documentId?: string;
      displayFileName?: string;
      status?: string;
      documentStatus?: string;
      currentStage?: string;
      progress?: number;
      message?: string;
      data?: {
        documentId?: string;
        fileName?: string;
        displayFileName?: string;
        status?: string;
        documentStatus?: string;
        currentStage?: string;
        progress?: number;
      };
    }>(API_ENDPOINTS.documents.upload, formData);
    const responseData = response.data ?? {};
    const responseDisplayFileName = normalizeText(responseData.displayFileName) ? responseData.displayFileName : response.displayFileName;
    const responseFileName = responseData.fileName ?? uploadFile.name;
    const responseStatus = responseData.documentStatus ?? responseData.status ?? response.documentStatus ?? response.status;
    const statusInfo = getUploadResponseStatus(responseStatus);

    const document: MockDocument = {
      documentId: responseData.documentId ?? response.documentId ?? createDocumentId(uploadFile),
      fileName: responseFileName,
      displayFileName: responseDisplayFileName ?? responseFileName,
      fileSignature,
      status: statusInfo.documentStatus,
      documentStatus: statusInfo.documentStatus,
      currentStage: statusInfo.currentStage,
      progress: statusInfo.progress,
      workflowStage: statusInfo.currentStage,
      confidence: 91,
      source: request.sourceChannel ?? 'web',
      receivedAt: new Date().toISOString(),
      uploadedBy: mockUser.userName,
      tenantId,
    };

    const result: UploadResult = {
      uploadId: response.uploadId ?? createUploadId(request.file),
      document,
      status: statusInfo.documentStatus === 'Processing' || statusInfo.documentStatus === 'Queued' ? 'processing' : 'completed',
      message: response.message ?? 'Document uploaded successfully.',
      currentStage: responseData.currentStage ?? response.currentStage ?? (statusInfo.documentStatus === 'Queued' ? 'Queued' : undefined),
      progress: responseData.progress ?? response.progress ?? (statusInfo.documentStatus === 'Queued' ? 0 : undefined),
    };

    addMockDocument(document);
    return result;
  } catch (error) {
    if (isServerApiConfigured()) {
      throw error instanceof Error ? error : new Error('Upload failed.');
    }

    const uploadId = createUploadId(uploadFile);
    const document = toMockDocument(uploadFile, request);
    await delay(null, 900);
    document.status = 'Uploaded';
    document.documentStatus = 'Uploaded';
    document.currentStage = 'Document Registered';
    document.progress = 5;
    addMockDocument(document);

    return {
      uploadId,
      document,
      status: 'completed',
      message: wasRenamed
        ? `Document already existed. Uploaded as ${uploadFile.name}.`
        : 'Document uploaded successfully.',
    };
  }
}

export async function getUploadStatus(uploadId: string) {
  return delay({ uploadId, status: 'completed', progressPercent: 100, message: 'Upload completed.' });
}

export async function refreshRepositoryAfterUpload() {
  notifyDocumentRepositoryChanged();
  return delay(true);
}
