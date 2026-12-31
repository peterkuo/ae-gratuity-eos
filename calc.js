'use strict';

// UAE End of Service Gratuity (EOS) compatibility engine backed by calculator-kit (L1 JSON DAG).
// UAE Federal Decree-Law No. 33 of 2021 (Article 51) & Cabinet Resolution No. 1 of 2022.
// Delegates all statutory math, date spans, and rounding to the locked BigInt runtime
// in calc-kit.js + calc-descriptor.js (zero floating-point drift, 100% single-repo self-contained).

const _eosKit = (typeof globalThis !== 'undefined' && globalThis.CalculatorKit)
  ? globalThis.CalculatorKit
  : require('./calc-kit.js');
const _eosDescriptor = (typeof globalThis !== 'undefined' && globalThis.CalculatorDescriptor)
  ? globalThis.CalculatorDescriptor
  : require('./calc-descriptor.js');
const _eosEngine = _eosKit.createCalculatorEngine(_eosDescriptor);

const LAW_META = Object.freeze({
  region: _eosDescriptor.LAW_META.region,
  jurisdiction: _eosDescriptor.LAW_META.jurisdiction,
  taxYear: _eosDescriptor.LAW_META.taxYear,
  effectiveFrom: _eosDescriptor.LAW_META.effectiveFrom,
  effectiveTo: _eosDescriptor.LAW_META.effectiveTo,
  reviewDue: _eosDescriptor.LAW_META.reviewDue,
  authority: _eosDescriptor.LAW_META.authority,
  officialUrl: _eosDescriptor.LAW_META.officialUrl,
  checkedAt: _eosDescriptor.LAW_META.checkedAt,
  timeZone: _eosDescriptor.LAW_META.timeZone
});

const MS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 365;
const TIER1_DAYS_LIMIT = 5 * DAYS_PER_YEAR; // 1825 days
const MAX_SALARY_FILS = 1_000_000_000; // 10,000,000 AED
const MAX_UNPAID_DAYS = 36_500;

const SAMPLE_INPUT = Object.freeze({
  basicSalaryAed: 15000,
  allowancesAed: 0,
  startDate: '2020-03-01',
  endDate: '2026-12-28',
  unpaidLeaveDays: 0,
  deductionsAed: 0
});

function parseIsoDateUtc(value) {
  const parsed = _eosKit.parseStrictIsoDate(value);
  if (parsed.status !== 'ok') return null;
  return parsed.value.dayIndex * MS_PER_DAY;
}

