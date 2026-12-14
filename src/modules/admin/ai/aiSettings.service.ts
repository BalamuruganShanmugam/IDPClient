// Admin > AI API (bold-idp-server AiSettingsController) and the rules the AI tab checks before calling it.
// The server checks every rule again; these only give quick feedback. Messages match the server exactly.
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';

export type AiProviderOption = {
  id: string;
  name: string;
  defaultBaseUrl: string;
  baseUrlEditable: boolean;
  requiresDeployment: boolean;
  requiresApiKey: boolean;
  recommendedModel: string;
  /** False for a provider that is listed but not supported yet (Azure OpenAI until its adapter ships). */
  available: boolean;
};

export type AiTestStatus = { testedAtUtc: string; success: boolean; message: string; matchesCurrentSettings: boolean };

export type AiSettings = {
  enabled: boolean;
  provider: string;
  baseUrl: string;
  deploymentName: string;
  model: string;
  /** The key itself is never returned. */
  hasApiKey: boolean;
  /** `env:NAME` when the key comes from an Environment Variable. */
  apiKeyReference: string | null;
  lastTest: AiTestStatus | null;
  providers: AiProviderOption[];
  /** Off, All or Selected. */
  masking: AiMaskingMode;
  maskingCategories: string[];
  keepLastFourDigits: boolean;
  availableMaskingCategories: string[];
};

export type AiMaskingMode = 'Off' | 'All' | 'Selected';

/** Labels for the server's masking categories (AiMaskingCategories); an unknown one shows its own name. */
export const MASKING_LABELS: Record<string, string> = {
  CardNumber: 'Card numbers',
  Iban: 'IBAN',
  AccountNumber: 'Bank account numbers',
  Ifsc: 'IFSC codes',
  SwiftBic: 'SWIFT/BIC codes',
  Aadhaar: 'Aadhaar numbers',
  Pan: 'PAN',
  Ssn: 'SSN',
  Email: 'Email addresses',
  Phone: 'Phone numbers',
  SensitiveFields: 'Values of fields marked Sensitive',
};

/** Body of save and test. apiKey: null keeps the saved key; `env:NAME` points at an Environment Variable; other text is the key. */
export type AiSettingsInput = {
  enabled: boolean;
  provider: string;
  baseUrl: string;
  deploymentName: string;
  model: string;
  apiKey: string | null;
  clearApiKey: boolean;
  masking: AiMaskingMode;
  maskingCategories: string[];
  keepLastFourDigits: boolean;
};

export type AiTestResult = { success: boolean; message: string };

export type AiUsageRow = { day: string; provider: string; model: string; calls: number; inputTokens: number; outputTokens: number; failures: number };

export const aiKeys = {
  settings: ['admin', 'ai', 'settings'] as const,
  usage: (from: string, to: string) => ['admin', 'ai', 'usage', from, to] as const,
};

export const getAiSettings = () => requestJson<AiSettings>(API_ENDPOINTS.ai.settings);

export const saveAiSettings = (input: AiSettingsInput) =>
  requestJson<AiSettings>(API_ENDPOINTS.ai.settings, { method: 'PUT', body: JSON.stringify(input) });

export const testAiConnection = (input: AiSettingsInput) =>
  requestJson<AiTestResult>(API_ENDPOINTS.ai.test, { method: 'POST', body: JSON.stringify(input) });

/** Usage rows from `from` to `to` (yyyy-mm-dd, UTC days). */
export const listAiUsage = (range: { from: string; to: string }) =>
  requestJson<AiUsageRow[]>(`${API_ENDPOINTS.ai.usage}?from=${range.from}&to=${range.to}`);

