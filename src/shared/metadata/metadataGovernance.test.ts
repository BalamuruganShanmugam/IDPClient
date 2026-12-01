import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { DocumentMetadata } from './documentMetadata.types';
import type { ReviewQueueItem } from '@/features/review-workspace/types/review';

const SRC = join(__dirname, '..', '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) && !p.includes('/test/')) out.push(p);
  }
  return out;
}
const files = sourceFiles(SRC).map((p) => ({ path: relative(SRC, p), text: readFileSync(p, 'utf8') }));
const outsideFoundation = files.filter((f) => !f.path.startsWith('shared/metadata/'));

describe('metadata governance (M1-R1)', () => {
  it('R1: no metadata type casts', () => {
    const re = /as \{[^}]*\b(documentType|schemaName|schemaVersion|classificationConfidence|lifecycleStatus)\b/;
    expect(outsideFoundation.filter((f) => re.test(f.text)).map((f) => f.path)).toEqual([]);
  });

  it('R1: ReviewQueueItem declares the server metadata fields', () => {
    expectTypeOf<ReviewQueueItem['documentType']>().toEqualTypeOf<DocumentMetadata['documentType']>();
    expectTypeOf<ReviewQueueItem['schemaName']>().toEqualTypeOf<DocumentMetadata['schemaName']>();
    expectTypeOf<ReviewQueueItem['schemaVersion']>().toEqualTypeOf<DocumentMetadata['schemaVersion']>();
  });

  it('R1: the client never builds a schema name from the document type', () => {
    expect(outsideFoundation.filter((f) => /documentType\}\s*Processing/.test(f.text)).map((f) => f.path)).toEqual([]);
  });

  it('R2: the 0..1 to percent conversion exists only in the shared module', () => {
    const re = /confidence[A-Za-z.?]*\)?\s*(\?\?\s*0\)?)?\s*\*\s*100|Math\.round\(\s*confidence\s*\*\s*100/i;
    expect(outsideFoundation.filter((f) => re.test(f.text)).map((f) => f.path)).toEqual([]);
  });

  it('R6: consumers define no placeholder strings of their own', () => {
    const re = /['"`](Not Available|Default)['"`]/;
    expect(outsideFoundation.filter((f) => re.test(f.text)).map((f) => f.path)).toEqual([]);
  });

  it('R6: the foundation imports nothing outside itself', () => {
    const bad = files
      .filter((f) => f.path.startsWith('shared/metadata/'))
      .filter((f) => /from '(@\/|\.\.\/)/.test(f.text))
      .map((f) => f.path);
    expect(bad).toEqual([]);
  });
});
