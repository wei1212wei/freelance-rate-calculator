import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAX_PRESETS,
  calculateForwardRates,
  calculateReverseOffer,
  buildQuoteSummaryEmail
} from './calc.js';

test('forward rate calculator accurately computes gross, billable hours, hourly/day rate and quarterly tax', () => {
  const res = calculateForwardRates({
    targetNetAnnual: 80000,
    annualOverhead: 6000,
    taxPct: 28,
    weeksPerYear: 46,
    hoursPerWeek: 35,
    billablePct: 65,
    profitBufferPct: 10
  });

  // preTaxProfitNeeded = 80000 / 0.72 = 111111.111...
  // baseGross = 117111.111..., with 10% buffer = 128822.22
  assert.equal(res.grossRequired, 128822.22);
  assert.equal(res.totalWorkingHours, 1610);
  assert.equal(res.billableHours, 1047); // 1610 * 0.65 = 1046.5 -> rounded 1047
  assert.ok(res.hourlyRate > 122 && res.hourlyRate < 124, `unexpected hourlyRate: ${res.hourlyRate}`);
  assert.equal(res.dayRate, Math.round((res.hourlyRate * 8 + Number.EPSILON) * 100) / 100);
  // quarterly tax = (128822.22 - 6000) * 0.28 / 4 = 8597.56
  assert.equal(res.quarterlyTaxReserve, 8597.56);
  // naive = 80000/2000 = 40 -> undercharge ~67%
  assert.equal(res.naiveHourly, 40);
  assert.ok(res.underchargePct >= 65 && res.underchargePct <= 70);
});

test('reverse offer audit reveals true net hourly after admin overhead, expenses and tax', () => {
  const res = calculateReverseOffer({
    offeredFee: 3000,
    estimatedHours: 30,
    adminOverheadPct: 20,
    directExpenses: 200,
    taxPct: 25
  });

  // totalRealHours = 36, preTax = 2800, tax = 700, net = 2100, realNetHourly = 2100/36 = 58.33
  assert.equal(res.totalRealHours, 36);
  assert.equal(res.preTaxProfit, 2800);
  assert.equal(res.taxReserve, 700);
  assert.equal(res.netTakeHome, 2100);
  assert.equal(res.nominalHourly, 100);
  assert.equal(res.realNetHourly, 58.33);
  assert.equal(res.deposit50, 1500);
});

test('quote email generator produces clean deposit breakdown and preserves currency symbol', () => {
  const email = buildQuoteSummaryEmail({
    clientName: 'Acme Corp',
    projectName: 'Landing Page Sprint',
    hourlyRate: 120,
    projectHours: 25,
    symbol: '£',
    depositPct: 50
  });
  assert.ok(email.includes('Acme Corp'));
  assert.ok(email.includes('£3,000.00'));
  assert.ok(email.includes('£1,500.00'));
  assert.ok(email.includes('50% upfront deposit'));
});

test('tax presets cover US, UK, EU, CA, AU and clamp invalid negative values safely', () => {
  assert.ok(Object.keys(TAX_PRESETS).length >= 5);
  const edge = calculateForwardRates({ targetNetAnnual: -500, annualOverhead: 0, taxPct: 99, weeksPerYear: 0, billablePct: 0 });
  assert.equal(edge.grossRequired, 0);
  assert.equal(edge.hourlyRate, 0);
});
