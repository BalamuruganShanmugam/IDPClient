import { MISSING_TEXT } from '@/shared/metadata';

/**
 * Document type filter choices, taken from the types present in the loaded Repository data.
 * No hard-coded type list: custom and tenant types appear as soon as the server returns them.
 * The currently selected type is kept so the control never shows a value that is not an option.
 */
export function buildDocumentTypeOptions(items: ReadonlyArray<{ documentType: string }>, selected: string): string[] {
  const types = new Set<string>();
  items.forEach((item) => {
    const type = item.documentType.trim();
    if (type && type !== MISSING_TEXT) types.add(type);
  });
  if (selected && selected !== 'All') types.add(selected);
  return ['All', ...[...types].sort((a, b) => a.localeCompare(b))];
}
