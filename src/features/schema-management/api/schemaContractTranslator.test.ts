import { describe, expect, it } from 'vitest';
import { mappingFromServer, mappingToServer, schemaFromServer, schemaToServer } from './schemaContractTranslator';

describe('schemaContractTranslator', () => {
  it('sends dataType and hints, not type/hint', () => {
    const out = schemaToServer({ fields: [{ name: 'a', type: 'currency', hint: 'h', description: 'h', required: true, __rowId: 'x' }] }) as { fields: Record<string, unknown>[] };
    expect(out.fields[0]).toEqual({ name: 'a', dataType: 'currency', required: true, hints: ['h'] });
  });
  it('round-trips schema fields', () => {
    const server = schemaToServer({ fields: [{ name: 'a', type: 'date', hint: 'x' }] }) as Record<string, unknown>;
    const back = schemaFromServer(server) as { fields: Record<string, unknown>[] };
    expect(back.fields[0]).toMatchObject({ name: 'a', type: 'date', hint: 'x' });
  });
  it('maps transform names both ways', () => {
    const s = mappingToServer({ mappings: [{ transform: 'Number' }, { transform: 'None' }] }) as { mappings: { transform: string }[] };
    expect(s.mappings.map((m) => m.transform)).toEqual(['numberFormat', 'none']);
    const c = mappingFromServer(s as never) as { mappings: { transform: string }[] };
    expect(c.mappings.map((m) => m.transform)).toEqual(['Number', 'None']);
  });
});
