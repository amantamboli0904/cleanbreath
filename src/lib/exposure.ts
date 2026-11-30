import type {
  CostOfCleanAirRow,
  DailyExposureSummary,
  ExposureBreakdownItem,
  ExposureLogEntry,
  ExposurePlace,
  HouseholdProfile,
  HourlyForecastPoint,
  MaskType,
  PlanVsDoNothingSummary,
  SimulatorInputs,
} from '../types/cleanbreath.ts';

export const PLACE_FACTORS: Record<
  ExposurePlace,
  { openFactor: number; closedFactor: number; label: string }
> = {
  home: { openFactor: 0.75, closedFactor: 0.5, label: 'Home' },
  school: { openFactor: 0.8, closedFactor: 0.5, label: 'School' },
  workplace: { openFactor: 0.7, closedFactor: 0.45, label: 'Workplace / Office' },
  commute: { openFactor: 1.15, closedFactor: 0.85, label: 'Commute / Road' },
  market: { openFactor: 0.95, closedFactor: 0.95, label: 'Market / Errands' },
  outdoors: { openFactor: 1.0, closedFactor: 1.0, label: 'Outdoors' },
};

export const MASK_MULTIPLIER: Record<MaskType, { factor: number; label: string }> = {
  none: { factor: 1.0, label: 'No mask' },
  surgical: { factor: 0.65, label: 'Surgical mask (~35% cut)' },
  n95: { factor: 0.2, label: 'Fitted N95 (~80% cut)' },
};

export const EXPOSURE_ASSUMPTIONS = [
  'Indoor PM2.5 infiltration with windows closed ≈ 0.50 × outdoor PM2.5 (EPA indoor-outdoor ratio).',
  'Indoor room with HEPA or DIY MERV-13 box-fan purifier running ≈ 0.25 × outdoor PM2.5.',
  'Outdoors = 1.0 × outdoor PM2.5; roadside commute = 1.15 × due to tailpipe proximity.',
  'Well-fitted N95/FFP2 respirator multiplies inhaled PM2.5 by 0.20 (80% real-world cut); surgical mask by 0.65.',
];

export function computeEntryEffectiveFactor(entry: ExposureLogEntry): {
  factor: number;
  factorLabel: string;
} {
  const placeDef = PLACE_FACTORS[entry.place];
  let baseFactor = entry.windowsClosed ? placeDef.closedFactor : placeDef.openFactor;
  const labels: string[] = [];

  if (
    entry.purifierOn &&
    (entry.place === 'home' || entry.place === 'workplace' || entry.place === 'school')
  ) {
    baseFactor = 0.25;
    labels.push('purifier 0.25×');
  } else {
    labels.push(`${placeDef.label.toLowerCase()} ${baseFactor.toFixed(2)}×`);
  }

  const maskDef = MASK_MULTIPLIER[entry.mask];
  if (entry.mask !== 'none') {
    labels.push(`${entry.mask.toUpperCase()} ${maskDef.factor.toFixed(2)}×`);
  }

  return {
    factor: Math.round(baseFactor * maskDef.factor * 1000) / 1000,
    factorLabel: labels.join(' · '),
  };
}

export function getAmbientPm25ForHour(
  hourly: HourlyForecastPoint[],
  hourOfDay: number,
  fallbackPm25 = 110
): number {
  if (hourly.length === 0) return fallbackPm25;
  const match = hourly.find((h) => {
    const hr = Number.parseInt(h.hourLabel.split(':')[0] || '-1', 10);
    return hr === ((hourOfDay % 24) + 24) % 24;
  });
  return match?.pm25 ?? hourly[0]?.pm25 ?? fallbackPm25;
}

