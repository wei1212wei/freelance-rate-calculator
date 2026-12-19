// Pure deterministic freelance hourly rate, quarterly tax & reverse client-offer calculator (2026)

export const TAX_PRESETS = {
  us1099: { label: 'US 1099 / Self-Employed (~28%)', taxPct: 28, currency: 'USD', symbol: '$' },
  ukSole: { label: 'UK Sole Trader (~26%)', taxPct: 26, currency: 'GBP', symbol: '£' },
  euVat: { label: 'EU / Germany Freelancer (~32%)', taxPct: 32, currency: 'EUR', symbol: '€' },
  caSelf: { label: 'Canada Self-Employed (~27%)', taxPct: 27, currency: 'CAD', symbol: 'CA$' },
  auAbn: { label: 'Australia ABN Contractor (~29%)', taxPct: 29, currency: 'AUD', symbol: 'A$' },
  custom: { label: 'Custom Tax Rate', taxPct: 25, currency: 'USD', symbol: '$' }
};

export function clampNonNeg(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function calculateForwardRates({
  targetNetAnnual = 80000,
  annualOverhead = 6000,
  taxPct = 28,
  weeksPerYear = 46,
  hoursPerWeek = 35,
  billablePct = 65,
  profitBufferPct = 10
} = {}) {
  const netGoal = clampNonNeg(targetNetAnnual);
  const overhead = clampNonNeg(annualOverhead);
  const safeTax = Math.min(Math.max(clampNonNeg(taxPct), 0), 75) / 100;
  const weeks = Math.max(clampNonNeg(weeksPerYear), 1);
  const hrsWk = Math.max(clampNonNeg(hoursPerWeek), 1);
  const billableRatio = Math.min(Math.max(clampNonNeg(billablePct), 10), 100) / 100;
  const bufferRatio = Math.min(Math.max(clampNonNeg(profitBufferPct), 0), 100) / 100;

  // Gross revenue required so that (Gross - Overhead) * (1 - Tax) >= NetGoal
  const preTaxProfitNeeded = netGoal / (1 - safeTax);
  const baseGrossRequired = preTaxProfitNeeded + overhead;
  const grossRequired = baseGrossRequired * (1 + bufferRatio);

  const totalWorkingHours = weeks * hrsWk;
  const billableHours = Math.max(totalWorkingHours * billableRatio, 1);

  const hourlyRate = round2(grossRequired / billableHours);
  const dayRate = round2(hourlyRate * 8);
  const weeklyRate = round2(hourlyRate * (hrsWk * billableRatio));
  const monthlyRetainer = round2(grossRequired / 12);

  const estimatedAnnualTax = Math.max(grossRequired - overhead, 0) * safeTax;
  const quarterlyTaxReserve = estimatedAnnualTax / 4;
  const effectiveNetAnnual = grossRequired - overhead - estimatedAnnualTax;

  // Compare naive rate (people dividing target net by 2,000 hrs) vs real rate
  const naiveHourly = netGoal / 2000;
  const underchargePct = hourlyRate > 0 ? Math.max(((hourlyRate - naiveHourly) / hourlyRate) * 100, 0) : 0;

  return {
    grossRequired: round2(grossRequired),
    billableHours: Math.round(billableHours),
    totalWorkingHours: Math.round(totalWorkingHours),
    hourlyRate: round2(hourlyRate),
    dayRate: round2(dayRate),
    weeklyRate: round2(weeklyRate),
    monthlyRetainer: round2(monthlyRetainer),
    estimatedAnnualTax: round2(estimatedAnnualTax),
    quarterlyTaxReserve: round2(quarterlyTaxReserve),
    effectiveNetAnnual: round2(effectiveNetAnnual),
    naiveHourly: round2(naiveHourly),
    underchargePct: Math.round(underchargePct)
  };
}

export function calculateReverseOffer({
  offeredFee = 3000,
  estimatedHours = 30,
  adminOverheadPct = 20,
  directExpenses = 150,
  taxPct = 28
} = {}) {
  const fee = clampNonNeg(offeredFee);
  const coreHours = Math.max(clampNonNeg(estimatedHours), 0.5);
  const adminRatio = Math.min(Math.max(clampNonNeg(adminOverheadPct), 0), 100) / 100;
  const expenses = clampNonNeg(directExpenses);
  const safeTax = Math.min(Math.max(clampNonNeg(taxPct), 0), 75) / 100;

  const totalRealHours = coreHours * (1 + adminRatio);
  const preTaxProfit = fee - expenses;
  const taxReserve = Math.max(preTaxProfit, 0) * safeTax;
  const netTakeHome = preTaxProfit - taxReserve;

  const nominalHourly = fee / coreHours;
  const realNetHourly = netTakeHome / totalRealHours;

  return {
    totalRealHours: round2(totalRealHours),
    preTaxProfit: round2(preTaxProfit),
    taxReserve: round2(taxReserve),
    netTakeHome: round2(netTakeHome),
    nominalHourly: round2(nominalHourly),
    realNetHourly: round2(realNetHourly),
    deposit50: round2(fee * 0.5),
    milestone25: round2(fee * 0.25)
  };
}

export function buildQuoteSummaryEmail({
  clientName = 'Client Team',
  projectName = 'Website Redesign & Implementation',
  hourlyRate = 100,
  projectHours = 30,
  symbol = '$',
  depositPct = 50
} = {}) {
  const safeDeposit = Math.min(Math.max(clampNonNeg(depositPct), 10), 100);
  const totalFee = round2(clampNonNeg(hourlyRate) * clampNonNeg(projectHours));
  const depositAmt = round2(totalFee * (safeDeposit / 100));
  const finalAmt = round2(totalFee - depositAmt);

  return [
    `Subject: Proposal & Investment Summary — ${projectName}`,
    '',
    `Hi ${clientName},`,
    '',
    `Thanks for the great discussion! Based on the scope we aligned on for ${projectName}, here is the fixed-fee investment summary:`,
    '',
    `- Estimated Scope: ${projectHours} billable hours (includes up to 2 structured revision rounds)`,
    `- Total Project Investment: ${symbol}${totalFee.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    `- Payment Schedule: ${safeDeposit}% upfront deposit (${symbol}${depositAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) to reserve your slot, and ${100 - safeDeposit}% (${symbol}${finalAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) upon final delivery (Net 15).`,
    '- Out-of-Scope Additions: Any extra features or rounds beyond the agreed deliverables will be quoted separately in writing before work begins.',
    '',
    'Once you reply "Approved", I will send over the short Statement of Work and deposit invoice so we can kick off right away.',
    '',
    'Best regards,',
    '[Your Name]'
  ].join('\n');
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
