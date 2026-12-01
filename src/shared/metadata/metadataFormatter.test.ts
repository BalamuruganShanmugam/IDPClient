import { describe, expect, it } from 'vitest';
import {
  CONFIDENCE_NOT_AVAILABLE,
  MISSING_TEXT,
  confidenceAriaLabel,
  formatConfidence,
  formatDocumentMetadata,
  formatDocumentType,
  formatLifecycleStatus,
  formatSchemaName,
  formatSchemaVersion,
} from './metadataFormatter';

describe('metadata formatter (S-005R 15.2, 15.4)', () => {
  describe('document type', () => {
    it('shows the server value', () => {
      expect(formatDocumentType('Purchase Order')).toBe('Purchase Order');
    });
    it.each([null, undefined, '', '   '])('shows a dash for %j', (v) => {
      expect(formatDocumentType(v)).toBe(MISSING_TEXT);
    });
    it('treats Unknown as a real result', () => {
      expect(formatDocumentType('Unknown')).toBe('Unknown');
    });
    it('never invents a type from a file format', () => {
      expect(formatDocumentType('PDFDocument')).toBe('PDFDocument');
      expect(formatDocumentType(undefined)).not.toMatch(/invoice|pdf/i);
    });
  });

  describe('schema name', () => {
    it('shows the server value', () => {
      expect(formatSchemaName('Tax Processing')).toBe('Tax Processing');
    });
    it.each([null, undefined, ''])('shows a dash for %j', (v) => {
      expect(formatSchemaName(v)).toBe(MISSING_TEXT);
    });
    it('never derives a schema from the type', () => {
      expect(formatDocumentMetadata({ documentType: 'Invoice' }).schemaName).toBe(MISSING_TEXT);
    });
  });

  describe('schema version', () => {
    it('shows the server value', () => {
      expect(formatSchemaVersion('1.0')).toBe('1.0');
    });
    it.each([null, undefined, ''])('shows the missing placeholder for %j', (v) => {
      expect(formatSchemaVersion(v)).toBe(MISSING_TEXT);
    });
  });

  describe('classification confidence (server range 0.0 to 1.0)', () => {
    it.each([
      [0, '0%'],
      [0.25, '25%'],
      [0.5, '50%'],
      [0.62, '62%'],
      [0.65, '65%'],
      [1, '100%'],
    ])('%s -> %s', (value, text) => {
      expect(formatConfidence(value)).toBe(text);
    });
    it.each([
      [98, '98%'],
      [100, '100%'],
      [150, '100%'],
      [-0.4, '0%'],
    ])('keeps %s inside 0 to 100 (%s)', (value, text) => {
      expect(formatConfidence(value)).toBe(text);
    });
    it.each([null, undefined, Number.NaN])('shows Not Available for %s', (v) => {
      expect(formatConfidence(v)).toBe(CONFIDENCE_NOT_AVAILABLE);
      expect(CONFIDENCE_NOT_AVAILABLE).toBe('Not Available');
    });
    it('treats 0 as a real value, not missing', () => {
      expect(formatConfidence(0)).toBe('0%');
    });
    it('does not alter the value it is given', () => {
      const input = 0.62;
      formatConfidence(input);
      expect(input).toBe(0.62);
    });
    it('gives a screen reader friendly label', () => {
      expect(confidenceAriaLabel(0.62)).toBe('Classification confidence 62 percent');
      expect(confidenceAriaLabel(null)).toBe('Classification confidence not available');
    });
  });

  describe('lifecycle status', () => {
    it.each(['Uploaded', 'Processing', 'Ready', 'ReviewRequired', 'Completed', 'Failed', 'Archived'])('shows %s as received', (s) => {
      expect(formatLifecycleStatus(s)).toBe(s);
    });
    it('shows an unknown value as received', () => {
      expect(formatLifecycleStatus('SomethingNew')).toBe('SomethingNew');
    });
    it.each([null, undefined, ''])('shows a dash for %j', (v) => {
      expect(formatLifecycleStatus(v)).toBe(MISSING_TEXT);
    });
  });

  describe('model', () => {
    it('formats a full server record', () => {
      expect(
        formatDocumentMetadata({
          documentType: 'Invoice',
          classificationConfidence: 0.62,
          schemaName: 'Invoice Processing',
          schemaVersion: '1.0',
          lifecycleStatus: 'Ready',
        }),
      ).toEqual({
        documentType: 'Invoice',
        classificationConfidence: '62%',
        schemaName: 'Invoice Processing',
        schemaVersion: '1.0',
        lifecycleStatus: 'Ready',
      });
    });
    it('formats an empty record with placeholders only', () => {
      expect(formatDocumentMetadata({})).toEqual({
        documentType: '—',
        classificationConfidence: 'Not Available',
        schemaName: '—',
        schemaVersion: '—',
        lifecycleStatus: '—',
      });
    });
    it('never returns null, undefined or an empty string', () => {
      const out = Object.values(formatDocumentMetadata({ documentType: null, schemaName: '' }));
      for (const v of out) expect(v).toMatch(/\S/);
    });
  });
});
