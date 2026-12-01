import { describe, expect, it } from 'vitest';
import { buildSamplePayload, resolveExportMappings, validateExportMapping, withExportDefaults } from '../components/MappingEntriesPanel';

const fields = [{ name: 'invoiceNumber', required: true }, { name: 'currency' }];

describe('export mapping', () => {
  it('derives rows from schema fields with defaults', () => {
    expect(resolveExportMappings({}, fields)).toEqual([
      { schemaFieldName: 'invoiceNumber', apiFieldName: 'invoiceNumber', transform: 'None', required: true },
      { schemaFieldName: 'currency', apiFieldName: 'currency', transform: 'None', required: false },
    ]);
  });
  it('keeps saved values and builds the preview', () => {
    const saved = { mappings: [{ schemaFieldName: 'invoiceNumber', apiFieldName: 'invoiceNo', transform: 'Trim', required: true, defaultValue: 'x' }] };
    const m = resolveExportMappings(saved, fields);
    expect(m[0]).toMatchObject({ apiFieldName: 'invoiceNo', transform: 'Trim', defaultValue: 'x' });
    expect(buildSamplePayload(m)).toEqual({ invoiceNo: '{{invoiceNumber}}', currency: '{{currency}}' });
  });
  it('requires an endpoint and unique property names', () => {
    expect(validateExportMapping({}, fields).endpoint).toBe('API Endpoint URL is required.');
    const dup = { apiConfiguration: { endpointUrl: 'https://a.b/c' }, mappings: [{ schemaFieldName: 'currency', apiFieldName: 'invoiceNumber' }] };
    expect(validateExportMapping(dup, fields).summary).toHaveLength(1);
    expect(withExportDefaults(dup, fields).destinationType).toBe('CustomApi');
  });

  describe('save rules', () => {
    const url = { apiConfiguration: { endpointUrl: 'https://a.b/c' } };
    it('blocks a missing destination', () => {
      expect(validateExportMapping({ mappings: [] }, fields).summary).toContain('API Endpoint URL is required.');
    });
    it('blocks a mapping to a schema field that does not exist', () => {
      const result = validateExportMapping({ ...url, mappings: [{ schemaFieldName: 'gone', apiFieldName: 'gone' }] }, fields);
      expect(result.summary.join(' ')).toContain('"gone" refers to a schema field that does not exist');
    });
    it('blocks a required field with no API property name', () => {
      const result = validateExportMapping({ ...url, mappings: [{ schemaFieldName: 'invoiceNumber', apiFieldName: '  ' }] }, fields);
      expect(result.names.invoiceNumber).toBe('API Property Name is required.');
      expect(result.summary).toContain('invoiceNumber: A required field must be mapped to an API property.');
    });
    it('blocks two fields sent to the same API property', () => {
      const result = validateExportMapping({ ...url, mappings: [{ schemaFieldName: 'currency', apiFieldName: 'invoiceNumber' }] }, fields);
      expect(result.names.currency).toBe('API Property Name must be unique.');
      expect(result.summary).toHaveLength(1);
    });
    it('only warns for an optional field left unmapped', () => {
      const result = validateExportMapping({ ...url, mappings: [{ schemaFieldName: 'invoiceNumber', apiFieldName: 'no' }, { schemaFieldName: 'currency', apiFieldName: '' }] }, fields);
      expect(result.summary).toEqual([]);
      expect(result.warnings.join(' ')).toContain('currency: optional field has no API property name');
    });
    it('only warns for a schema field missing from an existing mapping, and not at all for a fresh package', () => {
      const partial = validateExportMapping({ ...url, mappings: [{ schemaFieldName: 'invoiceNumber', apiFieldName: 'no' }] }, fields);
      expect(partial.summary).toEqual([]);
      expect(partial.warnings.join(' ')).toContain('currency: schema field is not in the saved mapping yet');
      expect(validateExportMapping(url, fields)).toMatchObject({ summary: [], warnings: [] });
    });
  });
});
