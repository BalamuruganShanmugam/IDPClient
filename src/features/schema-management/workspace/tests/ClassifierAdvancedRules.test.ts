import { describe, expect, it } from 'vitest';
import { tryRules } from '../components/ClassifierAdvancedRules';

describe('tryRules matches like the server', () => {
  const rules = { keywords: ['bill to', 'tax'], regexPatterns: ['INV-\\d+'], examplePhrases: ['Thank you for shopping'] };

  it('matches keywords as whole words, ignoring case and punctuation', () => {
    expect(tryRules(rules, 'BILL   TO: Acme').keywords).toEqual(['bill to']);
    expect(tryRules(rules, 'billtoday taxation').keywords).toEqual([]);
  });

  it('matches phrases as whole phrases', () => {
    expect(tryRules(rules, 'Thank you for shopping!').phrases).toEqual(['Thank you for shopping']);
    expect(tryRules(rules, 'Thank you for shoppingcart').phrases).toEqual([]);
  });

  it('runs regex patterns on the original text', () => {
    expect(tryRules(rules, 'Ref INV-1234').patterns).toEqual(['INV-\\d+']);
    expect(tryRules(rules, 'Ref INV 1234').patterns).toEqual([]);
  });
});
