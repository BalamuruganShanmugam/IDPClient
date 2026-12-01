import { describe, expect, it } from 'vitest';
import { readReviewSettings, resolveValidationRules, validateRule, validateValidationSettings, withValidationDefaults } from '../components/ValidationPanel';

const fields = [{ name: 'accountNumber', required: true }, { name: 'customerName' }];

describe('validation rules', () => {
  it('derives one row per schema field with required defaults', () => {
    const rules = resolveValidationRules({}, fields);
    expect(rules.map((r) => [r.fieldName, r.required, r.validationType])).toEqual([['accountNumber', true, 'None'], ['customerName', false, 'None']]);
  });
  it('keeps saved rules and reads wrapped JSON', () => {
    const content = { validation: { rules: [{ fieldName: 'accountNumber', required: true, validationType: 'Regex', rule: '^[0-9]+$', minimumConfidence: 90 }] } };
    expect(resolveValidationRules(content, fields)[0]).toMatchObject({ validationType: 'Regex', rule: '^[0-9]+$', minimumConfidence: 90 });
    expect(readReviewSettings(content).requireManualReview).toBe(true);
  });
  it('validates rule inputs', () => {
    const base = { fieldName: 'f', required: false };
    expect(validateRule({ ...base, validationType: 'Regex', rule: '' })).toHaveLength(1);
    expect(validateRule({ ...base, validationType: 'List', rule: ' , ' })).toHaveLength(1);
    expect(validateRule({ ...base, validationType: 'Length', rule: '20-5' })).toEqual(['Minimum Length cannot exceed Maximum Length.']);
    expect(validateRule({ ...base, validationType: 'None', minimumConfidence: 101 })).toHaveLength(1);
  });
  it('requires at least one validation-enabled field and writes defaults', () => {
    expect(validateValidationSettings({}, [{ name: 'a' }]).summary).toHaveLength(1);
    expect(validateValidationSettings({}, fields).summary).toEqual([]);
    expect(withValidationDefaults({}, fields)).toMatchObject({ reviewSettings: { blockExportOnValidationFailure: true } });
  });
});
