// S-004R: maps review extraction-field locations to PDF viewer rectangle annotations
// (same approach as the legacy ReviewWorkspacePage). Pure helpers, no viewer dependency.
export type AnnotatableField = {
  fieldId: string;
  fieldName: string;
  locationMetadata: { pageNumber: number; x: number; y: number; width: number; height: number } | null;
  /** Table container fields should not draw a single outer rectangle over the whole table. */
  isTable?: boolean;
  /** V1: lets the viewer colour the box by review state. Optional; absent keeps the per-field accent colour. */
  reviewStatus?: 'AutoAccepted' | 'NeedsReview' | 'Validated' | 'Corrected';
  schemaPath?: string | null;
  rowIndex?: number | null;
};

export type CoordinateUnit = 'points' | 'normalized';
export type PageSize = { width: number; height: number };

const POINTS_TO_PIXELS = 96 / 72;

function num(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number.parseFloat(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function toPageSize(raw: unknown): PageSize | null {
  if (typeof raw === 'string') {
    const [w, h] = raw.split(',').map((v) => Number.parseFloat(v.trim()));
    return Number.isFinite(w) && Number.isFinite(h) ? { width: w, height: h } : null;
  }
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>;
    const width = num(r.width ?? r.Width);
    const height = num(r.height ?? r.Height);
    return width !== null && height !== null ? { width, height } : null;
  }
  return null;
}

export function parsePageData(pageData: unknown): unknown {
  if (typeof pageData !== 'string') return pageData;
  try {
    return JSON.parse(pageData);
  } catch {
    return null;
  }
}

export function getPageSize(pageData: unknown, pageNumber: number): PageSize | null {
  const record = parsePageData(pageData) as Record<string, unknown> | null;
  if (!record || pageNumber <= 0) return null;
  const sizes = (record.pageSizes ?? record.pageSize ?? record.pages) as Record<string, unknown> | undefined;
  if (!sizes || typeof sizes !== 'object') return null;
  return toPageSize(sizes[pageNumber - 1] ?? sizes[String(pageNumber - 1)] ?? sizes[pageNumber] ?? sizes[String(pageNumber)]);
}

/** Returns annotation bounds in viewer pixels, or null when it cannot be mapped. */
export function toAnnotationBounds(
  loc: NonNullable<AnnotatableField['locationMetadata']>,
  unit: CoordinateUnit,
  pageSize: PageSize | null,
) {
  if (unit === 'points') {
    return {
      left: loc.x * POINTS_TO_PIXELS,
      top: loc.y * POINTS_TO_PIXELS,
      width: loc.width * POINTS_TO_PIXELS,
      height: loc.height * POINTS_TO_PIXELS,
    };
  }
  if (!pageSize) return null;
  return {
    left: loc.x * pageSize.width,
    top: loc.y * pageSize.height,
    width: loc.width * pageSize.width,
    height: loc.height * pageSize.height,
  };
}

/** Needs Review fields are drawn red and Corrected fields blue; every other field keeps its accent colour. */
export function getFieldAnnotationColor(field: Pick<AnnotatableField, 'fieldId' | 'reviewStatus' | 'schemaPath' | 'rowIndex'>) {
  if (field.reviewStatus === 'NeedsReview') return '#d92d20';
  if (field.reviewStatus === 'Corrected') return '#1570ef';
  // The cells of one table share a colour, so the table reads as one grid on the page.
  if (field.rowIndex != null && field.schemaPath) return getFieldAccentColor(field.schemaPath.split('.').slice(0, -1).join('.') || field.schemaPath);
  return getFieldAccentColor(field.fieldId);
}

export function getFieldAccentColor(fieldId: string) {
  let hash = 0;
  for (let i = 0; i < fieldId.length; i += 1) hash = (hash * 31 + fieldId.charCodeAt(i)) >>> 0;
  return `hsl(${hash % 360} 72% 44%)`;
}

export type TableOutline = {
  tablePath: string;
  pageNumber: number;
  /** null: the box around the whole table on this page; a number: the band of one row. */
  rowIndex: number | null;
  loc: { pageNumber: number; x: number; y: number; width: number; height: number };
};

const union = (locs: Array<NonNullable<AnnotatableField['locationMetadata']>>) => {
  const left = Math.min(...locs.map((l) => l.x));
  const top = Math.min(...locs.map((l) => l.y));
  const right = Math.max(...locs.map((l) => l.x + l.width));
  const bottom = Math.max(...locs.map((l) => l.y + l.height));
  return { pageNumber: locs[0].pageNumber, x: left, y: top, width: right - left, height: bottom - top };
};

/** Boxes that make table cells read as a table on the page: one around each table (per page) and one band per row. */
export function tableOutlines(fields: AnnotatableField[]): TableOutline[] {
  const groups = new Map<string, { tablePath: string; page: number; rows: Map<number, Array<NonNullable<AnnotatableField['locationMetadata']>>> }>();
  fields.forEach((f) => {
    if (!f.locationMetadata || f.rowIndex == null || !f.schemaPath) return;
    const tablePath = f.schemaPath.split('.').slice(0, -1).join('.') || f.schemaPath;
    const key = `${tablePath}#${f.locationMetadata.pageNumber}`;
    const group = groups.get(key) ?? { tablePath, page: f.locationMetadata.pageNumber, rows: new Map() };
    group.rows.set(f.rowIndex, [...(group.rows.get(f.rowIndex) ?? []), f.locationMetadata]);
    groups.set(key, group);
  });
  const result: TableOutline[] = [];
  groups.forEach(({ tablePath, page, rows }) => {
    const all = [...rows.values()].flat();
    result.push({ tablePath, pageNumber: page, rowIndex: null, loc: union(all) });
    [...rows.entries()].sort((a, b) => a[0] - b[0]).forEach(([rowIndex, locs]) => result.push({ tablePath, pageNumber: page, rowIndex, loc: union(locs) }));
  });
  return result;
}
