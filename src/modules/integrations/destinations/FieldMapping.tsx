import { FIELD_FORMATS } from './destinationConfig';
import { NAME_LABEL, checkName, outputPath, type FieldRule, type FieldRules, type OutputStyle, type PayloadNode } from './payloadMapping';

type Props = {
  /** The chosen schema's fields as they appear in the payload. */
  tree: PayloadNode[];
  rules: FieldRules;
  /** The file or payload type; names, hints and the output column follow it. */
  format: string;
  onChange: (path: string, patch: FieldRule) => void;
};

const HINT: Record<OutputStyle, string> = {
  JSON: 'Rename JSON keys, set a value format, or untick a field to leave it out. Tables are sent as arrays of rows.',
  XML: 'Rename XML elements, set a value format, or untick a field to leave it out. Table rows are sent as <Row> elements.',
  CSV: 'One record per document. Rename column headers, set a value format, or untick a field to leave it out. Table values become columns such as LineItems[1].Amount.',
  Excel: 'One record per document. Rename column headers, set a value format, or untick a field to leave it out. Table values become columns such as LineItems[1].Amount.',
};

const KIND_NOTE: Record<PayloadNode['kind'], string> = { value: '', group: 'group', table: 'table' };

type Row = { node: PayloadNode; depth: number; parentExcluded: boolean; segments: { name: string; table: boolean }[] };

const styleOf = (format: string): OutputStyle => (format === 'XML' || format === 'CSV' || format === 'Excel' ? format : 'JSON');

export function FieldMapping({ tree, rules, format, onChange }: Props) {
  const style = styleOf(format);
  const rows: Row[] = [];
  const walk = (nodes: PayloadNode[], depth: number, parentExcluded: boolean, parent: Row['segments']) => {
    for (const node of nodes) {
      const rule = rules[node.path];
      const segments = [...parent, { name: rule?.name?.trim() || node.name, table: node.kind === 'table' }];
      rows.push({ node, depth, parentExcluded, segments });
      walk(node.children, depth + 1, parentExcluded || !!rule?.exclude, segments);
    }
  };
  walk(tree, 0, false, []);

  if (tree.length === 0) return <p className="note">Choose a document schema to map its fields.</p>;

  const setAll = (exclude: boolean) => tree.forEach((n) => onChange(n.path, { exclude }));

  return (
    <>
      <div className="bar" style={{ marginBottom: 8 }}>
        <span className="note">{HINT[style]}</span>
        <span className="sp1" />
        <button type="button" className="btn sm" onClick={() => setAll(false)}>Include all</button>
        <button type="button" className="btn sm" onClick={() => setAll(true)}>Exclude all</button>
      </div>
      <div className="tw" style={{ maxHeight: 340, overflow: 'auto' }}>
        <table aria-label="Field mapping">
          <thead><tr><th style={{ width: 60 }}>Include</th><th>Extracted Field</th><th>{NAME_LABEL[style]}</th><th>Format</th><th>Output</th></tr></thead>
          <tbody>{rows.map(({ node, depth, parentExcluded, segments }) => {
            const rule = rules[node.path] ?? {};
            const off = parentExcluded || !!rule.exclude;
            const typed = rule.name?.trim();
            const problem = typed ? checkName(typed, style) : null;
            return (
              <tr key={node.path} style={off ? { opacity: 0.55 } : undefined}>
                <td style={{ textAlign: 'center' }}>
                  <input type="checkbox" aria-label={`Include ${node.path}`} checked={!rule.exclude} disabled={parentExcluded} onChange={(e) => onChange(node.path, { exclude: !e.target.checked })} />
                </td>
                <td style={{ paddingLeft: 8 + depth * 18 }}>
                  {node.label} {KIND_NOTE[node.kind] ? <span className="note">({KIND_NOTE[node.kind]})</span> : null}
                </td>
                <td>
                  <input type="text" className="mono" aria-label={`${NAME_LABEL[style]} for ${node.path}`} placeholder={node.name} value={rule.name ?? ''} disabled={off}
                    aria-invalid={problem ? true : undefined} title={problem ?? undefined} onChange={(e) => onChange(node.path, { name: e.target.value })} />
                </td>
                <td>
                  {node.kind === 'value' ? (
                    <select aria-label={`Format for ${node.path}`} value={rule.format ?? ''} disabled={off} onChange={(e) => onChange(node.path, { format: e.target.value })}>
                      {FIELD_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  ) : <span className="note">-</span>}
                </td>
                <td className="mono" style={{ fontSize: 12 }}>{off ? <span className="note">Not sent</span> : outputPath(segments, style)}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}
