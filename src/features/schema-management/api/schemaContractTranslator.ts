// Client-to-server translation (D2) for the schema and export-mapping artifacts, per the server OpenAPI contract.
// Schema: the editor's `type`/`keywords` become the server's `dataType`/`hints` (one keyword per hint).
// Mapping: client transform names become the server's MappingTransform values.
import { parseKeywords } from '../workspace/schemaFieldModel';

type Rec = Record<string, unknown>;

const TRANSFORM_TO_SERVER: Record<string, string> = {
  None: 'none', DateISO: 'dateISO', Number: 'numberFormat', Currency: 'currency', Uppercase: 'uppercase', Lowercase: 'lowercase', Trim: 'trim',
};
const TRANSFORM_FROM_SERVER = Object.fromEntries(Object.entries(TRANSFORM_TO_SERVER).map(([k, v]) => [v, k]));

const isRec = (v: unknown): v is Rec => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

// Columns of a table and fields of a group (`children`) are translated the same way as top-level fields.
function fieldToServer(raw: unknown): Rec {
  const { type, keywords, hint, description, __rowId, children, multipleItems: _multipleItems, ...rest } = raw as Rec;
  const legacy = typeof hint === 'string' && hint ? hint : typeof description === 'string' ? description : '';
  const list = Array.isArray(keywords) ? keywords.filter((k): k is string => typeof k === 'string') : [legacy];
  const out: Rec = { ...rest, dataType: rest.dataType ?? type };
  const hints = parseKeywords(list);
  if (hints.length > 0) out.hints = hints;
  if (Array.isArray(children)) out.children = children.map(fieldToServer);
  return out;
}

function fieldFromServer(raw: unknown): Rec {
  const { dataType, hints, hint, description, children, multipleItems: _multipleItems, ...rest } = raw as Rec;
  const stored = Array.isArray(hints) ? hints.filter((h): h is string => typeof h === 'string') : [typeof hint === 'string' ? hint : ''];
  const out: Rec = { ...rest, type: rest.type ?? dataType };
  const keywords = parseKeywords(stored);
  if (keywords.length > 0) out.keywords = keywords;
  // The server always sends `children`; an empty list on a simple field is noise in the editor and the JSON view.
  if (Array.isArray(children) && children.length > 0) out.children = children.map(fieldFromServer);
  return out;
}

export function schemaToServer(content: unknown): unknown {
  if (!isRec(content) || !Array.isArray(content.fields)) return content;
  return { ...content, fields: content.fields.map(fieldToServer) };
}

export function schemaFromServer(content: Rec | undefined): Rec | undefined {
  if (!content || !Array.isArray(content.fields)) return content;
  return { ...content, fields: content.fields.map(fieldFromServer) };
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
