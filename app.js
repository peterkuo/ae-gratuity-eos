'use strict';

const el = id => document.getElementById(id);
const storageKey = 'ae-gratuity-eos.language';
const stateKey = 'ae-gratuity-eos.state.v1';
const stateV2Key = 'ae-gratuity-eos.state.v2';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

function buildDefaultV2State() {
  return {
    schemaVersion: 2,
    basicSalaryAed: SAMPLE_INPUT.basicSalaryAed,
    allowancesAed: SAMPLE_INPUT.allowancesAed,
    startDate: SAMPLE_INPUT.startDate,
    endDate: SAMPLE_INPUT.endDate,
    unpaidLeaveDays: SAMPLE_INPUT.unpaidLeaveDays,
    deductionsAed: SAMPLE_INPUT.deductionsAed
  };
}

function isValidPersistedV2(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  if (obj.schemaVersion !== 2) return false;
  if (typeof obj.basicSalaryAed !== 'number' || !Number.isFinite(obj.basicSalaryAed) || obj.basicSalaryAed < 0 || obj.basicSalaryAed > 10_000_000) return false;
  if (typeof obj.allowancesAed !== 'number' || !Number.isFinite(obj.allowancesAed) || obj.allowancesAed < 0 || obj.allowancesAed > 10_000_000) return false;
  if (typeof obj.deductionsAed !== 'number' || !Number.isFinite(obj.deductionsAed) || obj.deductionsAed < 0 || obj.deductionsAed > 10_000_000) return false;
  if (typeof obj.unpaidLeaveDays !== 'number' || !Number.isInteger(obj.unpaidLeaveDays) || obj.unpaidLeaveDays < 0 || obj.unpaidLeaveDays > 36_500) return false;
  if (parseIsoDateUtc(obj.startDate) === null || parseIsoDateUtc(obj.endDate) === null) return false;
  return true;
}

function transformV1ToV2(v1) {
  const normalized = normalizeInput(v1);
  return {
    schemaVersion: 2,
    basicSalaryAed: normalized.basicSalaryAed,
    allowancesAed: normalized.allowancesAed,
    startDate: normalized.startDate,
    endDate: normalized.endDate,
    unpaidLeaveDays: normalized.unpaidLeaveDays,
    deductionsAed: normalized.deductionsAed
  };
}

function projectV2ToV1(v2) {
  if (!isValidPersistedV2(v2)) return { lossless: false, v1State: null };
  return {
    lossless: true,
    v1State: {
      basicSalaryAed: v2.basicSalaryAed,
      allowancesAed: v2.allowancesAed,
      startDate: v2.startDate,
      endDate: v2.endDate,
      unpaidLeaveDays: v2.unpaidLeaveDays,
      deductionsAed: v2.deductionsAed,
      schemaVersion: 1
    }
  };
}

const stateStorage = globalThis.CalculatorKit.createRevisionSafeStorage({
  appId: 'ae-gratuity-eos',
  legacyKey: stateKey,
  v2Key: stateV2Key,
  targetSchemaVersion: 2,
  defaultState: buildDefaultV2State(),
  validateV2: isValidPersistedV2,
  transformV1ToV2,
  projectV2ToV1
});

function toRawState(v2) {
  return {
    basicSalaryAed: String(v2.basicSalaryAed),
    allowancesAed: String(v2.allowancesAed),
    startDate: String(v2.startDate),
    endDate: String(v2.endDate),
    unpaidLeaveDays: String(v2.unpaidLeaveDays),
    deductionsAed: String(v2.deductionsAed)
  };
}

let state = loadState();
let activeTab = 'calc';
let undoSnapshot = null;
let toastTimer = 0;

function loadState() {
  try {
    const loaded = stateStorage.load();
    if (loaded && loaded.state && isValidPersistedV2(loaded.state)) {
      return toRawState(loaded.state);
    }
  } catch {
    // Fall through safely to default sample state.
  }
  return cloneSampleState();
}

