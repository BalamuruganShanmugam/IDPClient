import { describe, expect, it } from 'vitest';
import { SNIPPET_LANGUAGES, buildSnippet } from './apiSourceSnippets';

const endpoint = 'https://idp.company.com/api/v1/inbound/src_test';

describe('buildSnippet', () => {
  it.each(SNIPPET_LANGUAGES.map((l) => l.value))('%s contains the endpoint and never a credential', (language) => {
    for (const signing of [false, true]) {
      const text = buildSnippet(language, endpoint, signing);
      expect(text).toContain(endpoint);
      expect(text).toContain('X-Api-Key');
      expect(text).not.toMatch(/bdi_[A-Za-z0-9]{8,}/);
    }
  });

  it('adds signature headers only when signing is on', () => {
    for (const l of SNIPPET_LANGUAGES) {
      expect(buildSnippet(l.value, endpoint, false)).not.toContain('X-Signature');
      expect(buildSnippet(l.value, endpoint, true)).toContain('X-Signature');
    }
  });

  it('plain cURL sends the file as multipart', () => {
    expect(buildSnippet('curl', endpoint, false)).toContain('-F "file=@invoice.pdf"');
  });
});
