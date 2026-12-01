import { schemaPackageEndpoints } from '../../api/schemaPackageEndpoints';
import { schemaRequest, SchemaApiError } from '../../api/schemaHttpClient';

/** Spec section 33 result model. */
export type ValidationResult = { isValid: boolean; errors: string[]; warnings: string[] };

export type ValidationOutcome =
  | { status: 'completed'; result: ValidationResult }
  | { status: 'unavailable' }
  | { status: 'failed'; message: string };

const UNAVAILABLE_STATUSES = [404, 405, 501];

type ServerIssue = string | { message?: string; code?: string } | null | undefined;
type ServerValidationResult = { isValid?: boolean; errors?: ServerIssue[]; warnings?: ServerIssue[] } | null | undefined;

const toMessages = (items: ServerIssue[] | undefined): string[] =>
  (Array.isArray(items) ? items : [])
    .map((item) => (typeof item === 'string' ? item : item?.message ?? ''))
    .filter((message) => message.trim().length > 0);

/** Maps the server response to the section 33 model. The messages are the server's own and are not reworded. */
export function mapValidationResult(data: ServerValidationResult): ValidationResult | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const errors = toMessages(data.errors);
  const warnings = toMessages(data.warnings);
  return { isValid: typeof data.isValid === 'boolean' ? data.isValid : errors.length === 0, errors, warnings };
}

/**
 * Asks the server to validate the saved package. Package validation is server-owned: nothing is checked here.
 * A missing endpoint (404, 405, 501) is reported as unavailable instead of an error.
 */
export async function validatePackage(packageId: string): Promise<ValidationOutcome> {
  try {
    const data = await schemaRequest<ServerValidationResult>(schemaPackageEndpoints.validate(packageId), { method: 'POST' });
    const result = mapValidationResult(data);
    if (!result) return { status: 'failed', message: 'The server returned a validation result the editor could not read. Try again.' };
    return { status: 'completed', result };
  } catch (error) {
    if (error instanceof SchemaApiError) {
      if (UNAVAILABLE_STATUSES.includes(error.status)) return { status: 'unavailable' };
      return { status: 'failed', message: error.message };
    }
    return { status: 'failed', message: error instanceof Error ? error.message : 'Validation could not be run. Try again.' };
  }
}
