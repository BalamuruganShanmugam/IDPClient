// Server-supplied document metadata (S-005R 14.1). Values are persisted by the server at processing time.
// null / undefined means "not yet assigned". The client never fills these in.

/** Lifecycle status names sent by the server. Unknown names are still displayed as received. */
export type LifecycleStatusName =
  | 'Uploaded'
  | 'Processing'
  | 'Ready'
  | 'ReviewRequired'
  | 'Completed'
  | 'Failed'
  | 'Archived';

export type DocumentMetadata = {
  documentType?: string | null;
  /** 0.0 to 1.0 (server range). Stored and passed on unchanged. */
  classificationConfidence?: number | null;
  schemaName?: string | null;
  schemaVersion?: string | null;
  /** A LifecycleStatusName, or any other string the server sends. */
  lifecycleStatus?: string | null;
};

/** Display text for every metadata field. Always a non-empty string. */
export type FormattedDocumentMetadata = {
  documentType: string;
  classificationConfidence: string;
  schemaName: string;
  schemaVersion: string;
  lifecycleStatus: string;
};
