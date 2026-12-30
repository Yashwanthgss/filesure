# FileSure Intelligence — A Company's Story

A responsive React dashboard for exploring the supplied company filing dataset. The company name and all filing details are read from `public/filings.json`.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

## Automated data checks

Run the built-in Node.js test suite (no extra test dependency is required):

```bash
npm test
```

The tests verify the supplied record and unique-ID counts, expected validation findings, the missing financial year, the FY 2023–24 source values, the latest profit margin, and filing-date parsing.

## Dashboard sections

- **Overview:** company snapshot, filing coverage and key audit observations.
- **Financial Analytics:** annual revenue and profit, INR-lakh normalization, financial trend chart, and an explicit missing-year row.
- **Company Story:** chronological company filings and a visible marker for the missing financial year.
- **Data Quality:** duplicate IDs, missing accounts year, loan chronology and suspected financial-value anomalies, with explanations, recommended checks, status tracking, status filters and locally persisted review progress.
- **Business Insights:** key financial indicators and a concise narrative of revenue, profitability and items requiring verification.
- **Filing Explorer:** searchable and filterable view of the original filing records.

## Three highlighted data issues

1. **FY 2023–24 revenue:** the source reports `8.91 lakhs` (profit `0.77 lakhs`). This is retained unchanged and flagged because the adjacent reported years are much higher. The dashboard does not assume the intended value was crores.
2. **Loan chronology:** filing `S1190` reports repayment on `2019-06-30`, before registration filing `S1102` dated `2020-01-20`. Both source records are preserved and flagged for verification.
3. **Missing FY 2020–21 accounts:** there is no Accounts filing for this year. It is displayed as a data gap, never as zero revenue or profit.

The dataset also contains the duplicate filing identifier `S1081`, which is surfaced in Data Quality.

## Data handling notes

- Financial values are normalized to INR lakhs for comparison; the source values and units remain unchanged in the JSON.
- Revised accounts are preferred when a filing note explicitly says `Revised`.
- Suspected values are not silently corrected. Growth comparisons involving the suspected year are withheld to avoid misleading percentages.
- Missing financial years are not imputed as zero.
- Finding severity is distinct from review status. Resolving or dismissing a finding updates active counts without deleting the original finding. Review statuses are stored in the browser on the current device.

## Validation snapshot for the supplied sample

The supplied JSON contains 19 source records and 18 unique filing IDs. The current validation rules identify three high-priority findings (the repeated `S1081` identifier, the loan repayment chronology conflict, and the FY 2023–24 revenue outlier) plus one warning (missing FY 2020–21 accounts). These are review findings, not proof of fraud or confirmed source corrections.


## Deployment

The project is a static Vite application. Build it with `npm run build` and publish the generated `dist` directory. A `vercel.json` rewrite and Netlify `public/_redirects` file are included so client-side routes fall back to `index.html` on those hosts.

Before publishing, run `npm test` and `npm run build`. The review-status workflow uses browser local storage, so review progress is saved per browser/device and is not shared between different users or devices.
