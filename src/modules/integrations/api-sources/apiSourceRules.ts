// S-009E client rules for a REST API source. The server checks the same rules again (and also that host bits are zero).

export const FILE_TYPES = ['PDF', 'JPG', 'PNG'] as const;
export const MAX_IP_RANGES = 100;

export type GracePeriod = 'None' | 'OneHour' | 'OneDay' | 'SevenDays';

export const GRACE_OPTIONS: ReadonlyArray<{ value: GracePeriod; label: string }> = [
  { value: 'None', label: 'None (old value stops at once)' },
  { value: 'OneHour', label: '1 hour' },
  { value: 'OneDay', label: '24 hours' },
  { value: 'SevenDays', label: '7 days' },
];

export const DEFAULT_GRACE: GracePeriod = 'OneDay';

export type ApiSourceDraft = {
  name: string;
  description: string;
  signingEnabled: boolean;
  /** Kept as text while typing; validated as a whole number 1..100. */
  maxFileSizeMb: string;
  /** One entry per line. */
  allowedIpRanges: string;
};

export const newApiSourceDraft = (): ApiSourceDraft => ({
  name: '',
  description: '',
  signingEnabled: false,
  maxFileSizeMb: '50',
  allowedIpRanges: '',
});

/** Lines (or commas) of the IP field, trimmed, empty ones removed. */
export const ipLines = (text: string): string[] =>
  text.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

/** IPv4 / IPv6 address or CIDR range, shape only. */
export function isValidIpEntry(value: string): boolean {
  const v4 = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/);
  if (v4) return v4.slice(1, 5).every((n) => Number(n) <= 255) && (v4[5] === undefined || Number(v4[5]) <= 32);
  const v6 = value.match(/^([0-9a-f:]+)(?:\/(\d{1,3}))?$/i);
  return !!v6 && v6[1].includes(':') && (v6[1].match(/::/g) ?? []).length <= 1 && (v6[2] === undefined || Number(v6[2]) <= 128);
}

/** Field errors keyed by the server's field names: name, description, maxFileSizeMb, allowedIpRanges. */
export function validateApiSourceDraft(draft: ApiSourceDraft, otherNames: string[] = []): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = draft.name.trim();
  if (name.length < 3 || name.length > 100) errors.name = 'Enter 3 to 100 characters.';
  else if (otherNames.some((n) => n.trim().toLowerCase() === name.toLowerCase())) errors.name = 'Another source already uses this name.';
  if (draft.description.trim().length > 500) errors.description = 'Use 500 characters or fewer.';
  const size = Number(draft.maxFileSizeMb);
  if (draft.maxFileSizeMb.trim() === '' || !Number.isInteger(size) || size < 1 || size > 100) errors.maxFileSizeMb = 'Enter a whole number from 1 to 100.';
  const ips = ipLines(draft.allowedIpRanges);
  const bad = ips.filter((ip) => !isValidIpEntry(ip));
  if (ips.length > MAX_IP_RANGES) errors.allowedIpRanges = 'Use 100 entries or fewer.';
  else if (bad.length > 0) errors.allowedIpRanges = `Not a valid address or range: ${bad.slice(0, 3).join(', ')}`;
  return errors;
}

/** Body of PUT /api-sources/{id}. */
export function toUpdateRequest(draft: ApiSourceDraft) {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    maxFileSizeMb: Number(draft.maxFileSizeMb),
    allowedIpRanges: ipLines(draft.allowedIpRanges),
  };
}

/** Body of POST /api-sources. */
export function toCreateRequest(draft: ApiSourceDraft) {
  return { ...toUpdateRequest(draft), signingEnabled: draft.signingEnabled };
}

export function draftFromSource(source: { name: string; description: string; signingEnabled: boolean; maxFileSizeMb: number; allowedIpRanges: string[] }): ApiSourceDraft {
  return {
    name: source.name,
    description: source.description ?? '',
    signingEnabled: source.signingEnabled,
    maxFileSizeMb: String(source.maxFileSizeMb),
    allowedIpRanges: (source.allowedIpRanges ?? []).join('\n'),
  };
}

export const maskedCredential = (prefix: string, last4?: string | null) => `${prefix}••••••••${last4 ?? ''}`;

/** Full endpoint the caller uses: the server's public base URL, or this browser's origin when the server has none set. */
export function fullEndpoint(path: string, publicBaseUrl?: string | null): string {
  const base = (publicBaseUrl && publicBaseUrl.trim()) || (typeof window === 'undefined' ? '' : window.location.origin);
  return `${base.replace(/\/+$/, '')}${path}`;
}

export const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
