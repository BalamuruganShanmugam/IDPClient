// Client-to-server translation (D2) for the schema and export-mapping artifacts, per the server OpenAPI contract.
// Schema: the editor's `type`/`hint` become the server's `dataType`/`hints`.
// Mapping: client transform names become the server's MappingTransform values.
type Rec = Record<string, unknown>;

const TRANSFORM_TO_SERVER: Record<string, string> = {
  None: 'none', DateISO: 'dateISO', Number: 'numberFormat', Currency: 'currency', Uppercase: 'uppercase', Lowercase: 'lowercase', Trim: 'trim',
};
const TRANSFORM_FROM_SERVER = Object.fromEntries(Object.entries(TRANSFORM_TO_SERVER).map(([k, v]) => [v, k]));

const isRec = (v: unknown): v is Rec => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function schemaToServer(content: unknown): unknown {
  if (!isRec(content) || !Array.isArray(content.fields)) return content;
  const fields = content.fields.map((raw) => {
    const { type, hint, description, __rowId, ...rest } = raw as Rec;
    const text = typeof hint === 'string' && hint ? hint : typeof description === 'string' ? description : '';
    const out: Rec = { ...rest, dataType: rest.dataType ?? type };
    if (text) out.hints = [text];
    return out;
  });
  return { ...content, fields };
}

export function schemaFromServer(content: Rec | undefined): Rec | undefined {
  if (!content || !Array.isArray(content.fields)) return content;
  const fields = content.fields.map((raw) => {
    const { dataType, hints, ...rest } = raw as Rec;
    const hint = Array.isArray(hints) && typeof hints[0] === 'string' ? hints[0] : (rest.hint as string | undefined);
    const out: Rec = { ...rest, type: rest.type ?? dataType };
    if (hint) { out.hint = hint; out.description = hint; }
    return out;
  });
  return { ...content, fields };
}

function mapTransforms(content: unknown, table: Record<string, string>): unknown {
  if (!isRec(content) || !Array.isArray(content.mappings)) return content;
  return {
    ...content,
    mappings: content.mappings.map((m) => (isRec(m) && typeof m.transform === 'string' ? { ...m, transform: table[m.transform] ?? m.transform } : m)),
  };
}
export const mappingToServer = (content: unknown) => mapTransforms(content, TRANSFORM_TO_SERVER);
export const mappingFromServer = (content: Rec | undefined) => mapTransforms(content, TRANSFORM_FROM_SERVER) as Rec | undefined;
