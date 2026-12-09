import { describe, expect, it } from 'vitest';
import { REPOSITORY_COLUMNS, REPOSITORY_COLUMNS_WITH_EXPORT, columnAlign, columnWidth } from './repositoryColumns';

describe('Documents grid column plan', () => {
  it('totals exactly 100%, so the table never overflows its container and drifts from the header', () => {
    expect(REPOSITORY_COLUMNS.reduce((sum, c) => sum + c.width, 0)).toBe(100);
    expect(REPOSITORY_COLUMNS_WITH_EXPORT.reduce((sum, c) => sum + c.width, 0)).toBe(100);
  });
  it('gives every column a width and an explicit alignment', () => {
    for (const c of REPOSITORY_COLUMNS) {
      expect(c.width).toBeGreaterThan(0);
      expect(['Left', 'Center', 'Right']).toContain(c.align);
    }
  });
  it('keeps text left-aligned and short numeric columns centred (header and cell use the same value)', () => {
    expect(columnAlign('name')).toBe('Left');
    expect(columnAlign('status')).toBe('Left');
    expect(columnAlign('confidence')).toBe('Center');
    expect(columnAlign('actions')).toBe('Right');
    expect(columnWidth('name')).toBe('19%');
    expect(columnAlign('source')).toBe('Left');
  });
  it('has the nine visible columns, each once, ending with the row actions, and no Pages or schema Version column', () => {
    expect(REPOSITORY_COLUMNS.map((c) => c.key)).toEqual(['name', 'type', 'schema', 'source', 'status', 'confidence', 'created', 'updated', 'actions']);
    expect(REPOSITORY_COLUMNS_WITH_EXPORT.map((c) => c.key)).not.toContain('pages');
  });
});
