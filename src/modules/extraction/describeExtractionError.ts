import { ApiError } from '@/services/apiClient';

/**
 * User-facing title and text for an extraction load failure. The HTTP status decides first (401/403 = access denied,
 * 404 = not found); error text matching stays as a fallback for errors that carry no status (timeouts, network).
 */
export function describeExtractionError(error: unknown, deniedText = 'You do not have permission to view this extraction result.') {
  const message = error instanceof Error ? error.message : 'Unable to load the extraction result.';
  const status = error instanceof ApiError ? error.status : undefined;
  const normalized = message.toLowerCase();

  if (normalized.includes('timed out')) {
    return { title: 'Extraction request timed out', description: message };
  }

  // A known status decides on its own; text matching is only for errors that carry none.
  const denied = status !== undefined
    ? status === 401 || status === 403
    : normalized.includes('401') || normalized.includes('403') || normalized.includes('unauthor') || normalized.includes('forbidden');
  if (denied) {
    return { title: 'Access denied', description: deniedText };
  }

  if (status === 404) {
    return { title: 'Extraction not found', description: message };
  }

  if (normalized.includes('network') || normalized.includes('fetch')) {
    return { title: 'Network error', description: message };
  }

  return { title: 'Extraction unavailable', description: message };
}
