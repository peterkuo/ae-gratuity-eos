'use strict';

// UAE End of Service Gratuity (EOS) calculation engine.
// UAE Federal Decree-Law No. 33 of 2021 (Article 51) & Cabinet Resolution No. 1 of 2022.
// All monetary amounts are computed in integer fils (1 AED = 100 fils) for zero rounding drift.

const LAW_META = Object.freeze({
  region: 'AE',
  taxYear: '2025-2026',
  effectiveFrom: '2022-02-02',
  reviewDue: '2027-06-30',
  authority: 'UAE Ministry of Human Resources and Emiratisation (MoHRE)',
  officialUrl: 'https://www.mohre.gov.ae/en/laws-and-regulations/laws.aspx'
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
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return utc;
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
  const dueUtc = parseIsoDateUtc(meta?.reviewDue);
  if (dueUtc === null) return false;
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return false;
  const todayUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return todayUtc > dueUtc;
}

function toFils(aedValue, fallback = 0) {
  const n = Number(aedValue);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_SALARY_FILS, Math.max(0, Math.round(n * 100)));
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
  const startDate = parseIsoDateUtc(raw.startDate) !== null ? raw.startDate.trim() : SAMPLE_INPUT.startDate;
  const endDate = parseIsoDateUtc(raw.endDate) !== null ? raw.endDate.trim() : SAMPLE_INPUT.endDate;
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

function calculateEos(rawInput = {}) {
  const input = normalizeInput(rawInput);
  const startUtc = parseIsoDateUtc(input.startDate);
  const endUtc = parseIsoDateUtc(input.endDate);
  const dateOrderValid = startUtc !== null && endUtc !== null && endUtc >= startUtc;

  // UAE MoHRE service period includes start and end calendar dates (+1 day).
  const grossDays = dateOrderValid ? Math.round((endUtc - startUtc) / MS_PER_DAY) + 1 : 0;
  const unpaidAppliedDays = Math.min(grossDays, input.unpaidLeaveDays);
  const netDays = Math.max(0, grossDays - unpaidAppliedDays);
  const serviceYears = netDays / DAYS_PER_YEAR;
  const duration = decomposeServiceDays(netDays);

  const basicFils = input.basicSalaryFils;
  const allowancesFils = input.allowancesFils;
  const totalWageFils = basicFils + allowancesFils;
  const dailyBasicFils = Math.round(basicFils / 30);
  const capFils = totalWageFils * 24;

  const eligible = dateOrderValid && netDays >= DAYS_PER_YEAR && basicFils > 0;

  let tier1Days = 0;
  let tier2Days = 0;
  let tier1Years = 0;
  let tier2Years = 0;
  let tier1GratuityDays = 0;
  let tier2GratuityDays = 0;
  let totalGratuityDays = 0;
  let tier1Fils = 0;
  let tier2Fils = 0;
  let uncappedFils = 0;
  let capped = false;
  let cappedFils = 0;
  let capTrimmedFils = 0;
  let deductionsAppliedFils = 0;
  let netPayableFils = 0;
  let status = 'eligible_tier1';

  if (!dateOrderValid) {
    status = 'invalid_dates';
  } else if (basicFils <= 0) {
    status = 'no_salary';
  } else if (netDays < DAYS_PER_YEAR) {
    status = 'ineligible_under_1yr';
  } else {
    tier1Days = Math.min(netDays, TIER1_DAYS_LIMIT);
    tier2Days = Math.max(0, netDays - TIER1_DAYS_LIMIT);
    tier1Years = tier1Days / DAYS_PER_YEAR;
    tier2Years = tier2Days / DAYS_PER_YEAR;
    tier1GratuityDays = tier1Years * 21;
    tier2GratuityDays = tier2Years * 30;
    totalGratuityDays = tier1GratuityDays + tier2GratuityDays;

    // Zero-drift integer fils conservation: tier1Fils + tier2Fils === uncappedFils.
    uncappedFils = Math.round((basicFils * totalGratuityDays) / 30);
    if (tier2Days === 0) {
      tier1Fils = uncappedFils;
      tier2Fils = 0;
    } else {
      tier1Fils = Math.round((basicFils * tier1GratuityDays) / 30);
      tier2Fils = uncappedFils - tier1Fils;
    }

    capped = uncappedFils > capFils;
    cappedFils = Math.min(uncappedFils, capFils);
    capTrimmedFils = uncappedFils - cappedFils;
    deductionsAppliedFils = Math.min(cappedFils, input.deductionsFils);
    netPayableFils = cappedFils - deductionsAppliedFils;

    if (capped) status = 'capped_2yr';
    else if (tier2Days > 0) status = 'eligible_tier2';
    else status = 'eligible_tier1';
  }

  const capProgressPct = capFils > 0 ? Math.min(100, Math.round((uncappedFils / capFils) * 1000) / 10) : 0;

  return {
    input,
    dateOrderValid,
    eligible,
    status,
    grossDays,
    unpaidAppliedDays,
    netDays,
    serviceYears,
    duration,
    dailyBasicFils,
    totalWageFils,
    capFils,
    tier1Days,
    tier2Days,
    tier1Years,
    tier2Years,
    tier1GratuityDays,
    tier2GratuityDays,
    totalGratuityDays,
    tier1Fils,
    tier2Fils,
    uncappedFils,
    capped,
    cappedFils,
    capTrimmedFils,
    deductionsAppliedFils,
    netPayableFils,
    capProgressPct
  };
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
    calculateEos
  };
}