/** The last 30 days, stretched back to the 1st of the month so this month's total is always complete. */
export function usageRange(now: Date): { from: string; to: string } {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const thirtyDays = new Date(now.getTime() - 29 * 86_400_000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return { from: day(thirtyDays < monthStart ? thirtyDays : monthStart), to: day(now) };
}

export const AI_MESSAGES = {
  providerNotAvailable: 'Azure OpenAI support is coming in a later update.',
  enterServerUrl: 'Enter the server URL.',
  invalidServerUrl: 'Enter a valid URL starting with https://.',
  enterDeployment: 'Enter the Azure deployment name.',
  enterModel: 'Enter the model name.',
  invalidModel: 'The model name must not contain spaces and must be at most 100 characters.',
  enterApiKey: 'Enter an API key.',
  invalidKeyReference: 'Use env:NAME, where NAME is upper-case letters, digits and underscores.',
  testBeforeTurningOn: 'Test the connection before turning AI on.',
  chooseMaskingCategory: 'Choose at least one kind of value to mask.',
} as const;

/** What the form edits. apiKey is only what the admin typed now (empty = keep the saved key). */
export type AiDraft = {
  enabled: boolean;
  provider: string;
  baseUrl: string;
  deploymentName: string;
  model: string;
  apiKey: string;
  clearApiKey: boolean;
  masking: AiMaskingMode;
  maskingCategories: string[];
  keepLastFourDigits: boolean;
};

export type AiField = 'enabled' | 'provider' | 'baseUrl' | 'deploymentName' | 'model' | 'apiKey' | 'masking' | 'maskingCategories';

export function draftFromSettings(settings: AiSettings): AiDraft {
  return {
    enabled: settings.enabled,
    provider: settings.provider,
    baseUrl: settings.baseUrl,
    deploymentName: settings.deploymentName,
    model: settings.model,
    apiKey: '',
    clearApiKey: false,
    masking: settings.masking ?? 'Off',
    maskingCategories: settings.maskingCategories ?? [],
    keepLastFourDigits: settings.keepLastFourDigits ?? false,
  };
}

export function providerOf(settings: AiSettings | undefined, id: string): AiProviderOption | undefined {
  return settings?.providers.find((p) => p.id === id);
}

/** Switching provider fills in its server URL and recommended model, and clears values that belong to the old one. */
export function withProvider(draft: AiDraft, option: AiProviderOption): AiDraft {
  return {
    ...draft,
    provider: option.id,
    baseUrl: option.baseUrlEditable ? '' : option.defaultBaseUrl,
    deploymentName: '',
    model: option.recommendedModel,
  };
}

export function toInput(draft: AiDraft): AiSettingsInput {
  const key = draft.apiKey.trim();
  return {
    enabled: draft.enabled,
    provider: draft.provider,
    baseUrl: draft.baseUrl.trim(),
    deploymentName: draft.deploymentName.trim(),
    model: draft.model.trim(),
    apiKey: draft.clearApiKey || key === '' ? null : key,
    clearApiKey: draft.clearApiKey,
    masking: draft.masking,
    maskingCategories: draft.masking === 'Selected' ? draft.maskingCategories : [],
    keepLastFourDigits: draft.keepLastFourDigits,
  };
}

/** Everything a connection test depends on. A passed test counts only while this stays the same. */
export function connectionSignature(draft: AiDraft, option: AiProviderOption | undefined): string {
  return JSON.stringify([
    draft.provider,
    option?.baseUrlEditable ? draft.baseUrl.trim() : '',
    option?.requiresDeployment ? draft.deploymentName.trim() : '',
    draft.model.trim(),
    draft.clearApiKey ? '<clear>' : draft.apiKey.trim(),
  ]);
}

const ENV_REFERENCE = /^env:[A-Z][A-Z0-9_]{0,99}$/;

function isValidServerUrl(text: string, allowHttp: boolean): boolean {
  if (text.length > 500) return false;
  try {
    const url = new URL(text);
    const schemeOk = url.protocol === 'https:' || (allowHttp && url.protocol === 'http:');
    return schemeOk && url.search === '' && url.hash === '' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
}

/**
 * Field messages for the draft. `complete` = everything a connection needs must be filled in (when testing, or saving with
 * AI on); otherwise only values that were entered are checked.
 */
export function validateDraft(draft: AiDraft, option: AiProviderOption | undefined, hasSavedKey: boolean, complete: boolean): Partial<Record<AiField, string>> {
  const errors: Partial<Record<AiField, string>> = {};
  if (option && !option.available) errors.provider = AI_MESSAGES.providerNotAvailable;

  const model = draft.model.trim();
  if (model === '') {
    // Azure: the deployment decides the model, so the model name is optional.
    if (complete && !option?.requiresDeployment) errors.model = AI_MESSAGES.enterModel;
  } else if (model.length > 100 || /\s/.test(model)) {
    errors.model = AI_MESSAGES.invalidModel;
  }

  if (option?.baseUrlEditable) {
    const url = draft.baseUrl.trim();
    if (url === '') {
      if (complete) errors.baseUrl = AI_MESSAGES.enterServerUrl;
    } else if (!isValidServerUrl(url, option.id === 'Custom')) {
      errors.baseUrl = AI_MESSAGES.invalidServerUrl;
    }
  }

  if (option?.requiresDeployment && complete && draft.deploymentName.trim() === '') errors.deploymentName = AI_MESSAGES.enterDeployment;

  const key = draft.clearApiKey ? '' : draft.apiKey.trim();
  if (key.toLowerCase().startsWith('env:') && !ENV_REFERENCE.test(key)) {
    errors.apiKey = AI_MESSAGES.invalidKeyReference;
  } else if (option?.requiresApiKey && complete && key === '' && (!hasSavedKey || draft.clearApiKey)) {
    errors.apiKey = AI_MESSAGES.enterApiKey;
  }

  if (draft.masking === 'Selected' && draft.maskingCategories.length === 0) errors.maskingCategories = AI_MESSAGES.chooseMaskingCategory;

  return errors;
}

export type UsageTotals = { calls: number; tokens: number; failures: number };

/** Today's and this month's totals (UTC days, as the server counts them). */
export function summarizeUsage(rows: AiUsageRow[], now: Date): { today: UsageTotals; month: UsageTotals } {
  const today = now.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const add = (filter: (row: AiUsageRow) => boolean): UsageTotals =>
    rows.filter(filter).reduce(
      (sum, r) => ({ calls: sum.calls + r.calls, tokens: sum.tokens + r.inputTokens + r.outputTokens, failures: sum.failures + r.failures }),
      { calls: 0, tokens: 0, failures: 0 },
    );
  return { today: add((r) => r.day === today), month: add((r) => r.day.startsWith(month)) };
}
