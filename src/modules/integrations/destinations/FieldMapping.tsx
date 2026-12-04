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
  JSON: 'Rename JSON keys or untick a field to leave it out. Values are sent as reviewed. Tables are sent as arrays of rows.',
  XML: 'Rename XML elements or untick a field to leave it out. Values are sent as reviewed. Table rows are sent as <Row> elements.',
  CSV: 'One record per document. Rename column headers or untick a field to leave it out. Table values become columns such as LineItems[1].Amount.',
  Excel: 'One workbook per document: a Document sheet for the fields and one sheet per table. Rename headers or untick a field to leave it out.',
};

type Segment = { name: string; table: boolean };

const styleOf = (format: string): OutputStyle => (format === 'XML' || format === 'CSV' || format === 'Excel' ? format : 'JSON');

/** The Include, name and output cells of one field, shared by the fields table and the table/group cards. */
function FieldRow({ node, label, rule, off, parentExcluded, segments, style, onChange }: {
  node: PayloadNode; label: string; rule: FieldRule; off: boolean; parentExcluded: boolean; segments: Segment[]; style: OutputStyle;
  onChange: (path: string, patch: FieldRule) => void;
}) {
  const typed = rule.name?.trim();
  const problem = typed ? checkName(typed, style) : null;
  return (
    <tr style={off ? { opacity: 0.55 } : undefined}>
      <td style={{ textAlign: 'center', width: 60 }}>
        <input type="checkbox" aria-label={`Include ${node.path}`} checked={!rule.exclude} disabled={parentExcluded} onChange={(e) => onChange(node.path, { exclude: !e.target.checked })} />
      </td>
      <td>{label}</td>
      <td>
        <input type="text" className="mono" aria-label={`${NAME_LABEL[style]} for ${node.path}`} placeholder={node.name} value={rule.name ?? ''} disabled={off}
          aria-invalid={problem ? true : undefined} title={problem ?? undefined} onChange={(e) => onChange(node.path, { name: e.target.value })} />
      </td>
      <td className="mono" style={{ fontSize: 12 }}>{off ? <span className="note">Not sent</span> : outputPath(segments, style)}</td>
    </tr>
  );
}

export function FieldMapping({ tree, rules, format, onChange }: Props) {
  const style = styleOf(format);
  if (tree.length === 0) return <p className="note">Choose a document schema to map its fields.</p>;

  const ruleOf = (n: PayloadNode): FieldRule => rules[n.path] ?? {};
  const seg = (n: PayloadNode): Segment => ({ name: ruleOf(n).name?.trim() || n.name, table: n.kind === 'table' });
  const setAll = (exclude: boolean) => tree.forEach((n) => onChange(n.path, { exclude }));

  // Single values sit in the fields table; every table and group, however deep, gets its own card.
  const fields = tree.filter((n) => n.kind === 'value');
  const cards: { node: PayloadNode; parents: PayloadNode[] }[] = [];
  const collect = (nodes: PayloadNode[], parents: PayloadNode[]) => nodes.forEach((n) => {
    if (n.kind === 'value') return;
    cards.push({ node: n, parents });
    collect(n.children, [...parents, n]);
  });
  collect(tree, []);

  const row = (n: PayloadNode, parents: PayloadNode[], label = n.label) => {
    const parentExcluded = parents.some((p) => ruleOf(p).exclude);
    return (
      <FieldRow key={n.path} node={n} label={label} rule={ruleOf(n)} off={parentExcluded || !!ruleOf(n).exclude} parentExcluded={parentExcluded}
        segments={[...parents.map(seg), seg(n)]} style={style} onChange={onChange} />
    );
  };

  return (
    <>
      <div className="bar" style={{ marginBottom: 8 }}>
        <span className="note">{HINT[style]}</span>
        <span className="sp1" />
        <button type="button" className="btn sm" onClick={() => setAll(false)}>Include all</button>
        <button type="button" className="btn sm" onClick={() => setAll(true)}>Exclude all</button>
      </div>

      {fields.length > 0 && (
        <section aria-label="Document fields">
          <h4 style={{ margin: '4px 0 6px', fontSize: 13 }}>Fields</h4>
          <div className="tw">
            <table aria-label="Field mapping">
              <thead><tr><th style={{ width: 60 }}>Include</th><th>Extracted Field</th><th>{NAME_LABEL[style]}</th><th>Output</th></tr></thead>
              <tbody>{fields.map((n) => row(n, []))}</tbody>
            </table>
          </div>
        </section>
      )}

      {cards.map(({ node, parents }) => {
        const rule = ruleOf(node);
        const parentExcluded = parents.some((p) => ruleOf(p).exclude);
        const off = parentExcluded || !!rule.exclude;
        const values = node.children.filter((c) => c.kind === 'value');
        const typed = rule.name?.trim();
        const problem = typed ? checkName(typed, style) : null;
        const where = parents.length ? ` in ${parents.map((p) => p.label).join(' › ')}` : '';
        return (
          <fieldset key={node.path} aria-label={`${node.kind === 'table' ? 'Table' : 'Group'} ${node.path}`}
            style={{ marginTop: 12, border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, padding: 10, opacity: parentExcluded ? 0.55 : undefined }}>
            <legend style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
              <b>{node.label}</b>
              <span className={`pill ${node.kind === 'table' ? 'p-acc' : 'p-n'}`}>{node.kind === 'table' ? `Table · ${values.length} column${values.length === 1 ? '' : 's'}` : 'Group'}</span>
              {where ? <span className="note">{where}</span> : null}
            </legend>
            <div className="bar" style={{ marginBottom: 8, gap: 12 }}>
              <label className="tog" style={{ margin: 0 }}>
                <input type="checkbox" aria-label={`Include ${node.path}`} checked={!rule.exclude} disabled={parentExcluded} onChange={(e) => onChange(node.path, { exclude: !e.target.checked })} />
                <span>Include this {node.kind}</span>
              </label>
              <div className="f" style={{ margin: 0, minWidth: 220 }}>
                <input type="text" className="mono" aria-label={`${NAME_LABEL[style]} for ${node.path}`} placeholder={node.name} value={rule.name ?? ''} disabled={off}
                  aria-invalid={problem ? true : undefined} title={problem ?? undefined} onChange={(e) => onChange(node.path, { name: e.target.value })} />
              </div>
              <span className="mono note" style={{ fontSize: 12 }}>{off ? 'Not sent' : outputPath([...parents.map(seg), seg(node)], style)}</span>
            </div>
            {values.length > 0 && !off && (
              <div className="tw">
                <table aria-label={`Columns of ${node.path}`}>
                  <thead><tr><th style={{ width: 60 }}>Include</th><th>{node.kind === 'table' ? 'Column' : 'Field'}</th><th>{NAME_LABEL[style]}</th><th>Output</th></tr></thead>
                  <tbody>{values.map((c) => row(c, [...parents, node]))}</tbody>
                </table>
              </div>
            )}
            {values.length === 0 && !off ? <p className="note" style={{ margin: 0 }}>Its tables and groups are listed below.</p> : null}
          </fieldset>
        );
      })}
    </>
  );
}