export function calculateDailyExposure(
  logs: ExposureLogEntry[],
  hourly: HourlyForecastPoint[],
  fallbackPm25 = 110
): DailyExposureSummary {
  if (logs.length === 0) {
    return {
      totalMinutes: 0,
      totalDoseUgHrM3: 0,
      timeWeightedAvgPm25: 0,
      unprotectedAvgPm25: 0,
      exposureAvoidedPct: 0,
      biggestContributor: null,
      biggestContributorSummary: 'Log your places today to see your personal exposure breakdown.',
      whatWouldHaveChanged: 'Adding an N95 mask on commute or running a purifier during sleep cuts daily dose steeply.',
      confidence: 'Low',
      breakdown: [],
    };
  }

  let totalMinutes = 0;
  let totalDose = 0;
  let unprotectedDose = 0;

  const rawItems: Array<Omit<ExposureBreakdownItem, 'sharePct'>> = logs.map((entry) => {
    const ambientPm25 = getAmbientPm25ForHour(hourly, entry.startHour, fallbackPm25);
    const { factor, factorLabel } = computeEntryEffectiveFactor(entry);
    const effectivePm25 = Math.round(ambientPm25 * factor * 10) / 10;
    const hours = entry.durationMinutes / 60;
    const doseUgHrM3 = Math.round(effectivePm25 * hours * 10) / 10;
    const rawPlaceFactor = PLACE_FACTORS[entry.place].openFactor;
    unprotectedDose += ambientPm25 * rawPlaceFactor * hours;

    totalMinutes += entry.durationMinutes;
    totalDose += doseUgHrM3;

    return {
      id: entry.id,
      label: `${PLACE_FACTORS[entry.place].label} (${entry.durationMinutes} min)`,
      place: entry.place,
      durationMinutes: entry.durationMinutes,
      ambientPm25,
      effectivePm25,
      doseUgHrM3,
      factorLabel,
    };
  });

  const breakdown: ExposureBreakdownItem[] = rawItems.map((item) => ({
    ...item,
    sharePct: totalDose > 0 ? Math.round((item.doseUgHrM3 / totalDose) * 100) : 0,
  }));

  const sorted = [...breakdown].sort((a, b) => b.doseUgHrM3 - a.doseUgHrM3);
  const biggest = sorted[0] ?? null;
  const biggestSourceEntry = logs.find((l) => l.id === biggest?.id);

  let whatWouldHaveChanged = 'Your top exposure window is already well protected.';
  if (biggest && biggestSourceEntry) {
    if (biggestSourceEntry.mask !== 'n95' && (biggest.place === 'commute' || biggest.place === 'market' || biggest.place === 'outdoors')) {
      const potentialSavingsDose = biggest.doseUgHrM3 * 0.8;
      const cutPct = totalDose > 0 ? Math.round((potentialSavingsDose / totalDose) * 100) : 0;
      whatWouldHaveChanged = `Wearing a well-fitted N95 mask during that ${biggest.durationMinutes}-minute ${PLACE_FACTORS[biggest.place].label.toLowerCase()} trip would have cut today's total exposure by about ${cutPct}%.`;
    } else if (!biggestSourceEntry.purifierOn && (biggest.place === 'home' || biggest.place === 'workplace')) {
      const potentialSavingsDose = biggest.doseUgHrM3 * 0.5;
      const cutPct = totalDose > 0 ? Math.round((potentialSavingsDose / totalDose) * 100) : 0;
      whatWouldHaveChanged = `Running a HEPA or DIY box-fan purifier during that ${PLACE_FACTORS[biggest.place].label.toLowerCase()} block would have cut today's exposure by about ${cutPct}%.`;
    }
  }

  const totalHours = Math.max(0.1, totalMinutes / 60);
  const timeWeightedAvgPm25 = Math.round((totalDose / totalHours) * 10) / 10;
  const unprotectedAvgPm25 = Math.round((unprotectedDose / totalHours) * 10) / 10;
  const exposureAvoidedPct =
    unprotectedDose > 0
      ? Math.max(0, Math.min(90, Math.round(((unprotectedDose - totalDose) / unprotectedDose) * 100)))
      : 0;

  return {
    totalMinutes,
    totalDoseUgHrM3: Math.round(totalDose * 10) / 10,
    timeWeightedAvgPm25,
    unprotectedAvgPm25,
    exposureAvoidedPct,
    biggestContributor: biggest,
    biggestContributorSummary: biggest
      ? `${biggest.sharePct}% of today's exposure came from ${biggest.durationMinutes} min at ${PLACE_FACTORS[biggest.place].label.toLowerCase()}.`
      : 'No logs recorded.',
    whatWouldHaveChanged,
    confidence: hourly.length >= 12 ? 'Medium' : 'Low',
    breakdown,
  };
}