function cloneSampleState() {
  return toRawState(buildDefaultV2State());
}

function saveStateIfValid(res) {
  if (!res || !res.actionsAllowed) return;
  try {
    const candidate = {
      schemaVersion: 2,
      basicSalaryAed: res.input.basicSalaryAed,
      allowancesAed: res.input.allowancesAed,
      startDate: res.input.startDate,
      endDate: res.input.endDate,
      unpaidLeaveDays: res.input.unpaidLeaveDays,
      deductionsAed: res.input.deductionsAed
    };
    if (isValidPersistedV2(candidate)) {
      stateStorage.save(candidate);
    }
  } catch {
    // Ignore private-mode or quota errors cleanly.
  }
}

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? (options.canUndo ? 3800 : 1800);
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (toastUndo) toastUndo.hidden = !options.canUndo;
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (toastUndo) toastUndo.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatAedFromFils(fils) {
  const sign = fils < 0 ? '-' : '';
  const abs = Math.abs(Math.round(fils));
  const aed = abs / 100;
  return sign + aed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' AED';
}

function formatSignedAedFromFils(fils) {
  if (fils <= 0) return '0.00 AED';
  return '-' + formatAedFromFils(fils);
}

function setActiveTab(tab) {
  activeTab = tab === 'breakdown' ? 'breakdown' : 'calc';
  const isCalc = activeTab === 'calc';
  el('tabCalc').setAttribute('aria-selected', String(isCalc));
  el('tabBreakdown').setAttribute('aria-selected', String(!isCalc));
  el('panelInputs').classList.toggle('is-active', isCalc);
  el('panelBreakdown').classList.toggle('is-active', !isCalc);
}

function syncFormFromState() {
  el('basicSalaryInput').value = state.basicSalaryAed === '__INVALID__' ? '' : state.basicSalaryAed;
  el('startDateInput').value = state.startDate;
  el('endDateInput').value = state.endDate;
  el('unpaidLeaveInput').value = state.unpaidLeaveDays === '__INVALID__' ? '' : state.unpaidLeaveDays;
  el('allowancesInput').value = state.allowancesAed === '__INVALID__' ? '' : state.allowancesAed;
  el('deductionsInput').value = state.deductionsAed === '__INVALID__' ? '' : state.deductionsAed;
  for (const btn of document.querySelectorAll('[data-salary]')) {
    btn.classList.toggle('is-active', Number(btn.dataset.salary) === Number(state.basicSalaryAed) && state.basicSalaryAed !== '');
  }
}

function updateLawReviewBanner(t) {
  const banner = el('lawReviewWarn');
  const textEl = el('lawReviewWarnText');
  if (!banner || !textEl) return;
  const due = isLawReviewDue(new Date(), LAW_META);
  banner.hidden = !due;
  if (due) {
    textEl.textContent = t.lawReviewWarn.replace('{reviewDue}', LAW_META.reviewDue);
  }
}

function buildShareSummary(res, t) {
  const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
  const yrs = res.serviceYears.toFixed(2);
  const net = formatAedFromFils(res.netPayableFils);
  const headline = `${t.appTitle}: ${net} (${yrs} ${t.yearsUnit} · ${LAW_META.taxYear})`;
  return url ? `${headline} — ${url}` : headline;
}

function setBidiSegments(node, parts) {
  if (!node) return;
  const frag = document.createDocumentFragment();
  for (const part of parts) {
    if (typeof part === 'string') {
      frag.append(document.createTextNode(part));
    } else if (part && typeof part.ltr === 'string') {
      const bdi = document.createElement('bdi');
      bdi.dir = 'ltr';
      bdi.textContent = part.ltr;
      frag.append(bdi);
    }
  }
  node.replaceChildren(frag);
}

const INPUT_FIELD_MAP = {
  basicSalaryAed: 'basicSalaryInput',
  allowancesAed: 'allowancesInput',
  startDate: 'startDateInput',
  endDate: 'endDateInput',
  unpaidLeaveDays: 'unpaidLeaveInput',
  deductionsAed: 'deductionsInput'
};

