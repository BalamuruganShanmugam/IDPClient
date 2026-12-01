// Test assets editor. Tests are configuration records (sample file name, expected classification/schema/JSON);
// the client does not run them: no test runtime exists on the server yet (spec 13.4).
type TestRow = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function readTests(content: unknown): TestRow[] {
  const list = Array.isArray(content) ? content : ((content as { tests?: unknown; assets?: unknown } | null)?.tests ?? (content as { assets?: unknown } | null)?.assets);
  return Array.isArray(list) ? (list as TestRow[]) : [];
}
export function writeTests(content: unknown, rows: TestRow[]): unknown {
  if (Array.isArray(content) || content == null) return rows;
  const root = content as Record<string, unknown>;
  return { ...root, [Array.isArray(root.assets) && !Array.isArray(root.tests) ? 'assets' : 'tests']: rows };
}

export function validateTests(rows: TestRow[]): string[] {
  const errors: string[] = [];
  rows.forEach((row, index) => {
    if (!text(row.sampleFileName).trim()) errors.push(`Test ${index + 1}: Sample File Name is required.`);
    const json = text(row.expectedJson).trim();
    if (json) { try { JSON.parse(json); } catch { errors.push(`Test ${index + 1}: Expected JSON must be valid JSON.`); } }
  });
  return errors;
}

export function TestAssetsPanel({ content, editable, onChange }: { content: unknown; editable: boolean; onChange: (next: unknown) => void }) {
  const rows = readTests(content);
  const errors = validateTests(rows);
  const update = (index: number, patch: TestRow) => onChange(writeTests(content, rows.map((row, i) => (i === index ? { ...row, ...patch } : row))));
  const add = () => onChange(writeTests(content, [...rows, { sampleFileName: '', expectedClassification: '', expectedSchema: '', expectedJson: '' }]));
  const remove = (index: number) => onChange(writeTests(content, rows.filter((_, i) => i !== index)));

  return (
    <div className="schema-editor__tests">
      {rows.length === 0 ? (
        <section className="schema-editor__empty" aria-label="Test assets empty state">
          <p><strong>No Test Assets</strong></p>
          <p>Test assets describe a sample document and the result the package should produce.</p>
          {editable && <button type="button" className="e-btn e-primary" onClick={add}>Add Test</button>}
        </section>
      ) : (
        <>
          <div className="schema-editor__panel-actions">{editable && <button type="button" className="e-btn e-primary" onClick={add}>Add Test</button>}</div>
          {errors.length > 0 && <ul aria-label="Test assets validation summary" className="note" style={{ color: '#b91c1c' }}>{errors.map((message) => <li key={message}>{message}</li>)}</ul>}
          <div style={{ display: 'grid', gap: 16 }}>
            {rows.map((row, index) => (
              <section key={index} aria-label={`Test ${index + 1}`} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 16, display: 'grid', gap: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'grid', gap: 4 }}><span>Sample File Name</span>
                    <input aria-label={`Sample File Name for test ${index + 1}`} readOnly={!editable} value={text(row.sampleFileName)} onChange={(event) => update(index, { sampleFileName: event.target.value })} /></label>
                  <label style={{ display: 'grid', gap: 4 }}><span>Expected Classification</span>
                    <input aria-label={`Expected Classification for test ${index + 1}`} readOnly={!editable} value={text(row.expectedClassification)} onChange={(event) => update(index, { expectedClassification: event.target.value })} /></label>
                  <label style={{ display: 'grid', gap: 4 }}><span>Expected Schema</span>
                    <input aria-label={`Expected Schema for test ${index + 1}`} readOnly={!editable} value={text(row.expectedSchema)} onChange={(event) => update(index, { expectedSchema: event.target.value })} /></label>
                </div>
                <label style={{ display: 'grid', gap: 4 }}><span>Expected JSON</span>
                  <textarea aria-label={`Expected JSON for test ${index + 1}`} className="mono" style={{ minHeight: 90 }} readOnly={!editable} value={text(row.expectedJson)} onChange={(event) => update(index, { expectedJson: event.target.value })} /></label>
                {editable && <div><button type="button" className="e-btn e-outline" aria-label={`Remove test ${index + 1}`} onClick={() => remove(index)}>Remove Test</button></div>}
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