export function computePlanVsDoNothingWeek(
  avgDailyExposureAvoidedPct: number,
  avgAmbientPm25: number,
  profile: HouseholdProfile,
  simulator: SimulatorInputs
): PlanVsDoNothingSummary {
  const doNothingExposureAvg = Math.round(avgAmbientPm25 * 0.82 * 10) / 10;
  const effectiveCut = Math.max(0, Math.min(80, Math.round(avgDailyExposureAvoidedPct)));
  const planFollowedExposureAvg =
    Math.round(doNothingExposureAvg * (1 - effectiveCut / 100) * 10) / 10;

  const dailyKm = Math.max(0, profile.commuteDistanceKm * 2);
  const carpoolDays = Math.max(0, simulator.carpoolDaysPerWeek);
  const planCo2SavedKg = Math.round(carpoolDays * dailyKm * 0.11 * 10) / 10;
  const doNothingCo2Kg = Math.round(6 * dailyKm * 0.192 * 10) / 10;

  const currencyFactor = profile.currency === 'USD' ? 1 / 84 : 1;
  const planMoneySaved = Math.round(carpoolDays * dailyKm * 5.2 * currencyFactor);
  const doNothingMoneyCost = Math.round(6 * dailyKm * 8.5 * currencyFactor);
  const currencySymbol = profile.currency === 'USD' ? '$' : '₹';

  const hasSavings = effectiveCut > 0 || planCo2SavedKg > 0 || planMoneySaved > 0;

  return {
    planFollowedExposureAvg,
    doNothingExposureAvg,
    exposureSavedPct: effectiveCut,
    planCo2SavedKg,
    doNothingCo2Kg,
    planMoneySaved,
    doNothingMoneyCost,
    honestSummary: hasSavings
      ? `Following your CleanBreath routine cut estimated weekly PM2.5 inhalation by ~${effectiveCut}%, avoided ${planCo2SavedKg} kg CO2, and saved ${currencySymbol}${planMoneySaved} in commute fuel—even though outdoor smog remained high.`
      : 'No protective actions or commute changes logged yet—adjust the simulator below or log your day above to measure weekly savings.',
    confidence: hasSavings ? 'Medium' : 'Low',
    assumptions: [
      'Do-nothing baseline assumes open windows during rush hours, no mask, and solo commute.',
      'Values represent modeled household averages across 7 days, not clinical lung dose.',
    ],
  };
}

export const COST_OF_CLEAN_AIR_ROWS: CostOfCleanAirRow[] = [
  {
    id: 'cost-wet-cloth',
    action: 'Damp-cloth window draft seal + midday ventilation',
    category: 'indoor',
    monthlyCostInr: 0,
    monthlySavingsInr: 0,
    healthBenefit: 'Blocks ~15–20% outdoor smog infiltration during dawn/night peaks',
    pm25ReductionRange: '15–20%',
    equityNote: 'Free · Zero upfront cost',
  },
  {
    id: 'cost-carpool',
    action: 'Carpool / Metro 3 days per week',
    category: 'commute',
    monthlyCostInr: 600,
    monthlySavingsInr: 1800,
    healthBenefit: 'Cuts roadside tailpipe NO2 & community emissions (~24 kg CO2/mo)',
    pm25ReductionRange: '15–25%',
    equityNote: 'Net positive savings (~₹1,200/mo ahead)',
  },
  {
    id: 'cost-n95',
    action: 'Reusable N95/FFP2 masks (4-person rotation)',
    category: 'protection',
    monthlyCostInr: 450,
    monthlySavingsInr: 0,
    healthBenefit: 'Cuts outdoor PM2.5 inhalation by up to 80% during commute & play',
    pm25ReductionRange: '30–45% daily',
    equityNote: 'Low cost · Air-dry reuse up to 40 hours each',
  },
  {
    id: 'cost-diy-cr',
    action: 'DIY Box-Fan MERV-13 / Corsi-Rosenthal Filter',
    category: 'indoor',
    monthlyCostInr: 350,
    monthlySavingsInr: 0,
    healthBenefit: 'Matches mid-range HEPA CADR in closed bedrooms overnight',
    pm25ReductionRange: '45–60% bedroom',
    equityNote: 'Low cost (~₹1,500 one-time fan + ₹350/mo filter amortized)',
  },
  {
    id: 'cost-hepa',
    action: 'Commercial True HEPA H13 Purifier',
    category: 'indoor',
    monthlyCostInr: 950,
    monthlySavingsInr: 0,
    healthBenefit: 'Quiet automated 24/7 bedroom filtration with filter indicator',
    pm25ReductionRange: '50–70% bedroom',
    equityNote: 'Medium/High budget (~₹8,000+ upfront + replacement filters)',
  },
  {
    id: 'cost-induction',
    action: 'Induction / Vented LPG + Pot Lids',
    category: 'cooking',
    monthlyCostInr: 250,
    monthlySavingsInr: 300,
    healthBenefit: 'Cuts peak kitchen frying & solid-fuel smoke by over half',
    pm25ReductionRange: '40–55% kitchen',
    equityNote: 'Saves fuel waste when lids are used',
  },
];
