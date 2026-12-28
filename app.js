'use strict';

const el = id => document.getElementById(id);
const storageKey = 'ae-gratuity-eos.language';
const stateKey = 'ae-gratuity-eos.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

let state = loadState();
let activeTab = 'calc';
let undoSnapshot = null;
let toastTimer = 0;

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return cloneSampleState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return cloneSampleState();
    const normalized = normalizeInput(parsed);
    return {
      basicSalaryAed: normalized.basicSalaryAed,
      allowancesAed: normalized.allowancesAed,
      startDate: normalized.startDate,
      endDate: normalized.endDate,
      unpaidLeaveDays: normalized.unpaidLeaveDays,
      deductionsAed: normalized.deductionsAed
    };
  } catch {
    return cloneSampleState();
  }
}

function cloneSampleState() {
  return {
    basicSalaryAed: SAMPLE_INPUT.basicSalaryAed,
    allowancesAed: SAMPLE_INPUT.allowancesAed,
    startDate: SAMPLE_INPUT.startDate,
    endDate: SAMPLE_INPUT.endDate,
    unpaidLeaveDays: SAMPLE_INPUT.unpaidLeaveDays,
    deductionsAed: SAMPLE_INPUT.deductionsAed
  };
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 1 }));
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
  el('basicSalaryInput').value = String(state.basicSalaryAed);
  el('startDateInput').value = state.startDate;
  el('endDateInput').value = state.endDate;
  el('unpaidLeaveInput').value = String(state.unpaidLeaveDays);
  el('allowancesInput').value = String(state.allowancesAed);
  el('deductionsInput').value = String(state.deductionsAed);
  for (const btn of document.querySelectorAll('[data-salary]')) {
    btn.classList.toggle('is-active', Number(btn.dataset.salary) === Number(state.basicSalaryAed));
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

function render() {
  const code = currentLang();
  const t = messages[code];
  const res = calculateEos(state);

  updateLawReviewBanner(t);

  setBidiSegments(el('tenureValue'), [
    { ltr: String(res.duration.years) },
    ' ' + t.yearsUnit + ' ',
    { ltr: String(res.duration.months) },
    ' ' + t.monthsUnit + ' · ',
    { ltr: res.netDays.toLocaleString('en-US') },
    ' ' + t.daysUnit
  ]);

  el('heroOutput').textContent = formatAedFromFils(res.netPayableFils);

  const badge = el('statusBadge');
  badge.className = 'status-badge';
  let subParts = [];

  if (res.status === 'invalid_dates') {
    badge.classList.add('is-warn');
    badge.textContent = t.badgeInvalidDates;
    subParts = [t.heroSubInvalidDates];
  } else if (res.status === 'no_salary') {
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
  const capFill = el('capFill');
  capFill.style.width = `${res.capProgressPct}%`;
  capFill.classList.toggle('is-capped', res.capped);

  el('printMetaLine').textContent =
    `${state.startDate} → ${state.endDate} | ${t.basicShort}: ${formatAedFromFils(res.input.basicSalaryFils)} | ${t.allowancesShort}: ${formatAedFromFils(res.input.allowancesFils)}`;

  for (const btn of document.querySelectorAll('[data-salary]')) {
    btn.classList.toggle('is-active', Number(btn.dataset.salary) === Number(state.basicSalaryAed));
  }
  for (const btn of document.querySelectorAll('[data-tenure]')) {
    const targetDays = Math.round(Number(btn.dataset.tenure) * DAYS_PER_YEAR);
    btn.classList.toggle('is-active', res.unpaidAppliedDays === 0 && Math.abs(res.netDays - targetDays) <= 1);
  }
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

function updateStateFromInputs() {
  const basic = Number(el('basicSalaryInput').value);
  const allowances = Number(el('allowancesInput').value);
  const unpaid = Number(el('unpaidLeaveInput').value);
  const deductions = Number(el('deductionsInput').value);

  state.basicSalaryAed = Number.isFinite(basic) && basic >= 0 ? basic : 0;
  state.allowancesAed = Number.isFinite(allowances) && allowances >= 0 ? allowances : 0;
  state.unpaidLeaveDays = Number.isFinite(unpaid) && unpaid >= 0 ? Math.trunc(unpaid) : 0;
  state.deductionsAed = Number.isFinite(deductions) && deductions >= 0 ? deductions : 0;

  if (parseIsoDateUtc(el('startDateInput').value) !== null) state.startDate = el('startDateInput').value;
  if (parseIsoDateUtc(el('endDateInput').value) !== null) state.endDate = el('endDateInput').value;

  saveState();
  render();
}

for (const id of ['basicSalaryInput', 'startDateInput', 'endDateInput', 'unpaidLeaveInput', 'allowancesInput', 'deductionsInput']) {
  el(id).addEventListener('input', updateStateFromInputs);
}

for (const btn of document.querySelectorAll('[data-salary]')) {
  btn.addEventListener('click', () => {
    state.basicSalaryAed = Number(btn.dataset.salary);
    el('basicSalaryInput').value = String(state.basicSalaryAed);
    saveState();
    render();
  });
}

for (const btn of document.querySelectorAll('[data-tenure]')) {
  btn.addEventListener('click', () => {
    const years = Number(btn.dataset.tenure);
    const days = Math.round(years * DAYS_PER_YEAR) - 1;
    const endDate = parseIsoDateUtc(state.endDate) !== null ? state.endDate : SAMPLE_INPUT.endDate;
    state.endDate = endDate;
    state.startDate = addDaysUtcIso(endDate, -days);
    state.unpaidLeaveDays = 0;
    syncFormFromState();
    saveState();
    render();
  });
}

el('sampleBtn').onclick = () => {
  const t = messages[currentLang()];
  undoSnapshot = { ...state };
  state = cloneSampleState();
  syncFormFromState();
  saveState();
  render();
  showToast(t.sampleLoaded, { canUndo: true });
};

el('resetBtn').onclick = () => {
  const t = messages[currentLang()];
  undoSnapshot = { ...state };
  state = {
    basicSalaryAed: 0,
    allowancesAed: 0,
    startDate: SAMPLE_INPUT.endDate,
    endDate: SAMPLE_INPUT.endDate,
    unpaidLeaveDays: 0,
    deductionsAed: 0
  };
  syncFormFromState();
  saveState();
  render();
  showToast(t.resetDone, { canUndo: true });
};

if (toastUndo) {
  toastUndo.onclick = () => {
    if (!undoSnapshot) return;
    const t = messages[currentLang()];
    state = { ...undoSnapshot };
    undoSnapshot = null;
    syncFormFromState();
    saveState();
    render();
    showToast(t.restored);
  };
}

el('printBtn').onclick = () => {
  window.print();
};

const shareBtn = el('shareBtn');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const res = calculateEos(state);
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
