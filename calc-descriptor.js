'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "ae-gratuity-eos",
  "revision": "2.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "AE",
    "jurisdiction": "AE-MOHRE-MAINLAND",
    "taxYear": "2025-2026",
    "effectiveFrom": "2022-02-02",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "UAE Ministry of Human Resources and Emiratisation (MoHRE)",
    "officialUrl": "https://www.mohre.gov.ae/en/laws-and-regulations/laws.aspx",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Dubai",
    "sources": [
      "UAE Federal Decree-Law No. 33 of 2021 (Article 51) & Cabinet Resolution No. 1 of 2022 (MOHRE): https://www.mohre.gov.ae/en/laws-and-regulations/laws.aspx",
      "Official Portal of the UAE Government (U.AE) — End of Service Benefits for Workers in the Private Sector: https://u.ae/en/information-and-services/jobs/employment-in-the-private-sector/end-of-service-benefits-for-workers-in-the-private-sector"
    ],
    "exclusions": [
      "DIFC and ADGM free-zone employment regimes, DEWS, and optional private-sector savings schemes",
      "Public sector, domestic workers, and non-full-time special contract structures"
    ],
    "assumptions": [
      "Continuous service measured in UTC calendar days inclusive of start and end dates minus unpaid leave days (Art. 51(4))",
      "Daily basic wage = Monthly Basic Salary / 30; accrual tiers = 21 days/yr (first 5 yrs = 1,825 days) and 30 days/yr (> 5 yrs) pro-rated over 365 days/yr; rounded HALF_UP to integer fils",
      "Statutory 2-year cap = 24 * (Monthly Basic + Monthly Fixed Allowances) per Art. 51(6); lawful deductions per Art. 51(7) applied after the cap"
    ]
  },
  "ruleSets": [
    {
      "id": "ae-dl33-2021-art51-2022-2026",
      "from": "2022-02-02",
      "toExclusive": "2027-01-01",
      "paramsRef": "ae2026"
    }
  ],
  "format": {
    "currency": "AED",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "basicSalaryAed",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "15000.00",
      "allowGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "allowancesAed",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "0.00",
      "emptyValue": "0",
      "allowGrouping": true,
      "privacy": "private",
      "required": false
    },
    {
      "id": "startDate",
      "type": "date",
      "default": "2020-03-01",
      "privacy": "private",
      "required": true
    },
    {
      "id": "endDate",
      "type": "date",
      "default": "2026-12-28",
      "privacy": "private",
      "required": true
    },
    {
      "id": "unpaidLeaveDays",
      "type": "integer",
      "min": "0",
      "max": "36500",
      "default": "0",
      "emptyValue": "0",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "deductionsAed",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "0.00",
      "emptyValue": "0",
      "allowGrouping": true,
      "privacy": "private",
      "required": false
    }
  ],
  "params": {
    "ae2026": {
      "daysPerYear": "365",
      "tier1DaysLimit": "1825",
      "tier1RateDays": "21",
      "tier2RateDays": "30",
      "dailyDivisor": "30",
      "gratuityDenom": "10950",
      "capMonths": "24"
    }
  },
  "nodes": [
    {
      "id": "span",
      "op": "date.days",
      "includeStart": true,
      "includeEnd": true,
      "args": [
        "$in.startDate",
        "$in.endDate"
      ],
      "errorField": "endDate"
    },
    {
      "id": "grossDays",
      "op": "math.add",
      "args": [
        "$n.span.calendarDays",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "unpaidAppliedDays",
      "op": "math.min",
      "args": [
        "$n.grossDays",
        "$in.unpaidLeaveDays"
      ],
      "errorField": "unpaidLeaveDays"
    },
    {
      "id": "netDays",
      "op": "math.sub",
      "args": [
        "$n.grossDays",
        "$n.unpaidAppliedDays"
      ]
    },
    {
      "id": "dailyBasicFils",
      "op": "math.divRound",
      "args": [
        "$in.basicSalaryAed",
        "$p.dailyDivisor"
      ],
      "rounding": "HALF_UP",
      "errorField": "basicSalaryAed"
    },
    {
      "id": "totalWageFils",
      "op": "math.add",
      "args": [
        "$in.basicSalaryAed",
        "$in.allowancesAed"
      ],
      "errorField": "allowancesAed"
    },
    {
      "id": "capFils",
      "op": "math.mul",
      "args": [
        "$n.totalWageFils",
        "$p.capMonths"
      ]
    },
    {
      "id": "hasSalary",
      "op": "logic.gt",
      "args": [
        "$in.basicSalaryAed",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "meetsOneYear",
      "op": "logic.gte",
      "args": [
        "$n.netDays",
        "$p.daysPerYear"
      ]
    },
    {
      "id": "eligible",
      "op": "logic.and",
      "args": [
        "$n.hasSalary",
        "$n.meetsOneYear"
      ]
    },
    {
      "id": "rawTier1Days",
      "op": "math.min",
      "args": [
        "$n.netDays",
        "$p.tier1DaysLimit"
      ]
    },
    {
      "id": "rawTier2Days",
      "op": "math.sub",
      "args": [
        "$n.netDays",
        "$n.rawTier1Days"
      ]
    },
    {
      "id": "tier1Days",
      "op": "logic.if",
      "args": [
        "$n.eligible",
        "$n.rawTier1Days",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "tier2Days",
      "op": "logic.if",
      "args": [
        "$n.eligible",
        "$n.rawTier2Days",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "tier1GratuityNum",
      "op": "math.mul",
      "args": [
        "$n.tier1Days",
        "$p.tier1RateDays"
      ]
    },
    {
      "id": "tier2GratuityNum",
      "op": "math.mul",
      "args": [
        "$n.tier2Days",
        "$p.tier2RateDays"
      ]
    },
    {
      "id": "totalGratuityNum",
      "op": "math.add",
      "args": [
        "$n.tier1GratuityNum",
        "$n.tier2GratuityNum"
      ]
    },
    {
      "id": "tier1GratuityDaysMilli",
      "op": "math.mulDivRound",
      "args": [
        "$n.tier1GratuityNum",
        {
          "int": "1000"
        },
        "$p.daysPerYear"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "tier2GratuityDaysMilli",
      "op": "math.mulDivRound",
      "args": [
        "$n.tier2GratuityNum",
        {
          "int": "1000"
        },
        "$p.daysPerYear"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "totalGratuityDaysMilli",
      "op": "math.mulDivRound",
      "args": [
        "$n.totalGratuityNum",
        {
          "int": "1000"
        },
        "$p.daysPerYear"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "rawUncappedFils",
      "op": "math.mulDivRound",
      "args": [
        "$in.basicSalaryAed",
        "$n.totalGratuityNum",
        "$p.gratuityDenom"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "uncappedFils",
      "op": "logic.if",
      "args": [
        "$n.eligible",
        "$n.rawUncappedFils",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "hasTier2",
      "op": "logic.gt",
      "args": [
        "$n.tier2Days",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "tier1SplitFils",
      "op": "math.mulDivRound",
      "args": [
        "$in.basicSalaryAed",
        "$n.tier1GratuityNum",
        "$p.gratuityDenom"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "tier1Fils",
      "op": "logic.if",
      "args": [
        "$n.hasTier2",
        "$n.tier1SplitFils",
        "$n.uncappedFils"
      ]
    },
    {
      "id": "tier2Fils",
      "op": "math.sub",
      "args": [
        "$n.uncappedFils",
        "$n.tier1Fils"
      ]
    },
    {
      "id": "capped",
      "op": "logic.gt",
      "args": [
        "$n.uncappedFils",
        "$n.capFils"
      ]
    },
    {
      "id": "cappedFils",
      "op": "math.min",
      "args": [
        "$n.uncappedFils",
        "$n.capFils"
      ]
    },
    {
      "id": "capTrimmedFils",
      "op": "math.sub",
      "args": [
        "$n.uncappedFils",
        "$n.cappedFils"
      ]
    },
    {
      "id": "deductionsAppliedFils",
      "op": "math.min",
      "args": [
        "$n.cappedFils",
        "$in.deductionsAed"
      ],
      "errorField": "deductionsAed"
    },
    {
      "id": "netPayableFils",
      "op": "math.sub",
      "args": [
        "$n.cappedFils",
        "$n.deductionsAppliedFils"
      ]
    },
    {
      "id": "hasCapBase",
      "op": "logic.gt",
      "args": [
        "$n.capFils",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "capDivisorGuard",
      "op": "logic.if",
      "args": [
        "$n.hasCapBase",
        "$n.capFils",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "capPctRawTenths",
      "op": "math.mulDivRound",
      "args": [
        "$n.uncappedFils",
        {
          "int": "1000"
        },
        "$n.capDivisorGuard"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "capPctClampedTenths",
      "op": "math.min",
      "args": [
        "$n.capPctRawTenths",
        {
          "int": "1000"
        }
      ]
    },
    {
      "id": "capProgressPctTenths",
      "op": "logic.if",
      "args": [
        "$n.hasCapBase",
        "$n.capPctClampedTenths",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "statusTier",
      "op": "logic.if",
      "args": [
        "$n.hasTier2",
        {
          "literal": "eligible_tier2"
        },
        {
          "literal": "eligible_tier1"
        }
      ]
    },
    {
      "id": "statusEligible",
      "op": "logic.if",
      "args": [
        "$n.capped",
        {
          "literal": "capped_2yr"
        },
        "$n.statusTier"
      ]
    },
    {
      "id": "statusAfterSalary",
      "op": "logic.if",
      "args": [
        "$n.meetsOneYear",
        "$n.statusEligible",
        {
          "literal": "ineligible_under_1yr"
        }
      ]
    },
    {
      "id": "statusCode",
      "op": "logic.if",
      "args": [
        "$n.hasSalary",
        "$n.statusAfterSalary",
        {
          "literal": "no_salary"
        }
      ]
    }
  ],
  "outputs": [
    {
      "id": "grossDays",
      "ref": "$n.grossDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "unpaidAppliedDays",
      "ref": "$n.unpaidAppliedDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "netDays",
      "ref": "$n.netDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "eligible",
      "ref": "$n.eligible",
      "type": "boolean"
    },
    {
      "id": "statusCode",
      "ref": "$n.statusCode",
      "type": "text"
    },
    {
      "id": "dailyBasicFils",
      "ref": "$n.dailyBasicFils",
      "type": "money"
    },
    {
      "id": "totalWageFils",
      "ref": "$n.totalWageFils",
      "type": "money"
    },
    {
      "id": "capFils",
      "ref": "$n.capFils",
      "type": "money"
    },
    {
      "id": "tier1Days",
      "ref": "$n.tier1Days",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "tier2Days",
      "ref": "$n.tier2Days",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "tier1GratuityDaysMilli",
      "ref": "$n.tier1GratuityDaysMilli",
      "type": "decimal",
      "scale": 3,
      "unit": "days"
    },
    {
      "id": "tier2GratuityDaysMilli",
      "ref": "$n.tier2GratuityDaysMilli",
      "type": "decimal",
      "scale": 3,
      "unit": "days"
    },
    {
      "id": "totalGratuityDaysMilli",
      "ref": "$n.totalGratuityDaysMilli",
      "type": "decimal",
      "scale": 3,
      "unit": "days"
    },
    {
      "id": "tier1Fils",
      "ref": "$n.tier1Fils",
      "type": "money"
    },
    {
      "id": "tier2Fils",
      "ref": "$n.tier2Fils",
      "type": "money"
    },
    {
      "id": "uncappedFils",
      "ref": "$n.uncappedFils",
      "type": "money"
    },
    {
      "id": "capped",
      "ref": "$n.capped",
      "type": "boolean"
    },
    {
      "id": "cappedFils",
      "ref": "$n.cappedFils",
      "type": "money"
    },
    {
      "id": "capTrimmedFils",
      "ref": "$n.capTrimmedFils",
      "type": "money"
    },
    {
      "id": "deductionsAppliedFils",
      "ref": "$n.deductionsAppliedFils",
      "type": "money"
    },
    {
      "id": "netPayableFils",
      "ref": "$n.netPayableFils",
      "type": "money"
    },
    {
      "id": "capProgressPctTenths",
      "ref": "$n.capProgressPctTenths",
      "type": "decimal",
      "scale": 1,
      "unit": "%"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "advanced"
      },
      {
        "type": "kpi",
        "refs": [
          "netPayableFils",
          "tier1Fils",
          "tier2Fils",
          "capFils"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "calc",
      "breakdown"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "AE-EOS-SPEC-01-UNDER-1Y",
      "AE-EOS-SPEC-02-EXACT-3Y",
      "AE-EOS-SPEC-03-EXACT-7Y",
      "AE-EOS-SPEC-04A-5Y-182D",
      "AE-EOS-SPEC-04B-5Y-183D",
      "AE-EOS-SPEC-05-CAP-30Y",
      "AE-EOS-HIST-364D-UNDER",
      "AE-EOS-HIST-365D-EXACT",
      "AE-EOS-HIST-UNPAID-DROP",
      "AE-EOS-HIST-CAP-AND-DEDUCT",
      "AE-EOS-ROUND-HALF-UP-EXACT"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
