import { describe, expect, it } from 'vitest';
import { schemaDesignerMock } from '../mocks/schemaWorkspaceMock';

describe('schema workspace models', () => {
  it('provides schema definition fields and package metadata for the designer', () => {
    expect(schemaDesignerMock.definition.fields).toHaveLength(1);
    expect(schemaDesignerMock.packageSource).toBe('System');
    expect(schemaDesignerMock.archived).toBe(false);
  });
});