function clearFieldInvalidFlags() {
  for (const domId of Object.values(INPUT_FIELD_MAP)) {
    const node = el(domId);
    if (node) node.removeAttribute('aria-invalid');
  }
}

function render() {
  const code = currentLang();
  const t = messages[code];
  const res = calculateEosRaw(state);

  updateLawReviewBanner(t);
  clearFieldInvalidFlags();

  const shareButton = el('shareBtn');
  const printButton = el('printBtn');
  if (shareButton) shareButton.disabled = !res.actionsAllowed;
  if (printButton) printButton.disabled = !res.actionsAllowed;

  const badge = el('statusBadge');
  badge.className = 'status-badge';
  const capFill = el('capFill');

  if (!res.actionsAllowed) {
    const invalidDomId = INPUT_FIELD_MAP[res.errorField];
    if (invalidDomId && el(invalidDomId)) el(invalidDomId).setAttribute('aria-invalid', 'true');
    el('tenureValue').textContent = '—';
    el('heroOutput').textContent = '—';
    badge.classList.add('is-warn');
    if (res.status === 'invalid_dates') {
      badge.textContent = t.badgeInvalidDates;
      setBidiSegments(el('heroSub'), [t.heroSubInvalidDates]);
    } else {
      badge.textContent = t.badgeInvalidInput;
      setBidiSegments(el('heroSub'), [t.heroSubInvalidInput]);
    }
    el('valDailyBasic').textContent = '—';
    el('valNetService').textContent = '—';
    el('formulaTier1').textContent = '';
    el('valTier1').textContent = '—';
    el('formulaTier2').textContent = '';
    el('valTier2').textContent = '—';
    el('valUncapped').textContent = '—';
    el('valCapLimit').textContent = '—';
    el('rowCapTrimmedWrap').hidden = true;
    el('rowDeductionsWrap').hidden = true;
    el('valNetPayable').textContent = '—';
    el('capPctLabel').textContent = '—';
    capFill.style.width = '0%';
    capFill.classList.remove('is-capped');
    el('printMetaLine').textContent = '';
    for (const btn of document.querySelectorAll('[data-salary]')) btn.classList.remove('is-active');
    for (const btn of document.querySelectorAll('[data-tenure]')) btn.classList.remove('is-active');
    return res;
  }

  // AE-GRATUITY-EOS-P2-001: Under 1 year displays exact net days + days remaining to 365-day threshold.
  setBidiSegments(el('tenureValue'), res.netDays < DAYS_PER_YEAR ? [
    { ltr: String(res.netDays) }, ' ' + t.daysUnit + ' · ', { ltr: String(DAYS_PER_YEAR - res.netDays) }, ' ' + t.daysUntilYear
  ] : [
    { ltr: String(res.duration.years) },
    ' ' + t.yearsUnit + ' ',
    { ltr: String(res.duration.months) },
    ' ' + t.monthsUnit + ' · ',
    { ltr: res.netDays.toLocaleString('en-US') },
    ' ' + t.daysUnit
  ]);

  el('heroOutput').textContent = formatAedFromFils(res.netPayableFils);

  let subParts = [];
  if (res.status === 'no_salary') {
    badge.classList.add('is-muted');
    badge.textContent = t.badgeNoSalary;
    subParts = [t.heroSubNoSalary];
  } else if (res.status === 'ineligible_under_1yr') {
    badge.classList.add('is-muted');
    badge.textContent = t.badgeIneligible;
    subParts = [t.heroSubIneligible];
  } else if (res.status === 'capped_2yr') {
    badge.classList.add('is-warn');
    badge.textContent = t.badgeCapped;
    subParts = [{ ltr: res.serviceYears.toFixed(2) }, ' ' + t.yearsUnit + ' · ', { ltr: res.totalGratuityDays.toFixed(2) }, ' ' + t.daysUnit];
  } else if (res.status === 'eligible_tier2') {
    badge.classList.add('is-ok');
    badge.textContent = t.badgeEligibleTier2;
    subParts = [{ ltr: res.serviceYears.toFixed(2) }, ' ' + t.yearsUnit + ' · ', { ltr: res.totalGratuityDays.toFixed(2) }, ' ' + t.daysUnit];
  } else {
    badge.classList.add('is-ok');
    badge.textContent = t.badgeEligibleTier1;
    subParts = [{ ltr: res.serviceYears.toFixed(2) }, ' ' + t.yearsUnit + ' · ', { ltr: res.totalGratuityDays.toFixed(2) }, ' ' + t.daysUnit];
  }

  setBidiSegments(el('heroSub'), subParts);

  el('valDailyBasic').textContent = formatAedFromFils(res.dailyBasicFils);
  setBidiSegments(el('valNetService'), [
    { ltr: res.serviceYears.toFixed(3) },
    ' ' + t.yearsUnit + ' (',
    { ltr: res.netDays.toLocaleString('en-US') },
    ' ' + t.dayShort + ')'
  ]);
  setBidiSegments(el('formulaTier1'), res.eligible
    ? [{ ltr: `${res.tier1Years.toFixed(3)} × 21 = ${res.tier1GratuityDays.toFixed(2)}` }, ' ' + t.dayShort]
    : [{ ltr: '0' }, ' ' + t.dayShort]);
  el('valTier1').textContent = formatAedFromFils(res.tier1Fils);

  setBidiSegments(el('formulaTier2'), res.eligible && res.tier2Days > 0
    ? [{ ltr: `${res.tier2Years.toFixed(3)} × 30 = ${res.tier2GratuityDays.toFixed(2)}` }, ' ' + t.dayShort]
    : [{ ltr: '0' }, ' ' + t.dayShort]);
  el('valTier2').textContent = formatAedFromFils(res.tier2Fils);

  el('valUncapped').textContent = formatAedFromFils(res.uncappedFils);
  el('valCapLimit').textContent = formatAedFromFils(res.capFils);

  el('rowCapTrimmedWrap').hidden = res.capTrimmedFils <= 0;
  el('valCapTrimmed').textContent = formatSignedAedFromFils(res.capTrimmedFils);

  el('rowDeductionsWrap').hidden = res.deductionsAppliedFils <= 0;
  el('valDeductions').textContent = formatSignedAedFromFils(res.deductionsAppliedFils);

  el('valNetPayable').textContent = formatAedFromFils(res.netPayableFils);

  el('capPctLabel').textContent = `${res.capProgressPct.toFixed(1)}%`;
  capFill.style.width = `${res.capProgressPct}%`;
  capFill.classList.toggle('is-capped', res.capped);

  el('printMetaLine').textContent =
    `${res.input.startDate} → ${res.input.endDate} | ${t.basicShort}: ${formatAedFromFils(res.input.basicSalaryFils)} | ${t.allowancesShort}: ${formatAedFromFils(res.input.allowancesFils)}`;

  for (const btn of document.querySelectorAll('[data-salary]')) {
    btn.classList.toggle('is-active', Number(btn.dataset.salary) === res.input.basicSalaryAed);
  }
  for (const btn of document.querySelectorAll('[data-tenure]')) {
    const targetDays = Math.round(Number(btn.dataset.tenure) * DAYS_PER_YEAR);
    btn.classList.toggle('is-active', res.unpaidAppliedDays === 0 && Math.abs(res.netDays - targetDays) <= 1);
  }
  return res;
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  for (const node of document.querySelectorAll('[data-text-html]')) {
    const key = node.dataset.textHtml;
    if (Object.hasOwn(t, key)) node.innerHTML = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'ae-gratuity-eos', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();
el('tabCalc').onclick = () => setActiveTab('calc');
el('tabBreakdown').onclick = () => setActiveTab('breakdown');

function readInputValue(id) {
  const node = el(id);
  if (!node) return '';
  if (node.validity && node.validity.badInput) return '__INVALID__';
  return node.value;
}

function updateStateFromInputs() {
  state.basicSalaryAed = readInputValue('basicSalaryInput');
  state.allowancesAed = readInputValue('allowancesInput');
  state.unpaidLeaveDays = readInputValue('unpaidLeaveInput');
  state.deductionsAed = readInputValue('deductionsInput');
  state.startDate = readInputValue('startDateInput');
  state.endDate = readInputValue('endDateInput');

  const res = render();
  saveStateIfValid(res);
}

for (const id of ['basicSalaryInput', 'startDateInput', 'endDateInput', 'unpaidLeaveInput', 'allowancesInput', 'deductionsInput']) {
  el(id).addEventListener('input', updateStateFromInputs);
}

for (const btn of document.querySelectorAll('[data-salary]')) {
  btn.addEventListener('click', () => {
    state.basicSalaryAed = String(Number(btn.dataset.salary));
    el('basicSalaryInput').value = state.basicSalaryAed;
    const res = render();
    saveStateIfValid(res);
  });
}

for (const btn of document.querySelectorAll('[data-tenure]')) {
  btn.addEventListener('click', () => {
    const years = Number(btn.dataset.tenure);
    const days = Math.round(years * DAYS_PER_YEAR) - 1;
    const endDate = parseIsoDateUtc(state.endDate) !== null ? state.endDate : SAMPLE_INPUT.endDate;
    state.endDate = endDate;
    state.startDate = addDaysUtcIso(endDate, -days);
    state.unpaidLeaveDays = '0';
    syncFormFromState();
    const res = render();
    saveStateIfValid(res);
  });
}

el('sampleBtn').onclick = () => {
  const t = messages[currentLang()];
  undoSnapshot = { ...state };
  state = cloneSampleState();
  syncFormFromState();
  const res = render();
  saveStateIfValid(res);
  showToast(t.sampleLoaded, { canUndo: true });
};

el('resetBtn').onclick = () => {
  const t = messages[currentLang()];
  undoSnapshot = { ...state };
  state = {
    basicSalaryAed: '0',
    allowancesAed: '0',
    startDate: SAMPLE_INPUT.endDate,
    endDate: SAMPLE_INPUT.endDate,
    unpaidLeaveDays: '0',
    deductionsAed: '0'
  };
  syncFormFromState();
  const res = render();
  saveStateIfValid(res);
  showToast(t.resetDone, { canUndo: true });
};

if (toastUndo) {
  toastUndo.onclick = () => {
    if (!undoSnapshot) return;
    const t = messages[currentLang()];
    state = { ...undoSnapshot };
    undoSnapshot = null;
    syncFormFromState();
    const res = render();
    saveStateIfValid(res);
    showToast(t.restored);
  };
}

el('printBtn').onclick = () => {
  const t = messages[currentLang()];
  const res = calculateEosRaw(state);
  if (!res.actionsAllowed) {
    showToast(t.actionBlockedInvalid);
    return;
  }
  window.print();
};

const shareBtn = el('shareBtn');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const res = calculateEosRaw(state);
    if (!res.actionsAllowed) {
      showToast(t.actionBlockedInvalid);
      return;
    }
    const summary = buildShareSummary(res, t);
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title: t.appTitle, text: summary, url } : { title: t.appTitle, text: summary });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summary);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };
}

syncFormFromState();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  function getFields() {
    var form = document.querySelector('main form') || document.querySelector('form') || document.querySelector('main') || document.body;
    if (!form) return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = v.closest('.kpi, .kpi-card, .metric, div');
      var lblEl = card ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1) {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = /^https?:$/.test(location.protocol);
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = document.documentElement.lang || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn) return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      btn.disabled = !!copyBtn.disabled;
      new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
        .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (navigator.share) {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      area.focus();
      area.select();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(initShareResult, 0); });
  else setTimeout(initShareResult, 0);
})();
