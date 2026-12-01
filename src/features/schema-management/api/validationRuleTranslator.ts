// D2: client-to-server translation for validation rules. The editor works with one row per field
// ({ fieldName, required, validationType, rule, minimumConfidence }); the server stores a flat array of
// ValidationRuleDefinition ({ ruleType, parameters, ... }). The original row is carried in `parameters.client`
// so a save/load round trip is lossless.
type Row = { fieldName: string; required?: boolean; validationType?: string; rule?: string; minimumConfidence?: number };
export type ServerRule = {
  id: string; name: string; fieldName: string; ruleType: string; parameters: Record<string, unknown>;
  errorMessage?: string; enabled: boolean; severity: 'error' | 'warning' | 'info';
};

const num = (v?: string) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);

function make(row: Row, ruleType: string, parameters: Record<string, unknown>, suffix: string): ServerRule {
  return {
    id: `${row.fieldName}:${suffix}`,
    name: `${row.fieldName} ${suffix}`,
    fieldName: row.fieldName,
    ruleType,
    parameters: { ...parameters, client: { validationType: row.validationType, rule: row.rule, minimumConfidence: row.minimumConfidence, required: row.required } },
    enabled: true,
    severity: 'error',
  };
}

export function toServerRules(content: unknown): ServerRule[] {
  const rows = ((content as { rules?: Row[] } | null)?.rules ?? []) as Row[];
  const out: ServerRule[] = [];
  rows.forEach((row) => {
    if (row.required) out.push(make(row, 'required', {}, 'required'));
    const rule = row.rule ?? '';
    switch (row.validationType) {
      case 'Regex': out.push(make(row, 'pattern', { pattern: rule }, 'pattern')); break;
      case 'List': out.push(make(row, 'custom', { allowedValues: rule.split(',').map((v) => v.trim()).filter(Boolean) }, 'list')); break;
      case 'Date': out.push(make(row, 'custom', { dateRule: rule }, 'date')); break;
      case 'Length': {
        const [a, b] = rule.split('-');
        if (num(a) !== undefined) out.push(make(row, 'minLength', { length: num(a) }, 'minLength'));
        if (num(b) !== undefined) out.push(make(row, 'maxLength', { length: num(b) }, 'maxLength'));
        break;
      }
      case 'Number': {
        const [a, b] = rule.split(':');
        const min = num(a); const max = num(b);
        if (min !== undefined && max !== undefined) out.push(make(row, 'range', { min, max }, 'range'));
        else if (min !== undefined) out.push(make(row, 'minValue', { value: min }, 'minValue'));
        else if (max !== undefined) out.push(make(row, 'maxValue', { value: max }, 'maxValue'));
        break;
      }
      default: break;
    }
  });
  // A field with only a confidence threshold would otherwise be lost; keep it as a disabled-free marker rule.
  rows.forEach((row) => {
    if (!out.some((r) => r.fieldName === row.fieldName)) out.push(make(row, 'custom', { confidenceOnly: true }, 'config'));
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
