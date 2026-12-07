import { useEffect, useMemo, useState } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { saveReadme } from '../api/readmeDesignerApi';
import { disabledState, enabledState } from '../packageManagement';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type { ReadmeEditorState } from '../models';

const allowedSections = ['Business Description', 'Schema Description', 'Field Notes', 'Version Notes', 'ERP Notes', 'Migration Notes', 'Known Issues'] as const;

function sanitizeMarkdown(markdown: string) {
  return markdown
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<embed[\s\S]*?<\/embed>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '');
}

function renderMarkdown(markdown: string) {
  const lines = sanitizeMarkdown(markdown).split('\n');
  const html: string[] = [];
  let inList = false;
  let inCode = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('```')) { inCode = !inCode; html.push(inCode ? '<pre><code>' : '</code></pre>'); continue; }
    if (inCode) { html.push(rawLine.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c] ?? c))); continue; }
    if (!line) { if (inList) { html.push('</ul>'); inList = false; } continue; }
    if (line.startsWith('# ')) { if (inList) { html.push('</ul>'); inList = false; } html.push(`<h1>${line.slice(2)}</h1>`); continue; }
    if (line.startsWith('## ')) { if (inList) { html.push('</ul>'); inList = false; } html.push(`<h2>${line.slice(3)}</h2>`); continue; }
    if (line.startsWith('- ')) { if (!inList) { html.push('<ul>'); inList = true; } html.push(`<li>${line.slice(2)}</li>`); continue; }
    if (line.startsWith('> ')) { if (inList) { html.push('</ul>'); inList = false; } html.push(`<blockquote>${line.slice(2)}</blockquote>`); continue; }
    if (line.includes('|')) { if (inList) { html.push('</ul>'); inList = false; } html.push(`<p>${line}</p>`); continue; }
    html.push(`<p>${line}</p>`);
  }
  if (inList) html.push('</ul>');
  return html.join('');
}

function validateSections(content: string) {
  const headings = content.match(/^##\s+.+$/gm) ?? [];
  return headings
    .map((heading) => heading.replace(/^##\s+/, '').trim())
    .filter((section) => !allowedSections.includes(section as typeof allowedSections[number]));
}

export function ReadmeDesigner({ state: initialState, onStateChange }: { state: ReadmeEditorState; onStateChange?: (state: ReadmeEditorState) => void }) {
  const [state, setState] = useState(initialState);
  const [dialogOpen, setDialogOpen] = useState(false);
  useEffect(() => { setState(initialState); }, [initialState]);
  const policy = getPackageGovernancePolicy(state.permissions);
  const previewHtml = useMemo(() => renderMarkdown(state.content), [state.content]);

  async function save() {
    const response = await saveReadme({ packageId: state.packageId, content: state.content });
    const next = response.serverErrors.length > 0
      ? { ...state, serverErrors: response.serverErrors }
      : { ...state, content: response.content, packageState: response.packageState, serverErrors: response.serverErrors, dirty: false };
    setState(next); onStateChange?.(next);
  }

  const invalidSections = validateSections(state.content);

  return (<section aria-label="README Designer">
    {policy.banners.map((banner) => <div key={banner.label} role="status" aria-label={banner.label}>{banner.message}</div>)}
    <p aria-label="Package State">{state.packageState}</p>
    <div className="toolbar" aria-label="README Toolbar">
      <button type="button" onClick={() => setDialogOpen(true)} disabled={!policy.isEditable}>Edit README</button>
      <button type="button" onClick={() => void save()} disabled={!policy.allowedActions.includes('save')}>Save</button>
      <button type="button" onClick={() => { const next = { ...state, packageState: disabledState(state.content).packageState }; setState(next); onStateChange?.(next); }} disabled={!policy.allowedActions.includes('archive')}>Disable</button>
      <button type="button" onClick={() => { const next = { ...state, packageState: enabledState(state.content).packageState }; setState(next); onStateChange?.(next); }} disabled={!policy.allowedActions.includes('restore')}>Enable</button>
    </div>
    {(state.serverErrors.length > 0 || invalidSections.length > 0) && <section role="alert" aria-label="README Validation Area"><ul>{state.serverErrors.map((error, index) => <li key={index}>{error.message}</li>)}{invalidSections.map((item) => <li key={item}>{`Unsupported Section: ${item}`}</li>)}</ul></section>}
    <TabComponent selectedItem={0}>
      <TabItemsDirective>
        <TabItemDirective header={{ text: 'Designer' }} content={() => <article aria-label="Markdown Editor"><textarea aria-label="Markdown Editor" value={state.content} onChange={(event) => setState({ ...state, content: event.target.value, dirty: true })} /></article>} />
        <TabItemDirective header={{ text: 'Preview' }} content={() => <article aria-label="Markdown Preview" dangerouslySetInnerHTML={{ __html: previewHtml }} />} />
      </TabItemsDirective>
    </TabComponent>
    {dialogOpen && <DialogComponent visible isModal aria-label="README Dialog"><p>Supported sections only: {allowedSections.join(', ')}</p><button type="button" onClick={() => setDialogOpen(false)}>Close</button></DialogComponent>}
  </section>);
}
