export type InferredFieldType = 'string' | 'number' | 'currency' | 'date' | 'boolean' | 'address' | 'array' | 'object' | 'table';

/** "TransactionDate" / "transactionDate" -> "Transaction Date"; "GSTNumber" -> "GST Number"; "tax_id" -> "Tax Id". */
export function generateDisplayName(fieldName: string): string {
  return fieldName
    .trim()
    .replace(/[_\-\s]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Heuristic default type from a field name. Only a suggestion for new fields; persisted types are never rewritten. */
export function inferFieldType(fieldName: string): InferredFieldType {
  const name = fieldName.trim();
  if (/(^|[a-z0-9])(LineItems|Transactions|Entries|Items)$/.test(name) || /^(lineItems|transactions|entries|items)$/.test(name)) return 'table';
  if (/address$/i.test(name)) return 'address';
  if (/^(Is|Has|Can|is|has|can)[A-Z_]/.test(name) || /flag$/i.test(name)) return 'boolean';
  if (/date$/i.test(name)) return 'date';
  if (/(amount|balance|price|total|cost)$/i.test(name)) return 'currency';
  if (/(count|quantity|rate|percentage|score)$/i.test(name)) return 'number';
  return 'string';
}
