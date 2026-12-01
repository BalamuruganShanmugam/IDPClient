import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatDocumentType, formatSchemaName } from '@/shared/metadata';

describe('client metadata inference is removed (WP-S005R-01)', () => {
  it('the legacy documentMetadata.ts module no longer exists', () => {
    expect(existsSync(resolve(__dirname, 'documentMetadata.ts'))).toBe(false);
  });

  it('missing type does not default to Invoice', () => {
    expect(formatDocumentType(undefined)).toBe('—');
  });

  it('missing schema is not derived from the type or the file format', () => {
    expect(formatSchemaName(undefined)).toBe('—');
    expect(formatSchemaName(null)).not.toMatch(/Invoice Processing/);
  });
});
