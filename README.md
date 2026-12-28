# UAE End of Service Gratuity

An offline calculator for UAE private-sector End of Service (EOS) Gratuity under **Federal Decree-Law No. 33 of 2021 (Article 51)** and **Cabinet Resolution No. 1 of 2022**.

## Features

- **Two-tier statutory calculation**: 21 days of basic salary per year for years 1–5, and 30 days per year beyond 5 years, pro-rated daily on a 365-day year (`Daily Basic = Monthly Basic ÷ 30`).
- **2-year total wage cap (Art. 51(6))**: Automatically checks and caps total gratuity at 24 months of total monthly wage (Basic + optional Fixed Allowances), with a visual cap meter.
- **Optional legal adjustments**: Collapsible section for unpaid leave days (Art. 51(4)), fixed allowances for the 2-year cap, and lawful employer deductions (Art. 51(7)).
- **Integer fils & UTC precision**: All monetary figures compute in integer fils (`1 AED = 100 fils`) with zero rounding drift, and all calendar date spans use `Date.UTC()`.
- **Full English & Arabic RTL (`ar` + `en`)**: Supports right-to-left layout with bidi-isolated numbers, A4 printable statement (`@media print`), and 100% local privacy (zero server uploads).

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/ae-gratuity-eos/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML** to save a standalone single-file HTML copy.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

Written under the pen name TaiOne, which sounds like Taiwan.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
