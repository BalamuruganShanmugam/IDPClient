import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AiSettingsPanel } from './AiSettingsPanel';
import type { AiSettings, AiSettingsInput, AiUsageRow } from './aiSettings.service';

const PROVIDERS = [
  { id: 'OpenRouter', name: 'OpenRouter', defaultBaseUrl: 'https://openrouter.ai/api/v1', baseUrlEditable: false, requiresDeployment: false, requiresApiKey: true, recommendedModel: '', available: true },
  { id: 'OpenAI', name: 'OpenAI', defaultBaseUrl: 'https://api.openai.com/v1', baseUrlEditable: false, requiresDeployment: false, requiresApiKey: true, recommendedModel: '', available: true },
  { id: 'AzureOpenAI', name: 'Azure OpenAI', defaultBaseUrl: '', baseUrlEditable: true, requiresDeployment: true, requiresApiKey: true, recommendedModel: '', available: false },
  { id: 'Gemini', name: 'Google Gemini', defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', baseUrlEditable: false, requiresDeployment: false, requiresApiKey: true, recommendedModel: '', available: true },
  { id: 'Custom', name: 'Custom (OpenAI-compatible)', defaultBaseUrl: '', baseUrlEditable: true, requiresDeployment: false, requiresApiKey: false, recommendedModel: '', available: true },
];

const offSettings = (patch: Partial<AiSettings> = {}): AiSettings => ({
  enabled: false, provider: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', deploymentName: '', model: '',
  hasApiKey: false, apiKeyReference: null, lastTest: null, providers: PROVIDERS,
  masking: 'Off', maskingCategories: [], keepLastFourDigits: false,
  availableMaskingCategories: ['CardNumber', 'AccountNumber', 'Aadhaar', 'Pan', 'Email', 'SensitiveFields'], ...patch,
});

let settings: AiSettings;
let usage: AiUsageRow[];
let tests: AiSettingsInput[];
let saves: AiSettingsInput[];
let testAnswer: { success: boolean; message: string };
let saveError: { field: string; message: string } | null;

const server = setupServer(
  http.get(/\/api\/v1\/ai\/settings$/, () => HttpResponse.json(settings)),
  http.post(/\/api\/v1\/ai\/settings\/test$/, async ({ request }) => {
    tests.push((await request.json()) as AiSettingsInput);
    return HttpResponse.json(testAnswer);
  }),
  http.put(/\/api\/v1\/ai\/settings$/, async ({ request }) => {
    const input = (await request.json()) as AiSettingsInput;
    saves.push(input);
    if (saveError) {
      return HttpResponse.json({ title: 'AiSettingsInvalid', status: 400, detail: saveError.message, errors: [saveError] }, { status: 400 });
    }
    settings = {
      ...settings, enabled: input.enabled, provider: input.provider, model: input.model,
      hasApiKey: input.clearApiKey ? false : settings.hasApiKey || input.apiKey !== null,
      lastTest: { testedAtUtc: '2026-12-14T10:00:00Z', success: true, message: 'Connected.', matchesCurrentSettings: true },
    };
    return HttpResponse.json(settings);
  }),
  http.get(/\/api\/v1\/ai\/usage/, () => HttpResponse.json(usage)),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  settings = offSettings();
  usage = [];
  tests = [];
  saves = [];
  testAnswer = { success: true, message: 'Connected to OpenRouter (vendor/model).' };
  saveError = null;
});

function renderPanel() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AiSettingsPanel />
    </QueryClientProvider>,
  );
}

const aiSwitch = () => screen.findByRole('checkbox', { name: 'Use AI when the rules are unsure' });

