// D2: client-to-server translation for validation rules. The editor works with one row per field
// ({ fieldName, required, validationType, rule, minimumConfidence }); the server stores a flat array of
// ValidationRuleDefinition ({ ruleType, parameters, ... }). The original row is carried in `parameters.client`
// so a save/load round trip is lossless.
// `fieldName` is a schema path (FR-7D.6), such as `LineItems.Amount`; `totalField` on a table column adds an ABBYY column total.
type Row = { fieldName: string; required?: boolean; validationType?: string; rule?: string; minimumConfidence?: number; severity?: 'error' | 'warning'; totalField?: string };
export type ServerRule = {
  id: string; name: string; fieldName: string; ruleType: string; parameters: Record<string, unknown>;
  errorMessage?: string; enabled: boolean; severity: 'error' | 'warning' | 'info'; minimumConfidence?: number;
};

const num = (v?: string) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);

// Server rule ids allow letters, numbers, "_" and "-" only, so a path such as "LineItems.Amount" becomes "LineItems_Amount".
const safeId = (fieldName: string) => fieldName.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[^A-Za-z]+/, 'f');

function make(row: Row, ruleType: string, parameters: Record<string, unknown>, suffix: string): ServerRule {
  return {
    id: `${safeId(row.fieldName)}-${suffix}`,
    name: `${row.fieldName} ${suffix}`,
    fieldName: row.fieldName,
    ruleType,
    parameters: { ...parameters, client: { validationType: row.validationType, rule: row.rule, severity: row.severity, required: row.required, totalField: row.totalField } },
    enabled: true,
    severity: row.severity ?? 'error',
  };
}

/**
 * Editor rows to the rules the server runs (ValidationRuleEngine): parameter names are the engine's own, so every rule type runs.
 * The field's confidence threshold goes on its first rule, so a low-confidence value is reported once.
 */
export function toServerRules(content: unknown): ServerRule[] {
  const rows = ((content as { rules?: Row[] } | null)?.rules ?? []) as Row[];
  const out: ServerRule[] = [];
  rows.forEach((row) => {
    const own: ServerRule[] = [];
    if (row.required) own.push(make(row, 'required', {}, 'required'));
    const rule = row.rule ?? '';
    switch (row.validationType) {
      case 'Regex': own.push(make(row, 'pattern', { pattern: rule }, 'pattern')); break;
      case 'List': own.push(make(row, 'list', { values: rule.split(',').map((v) => v.trim()).filter(Boolean) }, 'list')); break;
      case 'Date': own.push(make(row, 'date', rule === 'PastDate' ? { mode: 'past' } : rule === 'FutureDate' ? { mode: 'future' } : {}, 'date')); break;
      case 'Length': {
        const [a, b] = rule.split('-');
        if (num(a) !== undefined) own.push(make(row, 'minLength', { value: num(a) }, 'minLength'));
        if (num(b) !== undefined) own.push(make(row, 'maxLength', { value: num(b) }, 'maxLength'));
        break;
      }
      case 'Number': {
        const [a, b] = rule.split(':');
        const min = num(a); const max = num(b);
        if (min !== undefined && max !== undefined) own.push(make(row, 'range', { min, max }, 'range'));
        else if (min !== undefined) own.push(make(row, 'minValue', { value: min }, 'minValue'));
        else if (max !== undefined) own.push(make(row, 'maxValue', { value: max }, 'maxValue'));
        else own.push(make(row, 'custom', { kind: 'number' }, 'number'));
        break;
      }
      default: break;
    }
    if (row.totalField?.trim()) own.push(make(row, 'columnSum', { totalField: row.totalField.trim(), tolerance: 0.01 }, 'columnSum'));
    // A field with no rule still needs one to carry its settings across a save and load.
    if (own.length === 0) own.push(make(row, 'custom', { kind: 'confidence' }, 'config'));
    out.push(...own);
  });
  return out;
}

/** Server array (or already-client-shaped object) -> editor content. Review settings have no server home yet. */
export function fromServerRules(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  const byField = new Map<string, Row>();
  (value as ServerRule[]).forEach((r) => {
    const client = (r.parameters?.client ?? null) as Row | null;
    if (client) { byField.set(r.fieldName, { ...(byField.get(r.fieldName) ?? {}), ...client, fieldName: r.fieldName }); return; }
    const row: Row = byField.get(r.fieldName) ?? { fieldName: r.fieldName, required: false, validationType: 'None' };
    if (r.ruleType === 'required') row.required = true;
    byField.set(r.fieldName, row);
  });
  return { rules: [...byField.values()] };
}
