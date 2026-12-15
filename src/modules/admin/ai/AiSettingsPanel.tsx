import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, errorText } from '@/services/apiClient';
import { formatWhen } from '../users/UsersPanel';
import {
  AI_MESSAGES,
  aiKeys,
  connectionSignature,
  draftFromSettings,
  getAiSettings,
  listAiUsage,
  providerOf,
  saveAiSettings,
  summarizeUsage,
  listAiModels,
  testAiConnection,
  toInput,
  usageRange,
  validateDraft,
  withProvider,
  type AiDraft,
  type AiField,
  type AiMaskingMode,
  type AiModelList,
  type AiSettings,
  type AiSettingsInput,
  type AiTestResult,
} from './aiSettings.service';

type Errors = Partial<Record<AiField | 'general', string>>;

const FIELDS: AiField[] = ['enabled', 'provider', 'baseUrl', 'deploymentName', 'model', 'apiKey', 'masking'];

const MASKING_MODES: Array<{ value: AiMaskingMode; label: string }> = [
  { value: 'Off', label: 'Off' },
  { value: 'On', label: 'On' },
];

/** Changing any of these makes a loaded model list stale. */
const CONNECTION_FIELDS: Array<keyof AiDraft> = ['provider', 'baseUrl', 'deploymentName', 'apiKey', 'clearApiKey'];

/** Field messages from a 400 answer; anything without a known field becomes the general message. */
function serverErrors(error: unknown, fallback: string): Errors {
  if (error instanceof ApiError && error.fieldErrors.length > 0) {
    const result: Errors = {};
    for (const e of error.fieldErrors) {
      const field = FIELDS.find((f) => f === e.field) ?? 'general';
      result[field] = result[field] ? `${result[field]} ${e.message}` : e.message;
    }
    return result;
  }
  return { general: errorText(error, fallback) };
}

/** One labelled form field; the error sits outside the label so the label text stays exactly the field name. */
function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="error-text">{error}</span> : null}
    </div>
  );
}

/** The signature of the saved settings when their last test passed, so AI can stay on without testing again. */
function passedSignatureOf(settings: AiSettings): string | null {
  return settings.lastTest?.success && settings.lastTest.matchesCurrentSettings
    ? connectionSignature(draftFromSettings(settings), providerOf(settings, settings.provider))
    : null;
}

/**
 * Admin > AI (requirements FR-1). One switch: when AI is on, it is used for classification and extraction only when the
 * C# rules are unsure. AI can be turned on only after Test connection passes for exactly the values on screen.
 * The API key is write-only: the field is always empty and a typed value replaces the saved key.
 */
