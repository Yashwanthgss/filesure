import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizeAccounts, parseFilingDate } from '../src/utils/normalize.js';
import { calculateFinancials, findSuspiciousFinancialYears } from '../src/utils/calculations.js';
import { validateFilings } from '../src/utils/validator.js';

const root = new URL('../public/filings.json', import.meta.url);
const dataset = JSON.parse(fs.readFileSync(fileURLToPath(root), 'utf8'));
const accounts = normalizeAccounts(dataset.filings);
const financials = calculateFinancials(accounts);

test('source dataset contains 19 records and 18 unique filing IDs', () => {
  assert.equal(dataset.filings.length, 19);
  assert.equal(new Set(dataset.filings.map(row => row.id)).size, 18);
});

test('validation identifies three high-priority findings and two warnings, including annual-return coverage', () => {
  const issues = validateFilings(dataset.filings);
  assert.equal(issues.filter(issue => issue.severity === 'error').length, 3);
  assert.equal(issues.filter(issue => issue.severity === 'warning').length, 2);
  assert.ok(issues.some(issue => issue.id === 'duplicate-S1081'));
  assert.ok(issues.some(issue => issue.id === 'missing-financial-year-2020-21'));
  assert.ok(issues.some(issue => issue.id === 'loan-chronology-S1190'));
  assert.ok(issues.some(issue => issue.id === 'suspected-financial-value-2023-24'));
  const annualReturns = issues.find(issue => issue.id === 'incomplete-annual-return-coverage');
  assert.ok(annualReturns);
  assert.match(annualReturns.description, /3 of 9 financial years/);
  assert.match(annualReturns.description, /2018-19, 2019-20, 2020-21, 2021-22, 2023-24, 2024-25/);
});

test('missing FY 2020-21 is not fabricated as a financial account', () => {
  assert.equal(accounts.some(row => row.financial_year === '2020-21'), false);
});

test('FY 2023-24 source figures are retained and flagged for verification', () => {
  const row = accounts.find(item => item.financial_year === '2023-24');
  assert.equal(row.normalized_revenue, 8.91);
  assert.equal(row.normalized_profit, 0.77);
  assert.deepEqual(findSuspiciousFinancialYears(accounts).map(item => item.account.financial_year), ['2023-24']);
});

test('latest FY 2024-25 profit margin rounds to 9.10 percent', () => {
  const latest = financials.find(row => row.financial_year === '2024-25');
  assert.equal(latest.profit_margin.toFixed(2), '9.10');
});

test('date parser accepts both supported formats and rejects impossible dates', () => {
  assert.ok(parseFilingDate('2019-10-29'));
  assert.ok(parseFilingDate('29/10/2019'));
  assert.equal(parseFilingDate('31/02/2019'), null);
});

test('Filing Explorer normalization converts mixed source units to comparable INR lakhs', async () => {
  const { normalizeUnitToLakhs, formatLakhsValue, formatOriginalFinancialValue } = await import('../src/utils/normalize.js');
  assert.ok(Math.abs(normalizeUnitToLakhs(1840000, 'rupees') - 18.4) < 1e-9);
  assert.equal(normalizeUnitToLakhs(6.38, 'crores'), 638);
  assert.equal(normalizeUnitToLakhs(8.91, 'lakhs'), 8.91);
  assert.equal(formatLakhsValue(638), '₹638.00 lakh');
  assert.equal(formatOriginalFinancialValue(6.38, 'crores'), '₹6.38 crore');
});
