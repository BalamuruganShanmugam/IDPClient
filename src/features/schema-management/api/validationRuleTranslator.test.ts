import { describe, expect, it } from 'vitest';
import { fromServerRules, toServerRules } from './validationRuleTranslator';

describe('validationRuleTranslator', () => {
  const rows = [
    { fieldName: 'a', required: true, validationType: 'Regex', rule: '^x$', minimumConfidence: 85 },
    { fieldName: 'b', required: false, validationType: 'Number', rule: '1:9', minimumConfidence: 85 },
    { fieldName: 'c', required: false, validationType: 'Length', rule: '2-5', minimumConfidence: 85 },
    { fieldName: 'd', required: false, validationType: 'None', minimumConfidence: 85 },
  ];
  it('emits server ruleType/parameters', () => {
    const out = toServerRules({ rules: rows });
    expect(out.map((r) => r.ruleType)).toEqual(['required', 'pattern', 'range', 'minLength', 'maxLength', 'custom']);
    expect(out[1].parameters).toMatchObject({ pattern: '^x$' });
    expect(out.every((r) => !('validationType' in r))).toBe(true);
  });
  it('round-trips rows', () => {
    expect((fromServerRules(toServerRules({ rules: rows })) as { rules: unknown[] }).rules).toMatchObject(rows);
  });
});
