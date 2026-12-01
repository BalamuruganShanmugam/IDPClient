// Single place that maps the document list/workspace payload onto the UI's field names.
// The API sends uploadedAtUtc / createdAt / updatedAtUtc and extractionConfidence, while older
// contracts and mocks use receivedAt / updatedAt / confidence. Accept all of them.

type DocumentFieldSource = {
  receivedAt?: unknown;
  uploadedAtUtc?: unknown;
  uploadedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedAtUtc?: unknown;
  confidence?: unknown;
  extractionConfidence?: unknown;
};

// .NET default(DateTime) is 0001-01-01; treat anything before 2000 as "no date".
const MIN_VALID_TIME = Date.UTC(2000, 0, 1);

function validIso(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) || parsed.getTime() < MIN_VALID_TIME ? undefined : parsed.toISOString();
}

export function resolveReceivedAt(document: DocumentFieldSource): string | undefined {
  return [document.receivedAt, document.uploadedAtUtc, document.uploadedAt, document.createdAt]
    .map(validIso)
    .find(Boolean);
}

export function resolveUpdatedAt(document: DocumentFieldSource): string | undefined {
  return [document.updatedAt, document.updatedAtUtc].map(validIso).find(Boolean) ?? resolveReceivedAt(document);
}

/**
 * @deprecated Do not use for display. Screens read the document confidence through `documentConfidence()`
 * (`@/shared/metadata`), so every screen shows the same server value. Kept only for callers that still import it.
 * Returns undefined (not 0) when the server did not report a confidence.
 */
export function resolveConfidence(document: DocumentFieldSource): number | undefined {
  const value = [document.confidence, document.extractionConfidence].find((candidate) => typeof candidate === 'number' && Number.isFinite(candidate));
  return typeof value === 'number' ? value : undefined;
}
