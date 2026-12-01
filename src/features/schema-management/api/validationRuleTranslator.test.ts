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
    // The engine reads "value" for length bounds and a "confidence" marker for a field with only a threshold.
    expect(out.filter((r) => r.ruleType === 'minLength')[0].parameters).toMatchObject({ value: 2 });
    expect(out[5].parameters).toMatchObject({ kind: 'confidence' });
    expect(out.filter((r) => r.minimumConfidence === 85).map((r) => r.fieldName)).toEqual(['a', 'b', 'c', 'd']);
    expect(out.every((r) => /^[A-Za-z][A-Za-z0-9_-]*$/.test(r.id))).toBe(true);
    expect(out[1].parameters).toMatchObject({ pattern: '^x$' });
    expect(out.every((r) => !('validationType' in r))).toBe(true);
  });
  it('round-trips rows', () => {
    expect((fromServerRules(toServerRules({ rules: rows })) as { rules: unknown[] }).rules).toMatchObject(rows);
  });
  it('sends list, date, number-only and nested column totals in the engine\'s own shape (FR-7D.6)', () => {
    const out = toServerRules({ rules: [
      { fieldName: 'Currency', validationType: 'List', rule: 'USD, EUR' },
      { fieldName: 'InvoiceDate', validationType: 'Date', rule: 'AnyDate' },
      { fieldName: 'LineItems.Amount', validationType: 'Number', rule: '', totalField: 'SubtotalAmount' },
    ] });
    expect(out.map((r) => [r.fieldName, r.ruleType])).toEqual([['Currency', 'list'], ['InvoiceDate', 'date'], ['LineItems.Amount', 'custom'], ['LineItems.Amount', 'columnSum']]);
    expect(out[0].parameters).toMatchObject({ values: ['USD', 'EUR'] });
    expect(out[3].parameters).toMatchObject({ totalField: 'SubtotalAmount', tolerance: 0.01 });
    expect(out[3].id).toBe('LineItems_Amount-columnSum');
    expect((fromServerRules(out) as { rules: Array<{ fieldName: string; totalField?: string }> }).rules.find((r) => r.fieldName === 'LineItems.Amount')?.totalField).toBe('SubtotalAmount');
  });
});