export function AiSettingsPanel() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: aiKeys.settings, queryFn: getAiSettings });
  const range = useMemo(() => usageRange(new Date()), []);
  const usage = useQuery({ queryKey: aiKeys.usage(range.from, range.to), queryFn: () => listAiUsage(range) });

  const [draft, setDraft] = useState<AiDraft | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [test, setTest] = useState<AiTestResult | null>(null);
  const [passedSignature, setPassedSignature] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [models, setModels] = useState<AiModelList | null>(null);

  useEffect(() => {
    if (settings.data && draft === null) {
      setDraft(draftFromSettings(settings.data));
      setPassedSignature(passedSignatureOf(settings.data));
    }
  }, [settings.data, draft]);

  const option = draft ? providerOf(settings.data, draft.provider) : undefined;
  const signature = draft ? connectionSignature(draft, option) : '';
  const testPassedForCurrent = passedSignature !== null && passedSignature === signature;

  const update = (patch: Partial<AiDraft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    if (CONNECTION_FIELDS.some((field) => field in patch)) setModels(null);
    setTest(null);
    setNotice(null);
    setErrors({});
  };

  // The signature travels with the request, so a result always belongs to the values that were tested.
  const testMutation = useMutation({
    mutationFn: (variables: { input: AiSettingsInput; signature: string }) => testAiConnection(variables.input),
    onMutate: () => { setTest(null); setNotice(null); setErrors({}); },
    onSuccess: (result, variables) => {
      setTest(result);
      if (result.success) setPassedSignature(variables.signature);
    },
    onError: (error) => setErrors(serverErrors(error, 'The connection could not be tested.')),
  });

  // Read-only: the list fills the model dropdown; the model name can always be typed instead.
  const modelsMutation = useMutation({
    mutationFn: listAiModels,
    onMutate: () => { setModels(null); setErrors({}); },
    onSuccess: (result) => setModels(result),
    onError: (error) => setErrors(serverErrors(error, 'The models could not be loaded.')),
  });

  const saveMutation = useMutation({
    mutationFn: saveAiSettings,
    onMutate: () => { setNotice(null); setErrors({}); },
    onSuccess: (saved) => {
      queryClient.setQueryData(aiKeys.settings, saved);
      setDraft(draftFromSettings(saved));
      setPassedSignature(passedSignatureOf(saved));
      setTest(null);
      setNotice(saved.enabled ? 'AI settings saved. AI is on.' : 'AI settings saved. AI is off.');
    },
    onError: (error, input) => {
      const found = serverErrors(error, 'The AI settings could not be saved.');
      // With AI off the connection fields are hidden, so their messages are shown at the top.
      setErrors(input.enabled ? found : { general: Object.values(found).join(' ') });
    },
  });

  if (settings.isLoading) return <p className="note">Loading AI settings...</p>;
  if (settings.isError) return <p className="error-text" role="alert">{errorText(settings.error, 'The AI settings could not be loaded.')}</p>;
  if (!settings.data || !draft) return null;

  const saved = settings.data;
  const busy = testMutation.isPending || saveMutation.isPending;

  const runTest = () => {
    // Masking does not change the connection, so it is not checked here.
    const { masking: _m, ...found } = validateDraft(draft, option, saved.hasApiKey, true);
    if (Object.keys(found).length > 0) { setErrors(found); return; }
    testMutation.mutate({ input: toInput(draft), signature });
  };

  const loadModels = () => {
    // The model is what is being chosen, so only the provider, URL and key are checked.
    const { masking: _m, model: _model, deploymentName: _d, ...found } = validateDraft(draft, option, saved.hasApiKey, true);
    if (Object.keys(found).length > 0) { setErrors(found); return; }
    modelsMutation.mutate(toInput(draft));
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const found: Errors = validateDraft(draft, option, saved.hasApiKey, draft.enabled);
    if (draft.enabled && Object.keys(found).length === 0 && !testPassedForCurrent) found.enabled = AI_MESSAGES.testBeforeTurningOn;
    if (Object.keys(found).length > 0) { setErrors(found); return; }
    saveMutation.mutate(toInput(draft));
  };

  const keyPlaceholder = draft.clearApiKey
    ? 'The saved key will be removed'
    : saved.apiKeyReference
      ? `Uses ${saved.apiKeyReference}. Type to replace it.`
      : saved.hasApiKey
        ? 'A key is saved. Type a new one to replace it.'
        : 'Paste the API key, or env:NAME';

  const totals = usage.data ? summarizeUsage(usage.data, new Date()) : null;
  // The saved test result is shown only while the form still holds the saved values it was run for.
  const unchanged = signature === connectionSignature(draftFromSettings(saved), providerOf(saved, saved.provider));
  const lastTest = saved.lastTest && saved.lastTest.matchesCurrentSettings && unchanged ? saved.lastTest : null;

  return (
    <form onSubmit={save} noValidate aria-label="AI settings">
      <p className="note" style={{ marginTop: 0 }}>
        When AI is on, it is used only when the rules are unsure: to pick the document type, and to fill fields that are missing or have low confidence.
        Every value it returns is checked against the document.
      </p>

      {errors.general ? <div className="error-text" role="alert" style={{ marginBottom: 12 }}>{errors.general}</div> : null}
      {notice ? <div className="card" role="status" style={{ marginBottom: 12 }}>{notice}</div> : null}

      <div className="card" style={{ padding: 12, marginBottom: 12 }}>
        <label className="tog">
          <input type="checkbox" checked={draft.enabled} onChange={(e) => update({ enabled: e.target.checked })} aria-describedby="ai-mode-help" />
          {' '}Use AI when the rules are unsure
        </label>
        <span id="ai-mode-help" className="note" style={{ display: 'block' }}>
          {draft.enabled ? 'AI is on.' : 'AI is off. No document is sent to AI.'}
        </span>
        {errors.enabled ? <span className="error-text" style={{ display: 'block' }}>{errors.enabled}</span> : null}
      </div>

      {draft.enabled ? (
        <>
          <div className="form-grid">
            <Field id="ai-provider" label="Provider" error={errors.provider}>
              <select
                id="ai-provider"
                value={draft.provider}
                onChange={(e) => { const next = providerOf(saved, e.target.value); if (next) update(withProvider(draft, next)); }}
                aria-invalid={Boolean(errors.provider)}
              >
                {saved.providers.map((p) => (
                  <option key={p.id} value={p.id} disabled={!p.available && p.id !== draft.provider}>
                    {p.available ? p.name : `${p.name} (coming later)`}
                  </option>
                ))}
              </select>
            </Field>

            {option?.baseUrlEditable ? (
              <Field id="ai-base-url" label={option.id === 'AzureOpenAI' ? 'Endpoint' : 'Server URL'} error={errors.baseUrl}>
                <input id="ai-base-url" value={draft.baseUrl} onChange={(e) => update({ baseUrl: e.target.value })} maxLength={500}
                  placeholder={option.id === 'Custom' ? 'http://my-server:8000/v1' : 'https://my-resource.openai.azure.com'} aria-invalid={Boolean(errors.baseUrl)} />
              </Field>
            ) : (
              <div className="field">
                <span>Server URL</span>
                <span className="mono note" aria-label="Server URL">{option?.defaultBaseUrl}</span>
              </div>
            )}

            {option?.requiresDeployment ? (
              <Field id="ai-deployment" label="Deployment name" error={errors.deploymentName}>
                <input id="ai-deployment" value={draft.deploymentName} onChange={(e) => update({ deploymentName: e.target.value })} maxLength={100} aria-invalid={Boolean(errors.deploymentName)} />
              </Field>
            ) : null}

            <Field id="ai-model" label={option?.requiresDeployment ? 'Model (optional)' : 'Model'} error={errors.model}>
              {/* An editable dropdown: pick a loaded model or type any name (new models, private servers, Azure). */}
              <span style={{ display: 'flex', gap: 8 }}>
                <input id="ai-model" value={draft.model} onChange={(e) => update({ model: e.target.value })} maxLength={100}
                  list={models?.models.length ? 'ai-model-options' : undefined} autoComplete="off" style={{ flex: 1 }}
                  placeholder={option?.requiresDeployment
                    ? 'Shown in usage; the deployment name is used if empty'
                    : option?.recommendedModel || 'Choose after Load models, or type a name'}
                  aria-invalid={Boolean(errors.model)} />
                {option?.requiresDeployment ? null : (
                  <button type="button" className="btn sm" onClick={loadModels} disabled={busy || modelsMutation.isPending}>
                    {modelsMutation.isPending ? 'Loading...' : 'Load models'}
                  </button>
                )}
              </span>
              {models?.models.length ? (
                <datalist id="ai-model-options" data-testid="ai-model-options">
                  {models.models.map((m) => <option key={m.id} value={m.id}>{m.name !== m.id ? m.name : undefined}</option>)}
                </datalist>
              ) : null}
              {models ? (
                <span className={models.success ? 'note' : 'error-text'} role="status">
                  {models.success ? `${models.message} Pick one from the list, or type a name.` : models.message}
                </span>
              ) : null}
            </Field>

            <Field id="ai-key" label={`API key${option && !option.requiresApiKey ? ' (optional)' : ''}`} error={errors.apiKey}>
              <input id="ai-key" type="password" autoComplete="new-password" value={draft.apiKey} disabled={draft.clearApiKey}
                onChange={(e) => update({ apiKey: e.target.value })} placeholder={keyPlaceholder} aria-invalid={Boolean(errors.apiKey)} />
              {saved.hasApiKey ? (
                draft.clearApiKey ? (
                  <span className="note">The saved key will be removed when you save. <button type="button" className="btn sm" onClick={() => update({ clearApiKey: false })}>Keep it</button></span>
                ) : (
                  <span><button type="button" className="btn sm" onClick={() => update({ clearApiKey: true, apiKey: '' })}>Remove saved key</button></span>
                )
              ) : null}
            </Field>
          </div>

          <fieldset className="card" style={{ padding: 12, marginTop: 16 }} aria-describedby="ai-masking-help">
            <legend style={{ fontWeight: 600 }}>Masking</legend>
            <p id="ai-masking-help" className="note" style={{ marginTop: 0 }}>
              On: values of fields marked Sensitive in the schema are replaced by placeholders before text is sent to AI, and put back here.
              Off: nothing is masked. Only values the rules have already read can be masked.
            </p>
            <div role="radiogroup" aria-label="Masking">
              {MASKING_MODES.map((mode) => (
                <label key={mode.value} className="tog" style={{ marginRight: 16 }}>
                  <input type="radio" name="ai-masking" value={mode.value} checked={draft.masking === mode.value} onChange={() => update({ masking: mode.value })} />
                  {' '}{mode.label}
                </label>
              ))}
            </div>
            {errors.masking ? <span className="error-text" style={{ display: 'block' }}>{errors.masking}</span> : null}
          </fieldset>

          <div aria-live="polite" style={{ marginTop: 12 }}>
            {test ? (
              <div className={`schema-editor__banner ${test.success ? 'schema-editor__banner--success' : 'schema-editor__banner--error'}`} role="status">
                <b>{test.success ? 'Connection test passed.' : 'Connection test failed.'}</b> {test.message}
              </div>
            ) : lastTest ? (
              <p className="note">
                {lastTest.success
                  ? `Last test passed on ${formatWhen(lastTest.testedAtUtc)}.`
                  : `Last test failed on ${formatWhen(lastTest.testedAtUtc)}: ${lastTest.message}`}
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      <div className="bar" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        {draft.enabled ? (
          <button type="button" className="btn" onClick={runTest} disabled={busy}>{testMutation.isPending ? 'Testing...' : 'Test connection'}</button>
        ) : null}
        <button type="submit" className="btn pri" disabled={busy}
          title={draft.enabled && !testPassedForCurrent ? 'Run Test connection first' : undefined}>
          {saveMutation.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>

      <h2 style={{ marginTop: 24 }}>Usage</h2>
      {usage.isError ? <p className="error-text" role="alert">{errorText(usage.error, 'AI usage could not be loaded.')}</p> : null}
      {totals ? (
        <>
          <p className="note">
            Today: {totals.today.calls} call{totals.today.calls === 1 ? '' : 's'}, {totals.today.tokens.toLocaleString()} tokens.
            {' '}This month: {totals.month.calls} call{totals.month.calls === 1 ? '' : 's'}, {totals.month.tokens.toLocaleString()} tokens
            {totals.month.failures > 0 ? `, ${totals.month.failures} failed` : ''}.
          </p>
          <div className="tw">
            <table>
              <thead>
                <tr><th>Day (UTC)</th><th>Provider</th><th>Model</th><th>Calls</th><th>Input tokens</th><th>Output tokens</th><th>Failed</th></tr>
              </thead>
              <tbody>
                {usage.data!.length === 0 ? (
                  <tr><td colSpan={7} className="muted">No AI calls yet.</td></tr>
                ) : [...usage.data!].reverse().map((row) => (
                  <tr key={`${row.day}|${row.provider}|${row.model}`}>
                    <td>{row.day}</td>
                    <td>{providerOf(saved, row.provider)?.name ?? row.provider}</td>
                    <td className="mono">{row.model}</td>
                    <td>{row.calls}</td>
                    <td>{row.inputTokens.toLocaleString()}</td>
                    <td>{row.outputTokens.toLocaleString()}</td>
                    <td>{row.failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </form>
  );
}
