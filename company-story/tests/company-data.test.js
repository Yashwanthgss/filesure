import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { normalizeAccounts } from "../src/utils/normalize.js";
import { calculateFinancials } from "../src/utils/calculations.js";
import { validateFilings, detectFinancialAnomalies } from "../src/utils/validator.js";

const dataset = JSON.parse(fs.readFileSync(new URL("../public/filings.json", import.meta.url), "utf8"));

test("loads the expected company and all original filing records", () => {
  assert.equal(dataset.company, "Tarangini Packaging Private Limited");
  assert.equal(dataset.filings.length, 19);
});

test("normalizes accounts into eight financial years", () => {
  const accounts = normalizeAccounts(dataset.filings);
  assert.equal(accounts.length, 8);
  assert.equal(accounts.at(-1).financial_year, "2024-25");
});

test("selects the revised FY 2021-22 accounts", () => {
  const selected = normalizeAccounts(dataset.filings).find((row) => row.financial_year === "2021-22");
  assert.equal(selected.id, "S1171");
  assert.equal(selected.normalized_revenue, 412.9);
  assert.equal(selected.normalized_profit, 29.8);
});

test("converts crores to lakhs correctly", () => {
  const selected = normalizeAccounts(dataset.filings).find((row) => row.financial_year === "2022-23");
  assert.equal(selected.normalized_revenue, 638);
  assert.equal(selected.normalized_profit, 54);
});

test("identifies the duplicate S1081 filing identifier", () => {
  const issues = validateFilings(dataset.filings);
  assert.ok(issues.some((item) => item.id === "duplicate-S1081"));
});

test("identifies the missing FY 2020-21 accounts year", () => {
  const issues = validateFilings(dataset.filings);
  const missing = issues.find((item) => item.id === "missing-financial-years");
  assert.ok(missing);
  assert.match(missing.description, /2020-21/);
});

test("identifies the loan repayment chronology issue", () => {
  const issues = validateFilings(dataset.filings);
  assert.ok(issues.some((item) => item.id === "loan-chronology-S1190"));
});

test("detects the unusually large revenue movements", () => {
  const issues = detectFinancialAnomalies(dataset.filings);
  assert.ok(issues.some((item) => item.id === "revenue-change-2023-24"));
  assert.ok(issues.some((item) => item.id === "revenue-change-2024-25"));
});
