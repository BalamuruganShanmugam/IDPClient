// The server returns the workspace as { metadata, summary, highlights, availableActions }. Older/mock
// payloads are flat. Flatten both into one record so status/stage/dates are never lost.

type Dict = Record<string, unknown>;
const asDict = (value: unknown): Dict => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Dict) : {});

export function flattenWorkspacePayload(payload: unknown): Dict {
  const root = asDict(payload);
  const metadata = asDict(root.metadata);
  const summary = asDict(root.summary);
  const flat: Dict = { ...root, ...metadata };

  // Status / stage / progress are authoritative in `summary` (same values as metadata when both exist).
  (['documentStatus', 'currentStage', 'progress'] as const).forEach((key) => {
    if (summary[key] !== undefined && summary[key] !== null) flat[key] = summary[key];
  });

  flat.displayFileName = metadata.displayFileName ?? root.displayFileName ?? metadata.documentName ?? root.documentName;
  flat.uploadedAt = root.uploadedAt ?? metadata.uploadedAtUtc ?? metadata.createdAt;
  flat.updatedAt = root.updatedAt ?? metadata.updatedAtUtc;
  const confidence = root.confidence ?? summary.overallConfidence;
  if (typeof confidence === 'number') flat.confidence = confidence;
  // Schema / classification metadata may arrive in `summary` rather than `metadata`; the list reads the same fields.
  (['schemaName', 'schemaVersion', 'classificationConfidence'] as const).forEach((key) => {
    if ((flat[key] === undefined || flat[key] === null) && summary[key] !== undefined && summary[key] !== null) flat[key] = summary[key];
  });
  if (!flat.uploadedBy && typeof metadata.createdBy === 'string') flat.uploadedBy = metadata.createdBy;
  return flat;
}