describe('Admin > AI', () => {
  it('starts with AI off and shows no connection fields', async () => {
    renderPanel();
    expect(await aiSwitch()).not.toBeChecked();
    expect(screen.getByText('AI is off. No document is sent to AI.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Model')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Test connection' })).toBeNull();
  });

  it('turning AI on shows the connection fields with the OpenRouter server URL', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    expect(screen.getByLabelText('Provider')).toHaveValue('OpenRouter');
    expect(screen.getByLabelText('Server URL')).toHaveTextContent('https://openrouter.ai/api/v1');
    expect(screen.getByLabelText('Model')).toBeInTheDocument();
    expect(screen.getByLabelText('API key')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('option', { name: 'Azure OpenAI (coming later)' })).toBeDisabled();
  });

  it('cannot save with AI on before a passed test', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('Model'), 'vendor/model');
    await userEvent.type(screen.getByLabelText('API key'), 'sk-or-1');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Test the connection before turning AI on.')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('checks required fields before testing', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(screen.getByText('Enter the model name.')).toBeInTheDocument();
    expect(screen.getByText('Enter an API key.')).toBeInTheDocument();
    expect(tests).toEqual([]);
  });

  it('test, then save turns AI on and the key field is empty again', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('Model'), 'vendor/model');
    await userEvent.type(screen.getByLabelText('API key'), 'sk-or-1');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));

    expect(await screen.findByText('Connection test passed.')).toBeInTheDocument();
    expect(screen.getByText('Connected to OpenRouter (vendor/model).')).toBeInTheDocument();
    expect(tests).toEqual([{
      enabled: true, provider: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', deploymentName: '', model: 'vendor/model', apiKey: 'sk-or-1', clearApiKey: false,
      masking: 'Off', maskingCategories: [], keepLastFourDigits: false,
    }]);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('AI settings saved. AI is on.')).toBeInTheDocument();
    expect(saves[0]).toMatchObject({ enabled: true, model: 'vendor/model', apiKey: 'sk-or-1' });
    expect(screen.getByLabelText('API key')).toHaveValue('');
    expect(screen.getByLabelText('API key')).toHaveAttribute('placeholder', 'A key is saved. Type a new one to replace it.');
    expect(screen.getByText(/Last test passed on/)).toBeInTheDocument();
  });

  it('a failed test shows the reason and still blocks saving with AI on', async () => {
    testAnswer = { success: false, message: 'Invalid API key.' };
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('Model'), 'vendor/model');
    await userEvent.type(screen.getByLabelText('API key'), 'sk-bad');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Connection test failed.')).toBeInTheDocument();
    expect(screen.getByText('Invalid API key.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Test the connection before turning AI on.')).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('changing the model after a passed test needs a new test', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('Model'), 'vendor/model');
    await userEvent.type(screen.getByLabelText('API key'), 'sk-or-1');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    await screen.findByText('Connection test passed.');
    await userEvent.type(screen.getByLabelText('Model'), '-2');
    expect(screen.queryByText('Connection test passed.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Test the connection before turning AI on.')).toBeInTheDocument();
  });

  it('AI already on with a matching passed test can be saved without testing again', async () => {
    settings = offSettings({
      enabled: true, model: 'vendor/model', hasApiKey: true,
      lastTest: { testedAtUtc: '2026-12-14T09:00:00Z', success: true, message: 'Connected.', matchesCurrentSettings: true },
    });
    renderPanel();
    expect(await aiSwitch()).toBeChecked();
    expect(screen.getByText(/Last test passed on/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toMatchObject({ enabled: true, apiKey: null, clearApiKey: false });
  });

  it('Custom shows a server URL field and the key is optional', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.selectOptions(screen.getByLabelText('Provider'), 'Custom');
    expect(screen.getByLabelText('API key (optional)')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Model'), 'llama3');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(screen.getByText('Enter the server URL.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Server URL'), 'http://10.0.0.5:8000/v1');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    await screen.findByText('Connection test passed.');
    expect(tests[0]).toMatchObject({ provider: 'Custom', baseUrl: 'http://10.0.0.5:8000/v1', apiKey: null });
  });

  it('shows a saved env reference and can remove the saved key', async () => {
    settings = offSettings({ model: 'vendor/model', hasApiKey: true, apiKeyReference: 'env:OPENROUTER_KEY' });
    renderPanel();
    await userEvent.click(await aiSwitch());
    expect(screen.getByLabelText('API key')).toHaveAttribute('placeholder', 'Uses env:OPENROUTER_KEY. Type to replace it.');
    await userEvent.click(screen.getByRole('button', { name: 'Remove saved key' }));
    expect(screen.getByText(/will be removed when you save/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use AI when the rules are unsure' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toMatchObject({ enabled: false, apiKey: null, clearApiKey: true });
  });

  it('shows the server message next to its field when saving fails', async () => {
    saveError = { field: 'apiKey', message: 'Environment variable MISSING_KEY was not found.' };
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('API key'), 'env:MISSING_KEY');
    await userEvent.click(await aiSwitch());
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Environment variable MISSING_KEY was not found.')).toBeInTheDocument();
  });

  it('shows usage for today and this month', async () => {
    const today = new Date().toISOString().slice(0, 10);
    usage = [{ day: today, provider: 'OpenRouter', model: 'vendor/model', calls: 2, inputTokens: 1000, outputTokens: 50, failures: 1 }];
    renderPanel();
    expect(await screen.findByText(/Today: 2 calls, 1,050 tokens\./)).toBeInTheDocument();
    expect(screen.getByText(/1 failed/)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'vendor/model' })).toBeInTheDocument();
  });

  it('shows an empty usage state', async () => {
    renderPanel();
    expect(await screen.findByText('No AI calls yet.')).toBeInTheDocument();
  });

  it('masking is off by default and is shown only with AI on', async () => {
    renderPanel();
    expect(screen.queryByRole('radiogroup', { name: 'Masking' })).toBeNull();
    await userEvent.click(await aiSwitch());
    expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked();
    expect(screen.queryByRole('group', { name: 'Kinds of values to mask' })).toBeNull();
  });

  it('selected masking needs at least one kind and saves the chosen kinds', async () => {
    settings = offSettings({
      enabled: true, model: 'vendor/model', hasApiKey: true,
      lastTest: { testedAtUtc: '2026-12-14T09:00:00Z', success: true, message: 'Connected.', matchesCurrentSettings: true },
    });
    renderPanel();
    await userEvent.click(await screen.findByRole('radio', { name: 'Mask selected kinds' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose at least one kind of value to mask.')).toBeInTheDocument();
    expect(saves).toEqual([]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Aadhaar numbers' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Values of fields marked Sensitive' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Show the last four digits of masked numbers to AI' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saves).toHaveLength(1));
    // Masking does not change the connection: AI stays on without a new test.
    expect(saves[0]).toMatchObject({ enabled: true, masking: 'Selected', maskingCategories: ['Aadhaar', 'SensitiveFields'], keepLastFourDigits: true });
  });

  it('testing the connection does not need masking to be complete', async () => {
    renderPanel();
    await userEvent.click(await aiSwitch());
    await userEvent.type(screen.getByLabelText('Model'), 'vendor/model');
    await userEvent.type(screen.getByLabelText('API key'), 'sk-or-1');
    await userEvent.click(screen.getByRole('radio', { name: 'Mask selected kinds' }));
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Connection test passed.')).toBeInTheDocument();
  });
});