function formatUtcIsoDate(utcMs) {
  const d = new Date(utcMs);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysUtcIso(isoDate, deltaDays) {
  const utc = parseIsoDateUtc(isoDate);
  if (utc === null) return isoDate;
  return formatUtcIsoDate(utc + Math.round(deltaDays) * MS_PER_DAY);
}

function isLawReviewDue(now = new Date(), meta = LAW_META) {
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return false;
  return Boolean(_eosKit.checkLawReviewDue(meta, d).due);
}

function toFils(aedValue, fallback = 0) {
  if (typeof aedValue === 'string') {
    const trimmed = aedValue.trim();
    if (!trimmed) return fallback;
    const parsed = _eosKit.parseStrictInputNumber(trimmed, {
      digits: 2,
      decimal: '.',
      group: ',',
      allowGrouping: true,
      signed: false,
      min: 0n,
      max: BigInt(MAX_SALARY_FILS)
    });
    if (parsed.status === 'ok') return Number(parsed.value);
    const num = Number(trimmed.replaceAll(',', ''));
    if (!Number.isFinite(num)) return fallback;
    const big = _eosKit.roundMajorNumberToMinorBigInt(Math.min(MAX_SALARY_FILS / 100, Math.max(0, num)), 2, 'HALF_UP');
    return Math.min(MAX_SALARY_FILS, Math.max(0, Number(big)));
  }
  const n = Number(aedValue);
  if (!Number.isFinite(n)) return fallback;
  if (n <= 0) return 0;
  if (n >= MAX_SALARY_FILS / 100) return MAX_SALARY_FILS;
  const big = _eosKit.roundMajorNumberToMinorBigInt(n, 2, 'HALF_UP');
  return Math.min(MAX_SALARY_FILS, Math.max(0, Number(big)));
}

function clampInt(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function normalizeInput(raw = {}) {
  const basicSalaryFils = toFils(raw.basicSalaryAed, toFils(SAMPLE_INPUT.basicSalaryAed));
  const allowancesFils = toFils(raw.allowancesAed, 0);
  const deductionsFils = toFils(raw.deductionsAed, 0);
  const startDate = parseIsoDateUtc(raw.startDate) !== null ? String(raw.startDate).trim() : SAMPLE_INPUT.startDate;
  const endDate = parseIsoDateUtc(raw.endDate) !== null ? String(raw.endDate).trim() : SAMPLE_INPUT.endDate;
  const unpaidLeaveDays = clampInt(raw.unpaidLeaveDays, 0, MAX_UNPAID_DAYS, 0);
  return {
    basicSalaryAed: basicSalaryFils / 100,
    allowancesAed: allowancesFils / 100,
    deductionsAed: deductionsFils / 100,
    basicSalaryFils,
    allowancesFils,
    deductionsFils,
    startDate,
    endDate,
    unpaidLeaveDays
  };
}

function decomposeServiceDays(netDays) {
  if (netDays <= 0) return { years: 0, months: 0, days: 0 };
  const years = Math.floor(netDays / DAYS_PER_YEAR);
  const remAfterYears = netDays % DAYS_PER_YEAR;
  const months = Math.floor(remAfterYears / 30);
  const days = remAfterYears % 30;
  return { years, months, days };
}

function formatInputStringsFromNormalized(input) {
  return {
    basicSalaryAed: _eosKit.formatMinorToDecimalString(BigInt(input.basicSalaryFils), 2, '.'),
    allowancesAed: _eosKit.formatMinorToDecimalString(BigInt(input.allowancesFils), 2, '.'),
    startDate: input.startDate,
    endDate: input.endDate,
    unpaidLeaveDays: String(input.unpaidLeaveDays),
    deductionsAed: _eosKit.formatMinorToDecimalString(BigInt(input.deductionsFils), 2, '.')
  };
}

function mapEngineResult(evalRes, fallbackInput) {
  if (!evalRes.actionsAllowed || !evalRes.snapshot) {
    const isDateOrder = evalRes.reason === 'non-positive-span' || evalRes.reason === 'end-before-start';
    const isDateField = evalRes.errorField === 'startDate' || evalRes.errorField === 'endDate';
    const basicFils = fallbackInput ? fallbackInput.basicSalaryFils : 0;
    const allowancesFils = fallbackInput ? fallbackInput.allowancesFils : 0;
    const totalWageFils = basicFils + allowancesFils;
    const dailyBasicFils = basicFils > 0
      ? Number(_eosKit.divRoundBigInt(BigInt(basicFils), 30n, 'HALF_UP'))
      : 0;
    const capFils = totalWageFils * 24;
    return {
      input: fallbackInput || normalizeInput({}),
      actionsAllowed: false,
      errorField: evalRes.errorField || null,
      reason: evalRes.reason || 'invalid',
      dateOrderValid: !isDateOrder && !isDateField,
      eligible: false,
      status: isDateOrder || isDateField ? 'invalid_dates' : 'invalid_input',
      grossDays: 0,
      unpaidAppliedDays: 0,
      netDays: 0,
      serviceYears: 0,
      duration: { years: 0, months: 0, days: 0 },
      dailyBasicFils,
      totalWageFils,
      capFils,
      tier1Days: 0,
      tier2Days: 0,
      tier1Years: 0,
      tier2Years: 0,
      tier1GratuityDays: 0,
      tier2GratuityDays: 0,
      totalGratuityDays: 0,
      tier1Fils: 0,
      tier2Fils: 0,
      uncappedFils: 0,
      capped: false,
      cappedFils: 0,
      capTrimmedFils: 0,
      deductionsAppliedFils: 0,
      netPayableFils: 0,
      capProgressPct: 0
    };
  }

  const o = evalRes.snapshot.outputs;
  const netDays = Number(o.netDays);
  const tier1Days = Number(o.tier1Days);
  const tier2Days = Number(o.tier2Days);
  const tier1Years = tier1Days / DAYS_PER_YEAR;
  const tier2Years = tier2Days / DAYS_PER_YEAR;

  return {
    input: fallbackInput,
    actionsAllowed: true,
    errorField: null,
    reason: null,
    dateOrderValid: true,
    eligible: Boolean(o.eligible),
    status: String(o.statusCode),
    grossDays: Number(o.grossDays),
    unpaidAppliedDays: Number(o.unpaidAppliedDays),
    netDays,
    serviceYears: netDays / DAYS_PER_YEAR,
    duration: decomposeServiceDays(netDays),
    dailyBasicFils: Number(o.dailyBasicFils),
    totalWageFils: Number(o.totalWageFils),
    capFils: Number(o.capFils),
    tier1Days,
    tier2Days,
    tier1Years,
    tier2Years,
    tier1GratuityDays: Number(o.tier1GratuityDaysMilli) / 1000,
    tier2GratuityDays: Number(o.tier2GratuityDaysMilli) / 1000,
    totalGratuityDays: Number(o.totalGratuityDaysMilli) / 1000,
    tier1Fils: Number(o.tier1Fils),
    tier2Fils: Number(o.tier2Fils),
    uncappedFils: Number(o.uncappedFils),
    capped: Boolean(o.capped),
    cappedFils: Number(o.cappedFils),
    capTrimmedFils: Number(o.capTrimmedFils),
    deductionsAppliedFils: Number(o.deductionsAppliedFils),
    netPayableFils: Number(o.netPayableFils),
    capProgressPct: Number(o.capProgressPctTenths) / 10
  };
}

// Strict raw-string evaluation for interactive UI (retracting outputs on malformed/out-of-range inputs).
function calculateEosRaw(rawFields = {}) {
  const stringInputs = {
    basicSalaryAed: String(rawFields.basicSalaryAed ?? ''),
    allowancesAed: String(rawFields.allowancesAed ?? ''),
    startDate: String(rawFields.startDate ?? ''),
    endDate: String(rawFields.endDate ?? ''),
    unpaidLeaveDays: String(rawFields.unpaidLeaveDays ?? ''),
    deductionsAed: String(rawFields.deductionsAed ?? '')
  };
  const evalRes = _eosEngine.evaluate(stringInputs, {
    evaluationDate: _eosDescriptor.LAW_META.effectiveFrom
  });
  const basicP = _eosKit.parseStrictInputNumber(stringInputs.basicSalaryAed, {
    digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false, min: 0n, max: BigInt(MAX_SALARY_FILS)
  });
  const allowP = _eosKit.parseStrictInputNumber(stringInputs.allowancesAed || '0', {
    digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false, min: 0n, max: BigInt(MAX_SALARY_FILS)
  });
  const dedP = _eosKit.parseStrictInputNumber(stringInputs.deductionsAed || '0', {
    digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false, min: 0n, max: BigInt(MAX_SALARY_FILS)
  });
  const unpaidP = _eosKit.parseStrictInputNumber(stringInputs.unpaidLeaveDays || '0', {
    digits: 0, decimal: '.', group: ',', allowGrouping: false, signed: false, min: 0n, max: BigInt(MAX_UNPAID_DAYS)
  });
  const safeInput = {
    basicSalaryAed: basicP.status === 'ok' ? Number(basicP.value) / 100 : 0,
    allowancesAed: allowP.status === 'ok' ? Number(allowP.value) / 100 : 0,
    deductionsAed: dedP.status === 'ok' ? Number(dedP.value) / 100 : 0,
    basicSalaryFils: basicP.status === 'ok' ? Number(basicP.value) : 0,
    allowancesFils: allowP.status === 'ok' ? Number(allowP.value) : 0,
    deductionsFils: dedP.status === 'ok' ? Number(dedP.value) : 0,
    startDate: parseIsoDateUtc(stringInputs.startDate) !== null ? stringInputs.startDate.trim() : '',
    endDate: parseIsoDateUtc(stringInputs.endDate) !== null ? stringInputs.endDate.trim() : '',
    unpaidLeaveDays: unpaidP.status === 'ok' ? Number(unpaidP.value) : 0
  };
  return mapEngineResult(evalRes, safeInput);
}

// Legacy-compatible calculation API delegating deterministically to calculator-kit.
function calculateEos(rawInput = {}) {
  const input = normalizeInput(rawInput);
  const evalRes = _eosEngine.evaluate(formatInputStringsFromNormalized(input), {
    evaluationDate: _eosDescriptor.LAW_META.effectiveFrom
  });
  return mapEngineResult(evalRes, input);
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    SAMPLE_INPUT,
    DAYS_PER_YEAR,
    TIER1_DAYS_LIMIT,
    parseIsoDateUtc,
    formatUtcIsoDate,
    addDaysUtcIso,
    isLawReviewDue,
    toFils,
    normalizeInput,
    decomposeServiceDays,
    calculateEosRaw,
    calculateEos
  };
}
