import { describe, expect, it } from 'vitest';
import { mappingFromServer, mappingToServer, schemaFromServer, schemaToServer } from './schemaContractTranslator';

describe('schemaContractTranslator', () => {
  it('sends dataType and one hint per keyword, not type/keywords', () => {
    const out = schemaToServer({ fields: [{ name: 'a', type: 'number', keywords: ['Invoice No', 'Inv #', 'invoice no'], required: true, __rowId: 'x' }] }) as { fields: Record<string, unknown>[] };
    expect(out.fields[0]).toEqual({ name: 'a', dataType: 'number', required: true, hints: ['Invoice No', 'Inv #'] });
  });
  it('reads an old single description as comma-separated keywords', () => {
    const back = schemaFromServer({ fields: [{ name: 'a', dataType: 'string', hints: ['Qty, Quantity'] }] }) as { fields: Record<string, unknown>[] };
    expect(back.fields[0]).toMatchObject({ keywords: ['Qty', 'Quantity'] });
    expect(back.fields[0]).not.toHaveProperty('hint');
  });
  it('round-trips schema fields', () => {
    const server = schemaToServer({ fields: [{ name: 'a', type: 'date', keywords: ['x'] }] }) as Record<string, unknown>;
    const back = schemaFromServer(server) as { fields: Record<string, unknown>[] };
    expect(back.fields[0]).toMatchObject({ name: 'a', type: 'date', keywords: ['x'] });
  });
  it('maps transform names both ways', () => {
    const s = mappingToServer({ mappings: [{ transform: 'Number' }, { transform: 'None' }] }) as { mappings: { transform: string }[] };
    expect(s.mappings.map((m) => m.transform)).toEqual(['numberFormat', 'none']);
    const c = mappingFromServer(s as never) as { mappings: { transform: string }[] };
    expect(c.mappings.map((m) => m.transform)).toEqual(['Number', 'None']);
  });
});
