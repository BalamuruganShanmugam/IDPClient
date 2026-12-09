import { describe, expect, it } from 'vitest';
import { hasExtractedData } from './DocumentMoreMenu';

describe('hasExtractedData', () => {
  it('is false only while the document is still processing; the server decides for every other state', () => {
    expect(hasExtractedData('Processing')).toBe(false);
    for (const status of ['ReviewRequired', 'InReview', 'Completed', 'Rejected', 'Failed', null, undefined]) {
      expect(hasExtractedData(status)).toBe(true);
    }
  });
});
