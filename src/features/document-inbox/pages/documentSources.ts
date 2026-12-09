/**
 * Readable name for a document's intake source. Documents keep the raw value the intake wrote ("bold-idp-web", "EmailInbox",
 * "Folder", ...); this mirrors the server's MetricDefinitions.SourceOf, so Documents and Analytics name a source the same way.
 * Display only: filters keep comparing the raw value.
 */
export function sourceLabel(source: string | null | undefined): string {
  const value = (source ?? '').trim();
  if (!value) return 'Unknown';
  const lower = value.toLowerCase();
  if (lower.includes('web') || lower === 'upload') return 'Web upload';
  if (lower.includes('mail')) return 'Email';
  if (lower.includes('folder')) return 'Folder';
  if (lower.includes('mobile')) return 'Mobile';
  if (lower.includes('sftp')) return 'SFTP';
  if (lower === 'api') return 'API';
  return value;
}
