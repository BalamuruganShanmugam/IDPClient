// Rule-validation prototype for the Bold IDP Review panel.
// Markup mirrors EnterpriseReviewWorkspacePage, ReviewProgressWidget, ExtractionReviewPanel and ApproveReviewDialog
// on branch bc/4f03af1b-chat-planning. Rule checking mirrors SchemaRules.cs; the "server" is simulated in this file.
(function () {
  'use strict';

  // ---- Sample data (invoice from the reported screenshots) ----------------------------------------------------
  const SAMPLE_FIELDS = [
    { fieldId: 'f1', fieldName: 'InvoiceNumber', label: 'Invoice Number', value: 'INV-2024-0042', confidence: 98, status: 'AutoAccepted', page: 1, required: true },
    { fieldId: 'f2', fieldName: 'InvoiceDate', label: 'Invoice Date', value: '2024-03-20', confidence: 93, status: 'AutoAccepted', page: 1, required: true },
    { fieldId: 'f3', fieldName: 'DueDate', label: 'Due Date', value: '2024-03-15', confidence: 74, status: 'NeedsReview', page: 1, required: false, reason: 'Field confidence 74% is below the 80% threshold.' },
    { fieldId: 'f4', fieldName: 'SubtotalAmount', label: 'Net Amount', value: '45.00', confidence: 91, status: 'AutoAccepted', page: 1, required: false },
    { fieldId: 'f5', fieldName: 'TaxAmount', label: 'Tax Amount', value: '', confidence: 0, status: 'NeedsReview', page: 1, required: true, reason: 'Required field was not extracted.' },
  ];
  // Fields named by the schema but not found on the document. Today they get no card.
  const SCHEMA_ONLY = [{ fieldName: 'TotalAmount', label: 'Total Amount' }];
  // Schema rules exactly as the Schema tab saves them: { id, type, severity, expression, message }.
  const RULES = [
    { id: 'invoice-date-before-due', severity: 'Error', expression: 'InvoiceDate < DueDate', message: 'Invoice Date must be before Due Date.' },
    { id: 'total-amount-minimum', severity: 'Error', expression: 'TotalAmount > 100', message: 'Total Amount must be greater than 100.' },
    { id: 'total-amount-required', severity: 'Error', expression: 'TotalAmount != null', message: 'Total amount is required.' },
    { id: 'total-amount-check', severity: 'Warning', expression: 'SubtotalAmount + TaxAmount == TotalAmount', message: 'Net Amount + Tax Amount must equal Total Amount.' },
  ];
  const DEBOUNCE_MS = 400; // useLiveRuleIssues.ts
  const STATUS = {
    AutoAccepted: { icon: '✅', label: 'Auto Accepted', tone: 'ok' },
    NeedsReview: { icon: '⚠', label: 'Needs Review', tone: 'warn' },
    Validated: { icon: '✔', label: 'Validated', tone: 'ok' },
    Corrected: { icon: '✎', label: 'Corrected', tone: 'info' },
  };
  const FILTERS = [
    { key: 'all', label: 'All Fields' }, { key: 'needsReview', label: 'Needs Review' },
    { key: 'lowConfidence', label: 'Low Field Confidence' }, { key: 'modified', label: 'Modified' }, { key: 'validated', label: 'Validated' },
  ];
  const CONF_ICON = { high: '🟢', medium: '🟡', low: '🔴' };

  // ---- State --------------------------------------------------------------------------------------------------
  let fields, issues, filter, search, selectedId, checking, timer, logN;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function reset() {
    // Option 2: a field a rule names but the document did not yield gets an empty "Not extracted" card.
    const ruleFields = new Set(RULES.flatMap((r) => namesIn(r.expression)));
    const empty = SCHEMA_ONLY.filter((s) => ruleFields.has(s.fieldName.toLowerCase())).map((s, i) => ({
      fieldId: `x${i}`, fieldName: s.fieldName, label: s.label, value: '', confidence: 0, status: 'NeedsReview', page: null,
      required: false, notExtracted: true, reason: 'Not extracted from the document. A validation rule uses this field.',
    }));
    fields = SAMPLE_FIELDS.map((f) => ({ ...f, original: f.value, dirty: false })).concat(empty.map((f) => ({ ...f, original: '', dirty: false })));
    filter = 'all'; search = ''; selectedId = null; checking = false; logN = 0;
    $('log').innerHTML = ''; $('search').value = ''; $('statusText').textContent = 'In Review';
    ['rejectBtn', 'assignBtn'].forEach((id) => { $(id).disabled = false; });
    issues = serverValidate('GET /reviews/{id}/workspace');
    render();
  }

  // ---- Rule engine (same results as SchemaRules.cs) -------------------------------------------------------------
  // ==, != treat a missing value as null; <, >, <=, >= and arithmetic skip the rule when a value is missing.
  const UNKNOWN = Symbol('unknown');
  function namesIn(expr) { return (expr.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter((w) => w !== 'null').map((w) => w.toLowerCase()); }
  function num(v) {
    if (v === null || v === UNKNOWN) return null;
    let s = String(v).replace(/[^\d.,-]/g, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    const n = Number(s); return s !== '' && Number.isFinite(n) ? n : null;
  }
  function date(v) { if (v === null || v === UNKNOWN || !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return null; const t = Date.parse(v); return Number.isNaN(t) ? null : t; }
  function evaluate(expr, values) {
    const operand = (tok) => {
      tok = tok.trim();
      if (tok === 'null') return null;
      if (/^-?\d+(\.\d+)?$/.test(tok)) return Number(tok);
      if (tok.includes('+')) {
        const parts = tok.split('+').map(operand).map(num);
        return parts.some((p) => p === null) ? UNKNOWN : parts.reduce((a, b) => a + b, 0);
      }
      const v = values[tok.toLowerCase()];
      return v === undefined || v === '' ? null : v;
    };
    const m = expr.match(/^(.*?)\s*(==|!=|<=|>=|<|>)\s*(.*)$/);
    const a = operand(m[1]); const b = operand(m[3]); const op = m[2];
    if (a === UNKNOWN || b === UNKNOWN) return UNKNOWN;
    if (op === '==' || op === '!=') {
      let eq;
      if (a === null || b === null) eq = a === null && b === null;
      else if (num(a) !== null && num(b) !== null) eq = num(a) === num(b);
      else eq = String(a).toLowerCase() === String(b).toLowerCase();
      return op === '==' ? eq : !eq;
    }
    if (a === null || b === null) return UNKNOWN;
    let x = num(a), y = num(b);
    if (x === null || y === null) { x = date(a); y = date(b); }
    if (x === null || y === null) return UNKNOWN;
    return { '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[op];
  }

  // Simulated POST /reviews/{id}/validate: returns ruleIssues[] for the current values. Only failed rules are issues.
  function serverValidate(call) {
    const values = Object.fromEntries(fields.map((f) => [f.fieldName.toLowerCase(), f.value.trim()]));
    const out = RULES.filter((r) => evaluate(r.expression, values) === false).map((r) => ({
      ruleId: r.id, severity: r.severity, message: r.message,
      fieldName: namesIn(r.expression)[0], // a multi-field rule belongs to the first field it names
    }));
    log(`${call} → ${out.length} rule issue${out.length === 1 ? '' : 's'} (${out.filter((i) => i.severity === 'Error').length} error, ${out.filter((i) => i.severity === 'Warning').length} warning)`);
    return out;
  }
  function log(text) { const li = document.createElement('li'); li.textContent = `${++logN}. ${new Date().toLocaleTimeString()}  ${text}`; $('log').prepend(li); }

  // ---- Derived state ------------------------------------------------------------------------------------------
  const issuesOf = (f) => issues.filter((i) => i.fieldName === f.fieldName.toLowerCase());
  const requiredMissing = (f) => f.required && !f.value.trim(); // checked in the browser, clears instantly
  const errorsOf = (f) => issuesOf(f).filter((i) => i.severity === 'Error');
  const needsFix = (f) => requiredMissing(f) || errorsOf(f).length > 0; // warnings never count as "to fix"
  const level = (c) => (c >= 90 ? 'high' : c >= 70 ? 'medium' : 'low');
  function progress() {
    const c = { AutoAccepted: 0, Validated: 0, Corrected: 0, NeedsReview: 0 };
    fields.forEach((f) => { c[f.status] += 1; });
    const total = fields.length; const done = total - c.NeedsReview;
    return { total, ...c, pct: total ? Math.round((done / total) * 100) : 0 };
  }
  function gate(p) {
    if (p.NeedsReview > 0) return { ok: false, msg: `${p.NeedsReview} field${p.NeedsReview === 1 ? '' : 's'} still require${p.NeedsReview === 1 ? 's' : ''} review.` };
    return { ok: true, msg: 'Review Completed. Document can now be approved.' };
  }
  function matches(f) {
    const t = search.trim().toLowerCase();
    if (t && !f.label.toLowerCase().includes(t) && !f.value.toLowerCase().includes(t)) return false;
    switch (filter) {
      case 'needsReview': return f.status === 'NeedsReview';
      case 'lowConfidence': return f.confidence < 70;
      case 'modified': return f.dirty;
      case 'validated': return f.status === 'Validated' || f.status === 'AutoAccepted';
      default: return true;
    }
  }

  // ---- Rendering ----------------------------------------------------------------------------------------------
  function render() {
    renderProgress(); renderList(); renderIssues(); renderViewer(); renderHeader();
  }
  function renderHeader() {
    const g = gate(progress());
    const approve = $('approveBtn'); approve.disabled = !g.ok; approve.title = g.ok ? '' : g.msg;
    $('saveDraft').disabled = !fields.some((f) => f.dirty);
    $('updatedAt').textContent = new Date().toLocaleString();
  }
  function renderProgress() {
    const p = progress(); const g = gate(p);
    const chips = [['Auto Accepted', p.AutoAccepted, 'ok'], ['Validated', p.Validated, 'ok'], ['Corrected', p.Corrected, 'info'], ['Needs Review', p.NeedsReview, p.NeedsReview > 0 ? 'bad' : 'warn']];
    $('progress').innerHTML = `
      <div class="review-progress__head"><h2 class="review-progress__title">Review Progress</h2><span class="review-progress__pct">${p.pct}% Complete</span></div>
      <div class="review-progress__bar" role="progressbar" aria-label="Review completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><span class="review-progress__fill" style="width:${p.pct}%"></span></div>
      <dl class="review-progress__counts">
        <div class="review-progress__chip review-progress__chip--total"><dt>Total Fields</dt><dd>${p.total}</dd></div>
        ${chips.map(([l, v, t]) => `<div class="review-progress__chip review-progress__chip--${t}"><dt>${l}</dt><dd>${v}</dd></div>`).join('')}
      </dl>
      <p class="review-progress__gate review-progress__gate--${g.ok ? 'ok' : 'blocked'}" role="status">${esc(g.msg)}</p>`;
  }
  function renderList() {
    const fix = fields.filter(needsFix).length;
    $('fixCount').textContent = fix === 0 ? 'No errors left to fix.' : `${fix} field${fix === 1 ? '' : 's'} to fix`;
    $('nextError').disabled = fix === 0;
    $('filters').innerHTML = FILTERS.map((f) => `<button type="button" data-filter="${f.key}" aria-pressed="${filter === f.key}" class="extraction-panel__filter${filter === f.key ? ' extraction-panel__filter--active' : ''}">${f.label}</button>`).join('');
    $('checking').textContent = checking ? 'Checking rules…' : '';
    const visible = fields.filter(matches);
    const list = $('list');
    const active = document.activeElement && document.activeElement.dataset.fieldInput;
    const caret = active ? document.activeElement.selectionStart : null;
    list.innerHTML = visible.length === 0 ? '<p class="muted extraction-panel__empty">No fields match the current search or filter.</p>' : visible.map(card).join('');
    if (active) { const el = list.querySelector(`[data-field-input="${active}"]`); if (el) { el.focus(); el.setSelectionRange(caret, caret); } }
  }
  function card(f) {
    const st = STATUS[f.status]; const lv = level(f.confidence);
    const mine = issuesOf(f); const errs = mine.filter((i) => i.severity === 'Error'); const warns = mine.filter((i) => i.severity === 'Warning');
    const reqMissing = requiredMissing(f);
    const tone = errs.length || reqMissing ? ' extraction-card--rule-error' : warns.length ? ' extraction-card--rule-warning' : '';
    const readOnly = f.status === 'Validated' && !f.reopened;
    const msg = (i) => `<span class="review-workspace__field-error extraction-card__rule-message${i.severity === 'Warning' ? ' extraction-card__rule-message--warning' : ''}" role="${i.severity === 'Error' ? 'alert' : 'status'}"><span class="extraction-card__rule-tag">${i.severity === 'Error' ? '⚠ Business Rule' : 'ℹ Business Rule'}</span>${esc(i.message)}</span>`;
    return `
    <article data-field-id="${f.fieldId}" class="extraction-card extraction-card--${f.status.toLowerCase()}${selectedId === f.fieldId ? ' extraction-card--selected' : ''}${f.dirty ? ' extraction-card--dirty' : ''}${f.notExtracted ? ' extraction-card--notextracted' : ''}${tone}">
      <header class="extraction-card__head">
        <span class="extraction-card__status extraction-card__status--${st.tone}" title="${st.label}"><span aria-hidden="true">${st.icon}</span> ${esc(f.label)}${f.required ? '<span class="review-form__required" aria-label="required"> *</span>' : ''}</span>
        ${f.notExtracted ? '<span class="extraction-card__notextracted">Not extracted from the document</span>' : ''}
      </header>
      <p class="extraction-card__label muted">Value</p>
      <input class="extraction-card__input" aria-label="${esc(f.fieldName)} value" data-field-input="${f.fieldId}" value="${esc(f.value)}" ${readOnly ? 'readonly' : ''} ${f.notExtracted ? 'placeholder="Enter the value from the document"' : ''} aria-invalid="${errs.length > 0 || reqMissing}">
      ${reqMissing ? '<span class="review-workspace__field-error" role="alert">This field is required.</span>' : ''}
      ${errs.map(msg).join('')}${warns.map(msg).join('')}
      ${f.status === 'Corrected' && f.original !== f.value ? `<p class="extraction-card__original muted">Original: <span>${esc(f.original || '—')}</span></p>` : ''}
      <footer class="extraction-card__meta">
        <span class="extraction-card__confidence extraction-card__confidence--${lv}" aria-label="Field Confidence ${f.confidence}%"><span aria-hidden="true">${CONF_ICON[lv]}</span> Field Confidence: ${f.confidence}%</span>
        <span class="extraction-card__status-text extraction-card__status-text--${st.tone}">Status: ${st.label}</span>
        ${f.page ? `<span class="muted" title="Source page">Page ${f.page}</span>` : ''}
      </footer>
      ${f.reason && f.status === 'NeedsReview' ? `<p class="extraction-card__reason">Reason: ${esc(f.reason)}</p>` : ''}
      ${readOnly ? `<div class="extraction-card__actions"><button type="button" class="secondary-button" data-action="edit" aria-label="Edit ${esc(f.fieldName)}">Edit</button></div>` : ''}
      ${f.status === 'NeedsReview' ? `<div class="extraction-card__actions"><button type="button" class="secondary-button" data-action="validate" aria-label="Validate ${esc(f.fieldName)}" ${reqMissing ? 'disabled' : ''}>Validate</button><button type="button" class="secondary-button" data-action="edit" aria-label="Edit ${esc(f.fieldName)}">Edit</button></div>` : ''}
    </article>`;
  }
  function issueCard(title, tone, list, note) {
    if (list.length === 0) return '';
    return `<section class="rule-issues rule-issues--${tone}" aria-label="${title}">
      <h3 class="rule-issues__title"><span class="rule-issues__icon" aria-hidden="true">${tone === 'error' ? '!' : 'i'}</span>${title}<span class="rule-issues__count">${list.length}</span></h3>
      ${note ? `<p class="note" style="margin:8px 12px 0">${esc(note)}</p>` : ''}
      <ul class="rule-issues__list">${list.map((i) => {
        const t = fields.find((f) => f.fieldName.toLowerCase() === i.fieldName);
        return `<li class="rule-issues__item"><span class="rule-issues__message">${esc(i.message)}</span>${t
          ? `<button type="button" class="rule-issues__field" data-goto="${t.fieldId}" aria-label="${esc(i.message)} - go to ${esc(t.label)}">${esc(t.label)}</button>`
          : `<span class="rule-issues__field rule-issues__field--static">${esc(i.fieldName)}</span>`}</li>`;
      }).join('')}</ul></section>`;
  }
  function renderIssues() {
    $('issues').innerHTML = issueCard('Rule Errors', 'error', issues.filter((i) => i.severity === 'Error'))
      + issueCard('Rule Warnings', 'warning', issues.filter((i) => i.severity === 'Warning'));
  }
  function renderViewer() {
    const v = (name) => fields.find((f) => f.fieldName === name);
    const word = (name, text) => { const f = v(name); return f && f.page ? `<span class="proto-word${selectedId === f.fieldId ? ' proto-word--selected' : ''}" data-select="${f.fieldId}">${esc(text)}</span>` : esc(text); };
    $('viewer').innerHTML = `<div class="proto-page" aria-label="Page 1">
      <h2>INVOICE</h2><p class="muted">Contoso Supplies Ltd · 12 Market Street · Chennai</p>
      <p>Invoice No: ${word('InvoiceNumber', 'INV-2024-0042')}<br>Invoice Date: ${word('InvoiceDate', '2024-03-20')}<br>Due Date: ${word('DueDate', '2024-03-15')}</p>
      <p><strong>Bill To:</strong> Fabrikam Inc, 400 Lake Road, Bengaluru</p>
      <table><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Amount</th></tr></thead>
      <tbody><tr><td>Printer paper A4 (box)</td><td class="num">3</td><td class="num">30.00</td></tr><tr><td>Toner cartridge</td><td class="num">1</td><td class="num">15.00</td></tr></tbody></table>
      <p style="text-align:right">Net Amount: ${word('SubtotalAmount', '45.00')}<br>Tax (18%): <span class="muted">smudged</span><br><strong>Total:</strong> <span class="muted">torn corner</span></p>
    </div>`;
  }

  // ---- Interactions -------------------------------------------------------------------------------------------
  function select(id, focus) {
    selectedId = id; render();
    const el = document.querySelector(`[data-field-id="${id}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); el.classList.add('extraction-card--flash'); }
    if (focus) document.querySelector(`[data-field-input="${id}"]`)?.focus();
  }
  function onEdit(id, value) {
    const f = fields.find((x) => x.fieldId === id);
    f.value = value; f.dirty = value !== f.original;
    if (f.status === 'NeedsReview' || f.status === 'AutoAccepted' || f.status === 'Corrected') f.status = f.dirty ? 'Corrected' : (SAMPLE_FIELDS.find((s) => s.fieldId === id)?.status ?? 'NeedsReview');
    // Instant clear: required errors are re-checked in the browser now; rule messages wait for the server.
    checking = true; render();
    clearTimeout(timer);
    timer = setTimeout(() => { issues = serverValidate('POST /reviews/{id}/validate'); checking = false; render(); }, DEBOUNCE_MS);
  }

  document.addEventListener('input', (e) => { if (e.target.dataset.fieldInput) onEdit(e.target.dataset.fieldInput, e.target.value); });
  document.addEventListener('focusin', (e) => { const id = e.target.dataset?.fieldInput; if (id && selectedId !== id) { selectedId = id; renderViewer(); document.querySelectorAll('.extraction-card').forEach((c) => c.classList.toggle('extraction-card--selected', c.dataset.fieldId === id)); } });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-select], .extraction-card');
    if (!t) return;
    if (t.dataset.goto) return select(t.dataset.goto, true);
    if (t.dataset.select) return select(t.dataset.select, false);
    if (t.dataset.filter) { filter = t.dataset.filter; return renderList(); }
    if (t.dataset.tab) return tab(t.dataset.tab);
    const cardEl = t.closest('.extraction-card');
    if (t.dataset.action && cardEl) {
      const f = fields.find((x) => x.fieldId === cardEl.dataset.fieldId);
      if (t.dataset.action === 'validate') { f.status = 'Validated'; f.dirty = true; render(); }
      else { f.reopened = true; render(); select(f.fieldId, true); }
      return;
    }
    if (cardEl && t === cardEl) select(cardEl.dataset.fieldId, false);
  });
  $('search').addEventListener('input', (e) => { search = e.target.value; renderList(); });
  $('nextError').addEventListener('click', () => {
    const order = fields.filter(needsFix); if (!order.length) return;
    const i = order.findIndex((f) => f.fieldId === selectedId);
    select(order[(i + 1) % order.length].fieldId, true);
  });
  $('saveDraft').addEventListener('click', () => {
    issues = serverValidate('PUT /reviews/{id}/draft (server re-checks rules)');
    fields.forEach((f) => { f.dirty = false; f.original = f.value; });
    notice('success', 'Draft saved.'); render();
  });
  $('resetDemo').addEventListener('click', () => { closeDialog(); notice(null); reset(); });
  $('backBtn').addEventListener('click', () => notice('success', 'Prototype: would return to the Review Queue.'));
  $('rejectBtn').addEventListener('click', () => notice('success', 'Prototype: the Reject dialog is unchanged and not part of this prototype.'));
  $('assignBtn').addEventListener('click', () => notice('success', 'Prototype: the Assign dialog is unchanged and not part of this prototype.'));
  $('approveBtn').addEventListener('click', openApprove);
  function tab(name) {
    document.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === name; b.classList.toggle('review-station-layout__tab--active', on); b.setAttribute('aria-selected', on); });
    $('split').className = `review-station-layout__split review-station-layout__split--${name}`;
    $('history').className = `review-station-layout__history review-station-layout__history--${name}`;
  }
  function notice(tone, text) {
    const n = $('saveNotice');
    if (!tone) { n.hidden = true; return; }
    n.hidden = false; n.className = `review-save-notice review-save-notice--${tone}`; n.setAttribute('role', tone === 'error' ? 'alert' : 'status'); n.textContent = text;
  }

  // ---- Approve dialog (ApproveReviewDialog + ModalShell) --------------------------------------------------------
  let lastFocus = null;
  function openApprove() {
    issues = serverValidate('POST /reviews/{id}/validate (before approve)');
    render();
    lastFocus = document.activeElement;
    const p = progress(); const canOverride = $('canOverride').checked;
    const errs = issues.filter((i) => i.severity === 'Error'); const warns = issues.filter((i) => i.severity === 'Warning');
    const dirty = fields.filter((f) => f.dirty).length;
    $('dialogRoot').innerHTML = `
    <div class="proto-overlay" style="position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:1000">
      <div role="dialog" aria-modal="true" aria-label="Approve review" tabindex="-1" id="dlg" style="background:#fff;border-radius:12px;padding:24px;width:560px;max-width:95vw;max-height:90vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,.25);outline:none">
        <h2 style="margin-top:0">Approve Document</h2>
        <p class="note"><span>Are you sure you want to approve this document?</span> <span>This action will complete the review process.</span></p>
        <div class="card approve-dialog__document">
          <div><span class="approve-dialog__caption">Document</span><strong class="approve-dialog__document-name">INV-2024-0042.pdf</strong></div>
          <div><span class="approve-dialog__caption">Review Status</span><strong>In Review</strong></div>
        </div>
        <section aria-label="Validation Summary" class="approve-dialog__section">
          <h3 class="approve-dialog__heading">Validation Summary</h3>
          <ul class="approve-dialog__summary">
            <li>Total Fields: ${p.total}</li><li>Review Complete: ${p.pct}%</li><li>Auto Accepted Fields: ${p.AutoAccepted}</li>
            <li>Validated Fields: ${p.Validated}</li><li>Corrected Fields: ${p.Corrected}</li><li>Needs Review Fields: ${p.NeedsReview}</li>
            <li>Modified Fields: ${dirty}</li><li>Low Confidence Fields: ${fields.filter((f) => f.confidence < 70 && f.status === 'NeedsReview').length}</li><li>Validation Issues: ${p.NeedsReview}</li>
          </ul>
        </section>
        ${errs.length ? `<div role="alert" class="approve-dialog__section">${issueCard('Rule Errors', 'error', errs, canOverride
          ? `${errs.length} validation rule${errs.length === 1 ? '' : 's'} failed. Give a reason to approve anyway; it is recorded in the audit trail.`
          : `${errs.length} validation rule${errs.length === 1 ? '' : 's'} failed. You need the Review.Override permission to approve anyway, or correct the values.`)}</div>` : ''}
        ${errs.length && canOverride ? `<label class="field approve-dialog__section"><span>Override reason</span><textarea rows="2" maxlength="2000" id="overrideReason" aria-label="Override reason" aria-required="true"></textarea><span class="note">Required. Explain why the document is correct despite the failed rules.</span></label>` : ''}
        ${warns.length ? `<div role="status" class="approve-dialog__section">${issueCard('Rule Warnings', 'warning', warns, 'Warnings do not block approval.')}</div>` : ''}
        <label class="field approve-dialog__section"><span>Approval comments (optional)</span><textarea rows="3" maxlength="2000" id="comments" aria-label="Approval comments"></textarea></label>
        ${dirty ? `<p role="status" class="note">${dirty} unsaved field change(s) will be sent with the approval.</p>` : ''}
        <div class="bar" style="justify-content:flex-end;margin-top:16px">
          <button type="button" class="btn" id="dlgCancel">Cancel</button>
          <button type="button" class="btn pri" id="dlgApprove">Approve</button>
        </div>
      </div>
    </div>`;
    const okBtn = $('dlgApprove'); const reason = $('overrideReason');
    const sync = () => { okBtn.disabled = errs.length > 0 && (!canOverride || !reason || reason.value.trim() === ''); };
    sync(); reason?.addEventListener('input', sync);
    $('dlgCancel').addEventListener('click', closeDialog);
    $('dlg').querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const id = b.dataset.goto; closeDialog(); select(id, true); }));
    okBtn.addEventListener('click', () => {
      const overridden = errs.length > 0;
      log(`POST /reviews/{id}/approve${overridden ? ' {overrideReason}' : ''} → 200 ${overridden ? '(ReviewApprovalOverridden audited, export allowed)' : ''}`);
      closeDialog(); $('statusText').textContent = 'Completed';
      ['saveDraft', 'approveBtn', 'rejectBtn', 'assignBtn'].forEach((id) => { $(id).disabled = true; });
      document.querySelectorAll('[data-field-input]').forEach((i) => { i.readOnly = true; });
      notice('success', overridden ? 'Document approved with override. The reason is recorded in the audit trail.' : 'Document approved.');
    });
    $('dlg').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeDialog(); return; }
      if (e.key !== 'Tab') return;
      const items = Array.from($('dlg').querySelectorAll('button:not([disabled]), textarea, input'));
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    ($('dlg').querySelector('textarea, button:not([disabled])') ?? $('dlg')).focus();
  }
  function closeDialog() { $('dialogRoot').innerHTML = ''; lastFocus?.focus?.(); }

  reset();
})();
