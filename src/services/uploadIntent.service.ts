let pendingUploadFile: File | null = null;
let pendingRepositoryDocumentId: string | null = null;

export function queueUploadFile(file: File | null | undefined) {
  pendingUploadFile = file ?? null;
}

export function consumeQueuedUploadFile() {
  const file = pendingUploadFile;
  pendingUploadFile = null;
  return file;
}

export function queueRepositoryFocusDocumentId(documentId: string | null | undefined) {
  pendingRepositoryDocumentId = documentId ?? null;
}

export function consumeQueuedRepositoryFocusDocumentId() {
  const documentId = pendingRepositoryDocumentId;
  pendingRepositoryDocumentId = null;
  return documentId;
}
