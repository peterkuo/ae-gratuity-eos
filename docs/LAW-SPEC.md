# LAW-SPEC: UAE End-of-Service Gratuity (Federal Decree-Law No. 33 of 2021 — 21d / 30d & 2-Year Cap) (`ae-gratuity-eos`)

## 1. Metadata & Effective Window
- **App Slug**: `ae-gratuity-eos`
- **Jurisdiction**: United Arab Emirates (AE — MOHRE Private Sector Mainland)
- **Statute / Scheme**: Federal Decree-Law No. 33 of 2021 (Art. 51) — 0 Gratuity < 1 Year; 21 Days Basic Wage/Yr for Years 1–5; 30 Days Basic Wage/Yr Above 5 Years (Pro-Rata); Daily Wage = Basic / 30; Hard Cap = 2 Years (24 Months) Basic Salary
- **Active Law Window**: `2022-02-02` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: AED; rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Ministry of Human Resources & Emiratisation (MOHRE) | UAE Labour Law — Federal Decree-Law No. 33 of 2021 (Art. 51 End-of-Service Gratuity: 21d/30d Basic Salary, >= 1 Year Eligibility, 2-Year Cap) | https://www.mohre.gov.ae/en/laws-and-regulations/laws.aspx |
| S2 | Official Portal of the UAE Government (U.AE) | End of Service Benefits for Workers in the Private Sector | https://u.ae/en/information-and-services/jobs/employment-in-the-private-sector/end-of-service-benefits-for-workers-in-the-private-sector |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `monthlyBasicSalaryAed` | number | `> 0` | `10000` | Last drawn **basic** monthly salary ONLY (allowances strictly excluded). |
| `continuousServiceYears` | number | `>= 0` | `7` | Continuous service years excluding unpaid leave (`< 1` -> `AED 0`). |

### 3.2 Core Statutory Constants (Art. 51 Federal Decree-Law No. 33/2021, S1, S2)
1. **Minimum Service**: **`1.0 year`** (`< 1` -> `AED 0`).
2. **Daily Basic Wage**: `monthlyBasicSalaryAed / 30`.
3. **Accrual Tiers**: Years `0–5`: **`21 days/year`** (`0.70` months/yr); Years `> 5`: **`30 days/year`** (`1.00` month/yr), pro-rated for partial years. Same formula for resignation and employer termination.
4. **Statutory Cap**: **`24 × monthlyBasicSalaryAed`** (2 years of basic salary).

### 3.3 Exact Calculation Algorithm
```text
if continuousServiceYears < 1:
  gratuityAed = 0
else:
  dailyBasic = monthlyBasicSalaryAed / 30
  first5 = min(continuousServiceYears, 5) * 21 * dailyBasic
  after5 = max(0, continuousServiceYears - 5) * 30 * dailyBasic
  capAed = monthlyBasicSalaryAed * 24
  gratuityAed = round2(min(first5 + after5, capAed))
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (Under 1 year: 0.9 years at AED 10,000 basic -> AED 0.00)**: `monthlyBasicSalaryAed=10000, continuousServiceYears=0.9, gratuityAed=0` (S1).
2. **Case 2 (Exactly 3 years at AED 10,000 basic -> 3 × 21/30 × 10,000 = AED 21,000.00)**: `monthlyBasicSalaryAed=10000, continuousServiceYears=3, gratuityAed=21000` (S1).
3. **Case 3 (7 years at AED 10,000 basic -> 5×7,000 + 2×10,000 = AED 55,000.00)**: `monthlyBasicSalaryAed=10000, continuousServiceYears=7, gratuityAed=55000` (S1, S2).
4. **Case 4 (Pro-rata 5.5 years at AED 12,000 basic -> 5×8,400 + 0.5×12,000 = 42,000 + 6,000 = AED 48,000.00)**: `monthlyBasicSalaryAed=12000, continuousServiceYears=5.5, gratuityAed=48000` (S1).
5. **Case 5 (2-year cap hit: 30 years at AED 10,000 basic -> raw AED 285,000 capped at 24 × 10,000 = AED 240,000.00)**: `monthlyBasicSalaryAed=10000, continuousServiceYears=30, gratuityAed=240000` (S1, S2).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified UAE Federal Decree-Law No. 33/2021 Art. 51 gratuity (21d/30d basic salary, >=1y floor, 2-year cap) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T4-B1 AE | `verified-enacted-in-force` | MATCH (LOW): calc.js matches Decree-Law No. 33/2021 Art. 51 (21d/30d, >=365d, 24-month cap) and all 5 spot checks (calendar-day granularity on Case 4). | S1, S2 |
