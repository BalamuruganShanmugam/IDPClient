import { describe, expect, it } from 'vitest';
import {
  AI_MESSAGES,
  connectionSignature,
  summarizeUsage,
  toInput,
  usageRange,
  validateDraft,
  withProvider,
  type AiDraft,
  type AiProviderOption,
} from './aiSettings.service';

const provider = (id: string, patch: Partial<AiProviderOption> = {}): AiProviderOption => ({
  id, name: id, defaultBaseUrl: id === 'Custom' ? '' : `https://${id.toLowerCase()}.example/v1`, baseUrlEditable: id === 'Custom' || id === 'AzureOpenAI',
  requiresDeployment: id === 'AzureOpenAI', requiresApiKey: id !== 'Custom', recommendedModel: '', available: id !== 'AzureOpenAI', ...patch,
});
const draft = (patch: Partial<AiDraft> = {}): AiDraft => ({
  enabled: true, provider: 'OpenRouter', baseUrl: 'https://openrouter.example/v1', deploymentName: '', model: 'vendor/model', apiKey: '', clearApiKey: false,
  masking: 'Off', maskingCategories: [], keepLastFourDigits: false, ...patch,
});

describe('AI settings rules', () => {
  it('needs a model and a key for a complete OpenRouter connection, but not when only saving with AI off', () => {
    expect(validateDraft(draft({ model: '' }), provider('OpenRouter'), false, true)).toEqual({ model: AI_MESSAGES.enterModel, apiKey: AI_MESSAGES.enterApiKey });
    expect(validateDraft(draft({ model: '' }), provider('OpenRouter'), false, false)).toEqual({});
  });

  it('a saved key is enough, unless it is being removed', () => {
    expect(validateDraft(draft(), provider('OpenRouter'), true, true)).toEqual({});
    expect(validateDraft(draft({ clearApiKey: true }), provider('OpenRouter'), true, true)).toEqual({ apiKey: AI_MESSAGES.enterApiKey });
  });

  it('refuses model names with spaces or over 100 characters', () => {
    expect(validateDraft(draft({ model: 'a b' }), provider('OpenRouter'), true, false).model).toBe(AI_MESSAGES.invalidModel);
    expect(validateDraft(draft({ model: 'x'.repeat(101) }), provider('OpenRouter'), true, false).model).toBe(AI_MESSAGES.invalidModel);
  });

  it('Custom needs a plain http(s) URL and no key', () => {
    const custom = provider('Custom');
    expect(validateDraft(draft({ provider: 'Custom', baseUrl: '' }), custom, false, true)).toEqual({ baseUrl: AI_MESSAGES.enterServerUrl });
    expect(validateDraft(draft({ provider: 'Custom', baseUrl: 'http://10.0.0.5:8000/v1' }), custom, false, true)).toEqual({});
    for (const bad of ['ftp://x/v1', 'not a url', 'https://x/v1?k=1', 'https://u:p@x/v1']) {
      expect(validateDraft(draft({ provider: 'Custom', baseUrl: bad }), custom, false, false).baseUrl).toBe(AI_MESSAGES.invalidServerUrl);
    }
  });

  it('Azure is not available yet and needs a deployment', () => {
    const errors = validateDraft(draft({ provider: 'AzureOpenAI', baseUrl: 'https://r.openai.azure.com' }), provider('AzureOpenAI'), true, true);
    expect(errors.provider).toBe(AI_MESSAGES.providerNotAvailable);
    expect(errors.deploymentName).toBe(AI_MESSAGES.enterDeployment);
  });

  it('checks the env:NAME form of the key', () => {
    expect(validateDraft(draft({ apiKey: 'env:OPENROUTER_KEY' }), provider('OpenRouter'), false, true)).toEqual({});
    for (const bad of ['env:lower', 'ENV:UPPER', 'env:']) {
      expect(validateDraft(draft({ apiKey: bad }), provider('OpenRouter'), false, true).apiKey).toBe(AI_MESSAGES.invalidKeyReference);
    }
  });

  it('Azure needs a deployment but not a model name', () => {
    const azure = provider('AzureOpenAI', { available: true });
    const d = draft({ provider: 'AzureOpenAI', baseUrl: 'https://contoso.openai.azure.com', model: '', apiKey: 'k' });
    expect(validateDraft(d, azure, false, true)).toEqual({ deploymentName: AI_MESSAGES.enterDeployment });
    expect(validateDraft({ ...d, deploymentName: 'gpt-dep' }, azure, false, true)).toEqual({});
  });

  it('selected masking needs a kind; masking never changes the connection signature', () => {
    expect(validateDraft(draft({ masking: 'Selected' }), provider('OpenRouter'), true, false)).toEqual({ maskingCategories: AI_MESSAGES.chooseMaskingCategory });
    expect(validateDraft(draft({ masking: 'Selected', maskingCategories: ['Pan'] }), provider('OpenRouter'), true, false)).toEqual({});
    expect(connectionSignature(draft({ masking: 'All', keepLastFourDigits: true }), provider('OpenRouter'))).toBe(connectionSignature(draft(), provider('OpenRouter')));
    expect(toInput(draft({ masking: 'All', maskingCategories: ['Pan'] })).maskingCategories).toEqual([]);
  });

  it('switching provider fills its server URL and clears the old values', () => {
    const next = withProvider(draft({ deploymentName: 'd', model: 'm' }), provider('OpenAI', { recommendedModel: 'small-model' }));
    expect(next).toMatchObject({ provider: 'OpenAI', baseUrl: 'https://openai.example/v1', deploymentName: '', model: 'small-model' });
    expect(withProvider(draft(), provider('Custom')).baseUrl).toBe('');
  });

  it('sends null for an empty key so the saved key is kept, and trims values', () => {
    expect(toInput(draft({ apiKey: '  ', model: ' m ' }))).toMatchObject({ apiKey: null, model: 'm', clearApiKey: false });
    expect(toInput(draft({ apiKey: 'sk-1' })).apiKey).toBe('sk-1');
    expect(toInput(draft({ apiKey: 'sk-1', clearApiKey: true })).apiKey).toBeNull();
  });

  it('the signature changes with anything a test depends on, and ignores the URL of preset providers', () => {
    const p = provider('OpenRouter');
    const base = connectionSignature(draft(), p);
    expect(connectionSignature(draft({ enabled: false }), p)).toBe(base);
    expect(connectionSignature(draft({ baseUrl: 'https://other/v1' }), p)).toBe(base);
    expect(connectionSignature(draft({ model: 'other' }), p)).not.toBe(base);
    expect(connectionSignature(draft({ apiKey: 'sk-new' }), p)).not.toBe(base);
    expect(connectionSignature(draft({ clearApiKey: true }), p)).not.toBe(base);
    const custom = provider('Custom');
    expect(connectionSignature(draft({ provider: 'Custom', baseUrl: 'http://a/v1' }), custom)).not.toBe(connectionSignature(draft({ provider: 'Custom', baseUrl: 'http://b/v1' }), custom));
  });
});

describe('AI usage', () => {
  const row = (day: string, calls: number, failures = 0) => ({ day, provider: 'OpenRouter', model: 'm', calls, inputTokens: calls * 100, outputTokens: calls * 10, failures });

  it('adds up today and this month in UTC', () => {
    const totals = summarizeUsage([row('2026-11-30', 5), row('2026-12-01', 2, 1), row('2026-12-14', 3)], new Date('2026-12-14T20:00:00Z'));
    expect(totals.today).toEqual({ calls: 3, tokens: 330, failures: 0 });
    expect(totals.month).toEqual({ calls: 5, tokens: 550, failures: 1 });
  });

  it('asks for the last 30 days, reaching back to the 1st of the month on the 31st', () => {
    expect(usageRange(new Date('2026-12-14T10:00:00Z'))).toEqual({ from: '2026-11-15', to: '2026-12-14' });
    expect(usageRange(new Date('2026-12-31T10:00:00Z'))).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});
