import { useState } from 'react';

// tests/: each test is a sample document with the JSON the extraction is expected to return.
// Stored in the server TestDefinition shape ({ sampleFile, expectedJson, expectedFields, ... }); other keys are kept.
type Rec = Record<string, unknown>;
export type TestCase = { sampleFile: string; expectedJson: string };
export interface TestSchemaField { name: string; required?: boolean }
export type TestResult = { ok: boolean; message: string };

const isRec = (value: unknown): value is Rec => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const MAX_SAMPLE_FILE_LENGTH = 255;

function rawTests(content: unknown): Rec[] {
  const list = Array.isArray(content) ? content : isRec(content) && Array.isArray(content.tests) ? content.tests : [];
  return list.filter(isRec);
}

export function readTests(content: unknown): TestCase[] {
  return rawTests(content).map((test) => ({
    sampleFile: text(test.sampleFile) || text(test.sampleFileName) || text(test.name),
    expectedJson: typeof test.expectedJson === 'string' ? test.expectedJson : test.expectedJson != null ? JSON.stringify(test.expectedJson, null, 2) : '',
  }));
}

/** The field names a test's expected JSON gives values for: `{ fields: {...} }` or a flat object. */
function expectedFieldNames(json: string): string[] | null {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!isRec(parsed)) return null;
    const fields = isRec(parsed.fields) ? parsed.fields : parsed;
    return Object.keys(fields);
  } catch {
    return null;
  }
}

/** Server shape for saving. `expectedFields` is derived from the expected JSON so the server can check it. */
export function toTestsContent(content: unknown, tests: TestCase[], documentType: string): Rec[] {
  const previous = rawTests(content);
  return tests.map((test, index) => {
    const base = previous[index] ?? {};
    return {
      ...base,
      sampleFile: test.sampleFile,
      expectedClassification: text(base.expectedClassification) || documentType,
      expectedSchema: text(base.expectedSchema) || documentType,
      expectedFields: expectedFieldNames(test.expectedJson) ?? [],
      expectedJson: test.expectedJson,
    };
  });
}

/** A test passes when its expected JSON is valid, uses only real field names and includes every required field. */
export function runTest(test: TestCase, schemaFields: TestSchemaField[]): TestResult {
  const names = expectedFieldNames(test.expectedJson);
  if (names === null) return { ok: false, message: 'The expected JSON is not a valid JSON object.' };
  const known = new Set(schemaFields.map((field) => field.name));
  const unknown = names.filter((name) => !known.has(name));
  if (unknown.length) return { ok: false, message: `Unknown field: ${unknown.join(', ')}.` };
  const missing = schemaFields.filter((field) => field.required && !names.includes(field.name)).map((field) => field.name);
  if (missing.length) return { ok: false, message: `Missing required field: ${missing.join(', ')}.` };
  return { ok: true, message: 'Matches the schema.' };
}

/** Problems that block saving. */
export function validateTests(content: unknown): string[] {
  const tests = readTests(content);
  const problems: string[] = [];
  if (tests.some((test) => !test.sampleFile.trim())) problems.push('Every test needs a sample file name.');
  if (tests.some((test) => test.sampleFile.length > MAX_SAMPLE_FILE_LENGTH)) problems.push(`Sample file names must be ${MAX_SAMPLE_FILE_LENGTH} characters or fewer.`);
  const files = tests.map((test) => test.sampleFile.trim()).filter(Boolean);
  if (new Set(files).size !== files.length) problems.push('Sample file names must be unique.');
  tests.forEach((test) => { if (expectedFieldNames(test.expectedJson) === null) problems.push(`The expected JSON for "${test.sampleFile || 'a test'}" is not a valid JSON object.`); });
  return problems;
}

function nextSampleName(tests: TestCase[]): string {
  const used = new Set(tests.map((test) => test.sampleFile));
  let index = tests.length + 1;
  const name = (n: number) => `sample_${String(n).padStart(2, '0')}.pdf`;
  while (used.has(name(index))) index += 1;
  return name(index);
}

const box = { border: '1px solid #e1e8f0', borderRadius: 8, padding: 8, background: '#ffffff' } as const;

export function TestsPanel({ content, schemaFields, documentType, editable, onChange }: {
  content: unknown; schemaFields: TestSchemaField[]; documentType: string; editable: boolean; onChange: (next: Rec[]) => void;
}) {
  const tests = readTests(content);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const write = (next: TestCase[]) => { setResults(null); onChange(toTestsContent(content, next, documentType)); };
  const patch = (index: number, next: Partial<TestCase>) => write(tests.map((test, i) => (i === index ? { ...test, ...next } : test)));

  function add() {
    const fields = Object.fromEntries(schemaFields.filter((field) => field.required).map((field) => [field.name, '']));
    write([...tests, { sampleFile: nextSampleName(tests), expectedJson: JSON.stringify({ fields }, null, 2) }]);
  }
  function remove(index: number) {
    // Keep the stored extra keys aligned with the remaining tests.
    const rest = rawTests(content).filter((_, i) => i !== index);
    setResults(null);
    onChange(toTestsContent(rest, tests.filter((_, i) => i !== index), documentType));
  }

  return (
    <section aria-label="Tests">
      <p className="note" style={{ marginTop: 0 }}>Each test is a sample document with the JSON you expect. Run them before you publish a schema change.</p>
      {tests.length === 0 && <p className="note">No tests yet.</p>}
      {tests.map((test, index) => {
        const row = index + 1;
        const result = results?.[index];
        return (
          <div key={`test-${index}`} className="card" role="group" aria-label={`Test ${row}`} style={{ marginBottom: 10, padding: 12, background: '#f4f7fb', border: '1px solid #e1e8f0', borderRadius: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <input aria-label={`Sample file ${row}`} className="mono" value={test.sampleFile} disabled={!editable} maxLength={MAX_SAMPLE_FILE_LENGTH}
                aria-invalid={!test.sampleFile.trim() || undefined} style={{ ...box, flex: 1, minWidth: 160 }} onChange={(event) => patch(index, { sampleFile: event.target.value })} />
              {result && (
                <span role="status" aria-label={`Result for test ${row}`}>
                  <span className="pill" style={{ background: result.ok ? '#dff5ec' : '#fde4e2', color: result.ok ? '#12805c' : '#c62828' }}>{result.ok ? 'Pass' : 'Fail'}</span>{' '}
                  <span className="note">{result.message}</span>
                </span>
              )}
              <button type="button" className="e-btn e-outline" disabled={!editable} style={{ color: '#c62828' }} aria-label={`Delete test ${row}`} onClick={() => remove(index)}>Delete</button>
            </div>
            <textarea aria-label={`Expected JSON ${row}`} className="mono" rows={6} spellCheck={false} value={test.expectedJson} disabled={!editable}
              style={{ ...box, width: '100%' }} onChange={(event) => patch(index, { expectedJson: event.target.value })} />
          </div>
        );
      })}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="e-btn e-outline" disabled={!editable} onClick={add}>Add test</button>
        <button type="button" className="e-btn e-primary" disabled={tests.length === 0} onClick={() => setResults(tests.map((test) => runTest(test, schemaFields)))}>Run tests</button>
      </div>
      <p className="note">In this model, a test checks that the expected JSON is valid, uses real field names, and includes every required field. A real build would run extraction on the sample file and compare.</p>
    </section>
  );
}
