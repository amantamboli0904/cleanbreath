import type {
  AirQualitySnapshot,
  DailyPlan,
  HouseholdProfile,
  ImpactSummary,
  PlanActionItem,
  SimulatorInputs,
} from '../types/cleanbreath.ts';

export interface ImpactAssumption {
  id: string;
  metric: string;
  formula: string;
  source: string;
}

export const IMPACT_ASSUMPTIONS: ImpactAssumption[] = [
  {
    id: 'carpool_co2',
    metric: 'Commute CO2 & fuel savings',
    formula:
      'Replacing solo petrol/diesel car trips (~0.192 kg CO2/km) with carpool (halves per-rider emissions) or metro (~0.035 kg CO2/km); fuel cost ₹8.5/km (car) vs ₹2.5/km (metro/carpool share).',
    source: 'IPCC Transport Emission Factors & Delhi Metro Sustainability Report',
  },
  {
    id: 'n95_pm25',
    metric: 'N95/FFP2 outdoor PM2.5 reduction',
    formula:
      'Well-fitted N95/FFP2 filters >= 95% of particles; accounting for real-world fit & outdoor time share yields ~30%–45% daily personal PM2.5 inhalation drop.',
    source: 'US EPA & NIOSH Respirator Guidance',
  },
  {
    id: 'indoor_seal_purifier',
    metric: 'Bedroom HEPA / DIY Corsi-Rosenthal & window timing',
    formula:
      'Closing windows during morning/night inversion peaks cuts indoor infiltration by ~20%; running a CADR-matched HEPA or DIY MERV-13 box fan reduces bedroom PM2.5 by ~40%–60% during sleep hours.',
    source: 'ASHRAE Clean Air Guidance & UC Davis DIY Air Cleaner Study',
  },
  {
    id: 'clean_cooking',
    metric: 'Induction / LPG vs solid biomass cooking',
    formula:
      'Switching from wood/biomass or poorly vented cooking to induction/vented LPG cuts peak kitchen PM2.5 exposure by ~55% and saves ~1.4 kg CO2e/day.',
    source: 'WHO Indoor Air Quality Guidelines (Household Fuel Combustion)',
  },
  {
    id: 'tree_equiv',
    metric: 'Tree equivalent conversion',
    formula:
      '1 mature urban tree absorbs ~1.8 kg CO2 per month (~21.7 kg CO2 per year). Monthly CO2 saved divided by 1.8 gives approximate tree-months.',
    source: 'European Environment Agency / Arbor Day Foundation',
  },
];

export function computeBreathScore(
  pm25ReductionPct: number,
  completedActionsCount: number,
  weeklyCo2SavedKg: number,
  hasSensitiveProtection: boolean
): number {
  const exposureComponent = Math.min(50, pm25ReductionPct * 0.72);
  const actionComponent = Math.min(25, completedActionsCount * 5);
  const emissionComponent = Math.min(15, weeklyCo2SavedKg * 1.1);
  const sensitiveBonus = hasSensitiveProtection ? 10 : 5;
  return Math.max(0, Math.min(100, Math.round(exposureComponent + actionComponent + emissionComponent + sensitiveBonus)));
}

export function getTreeEquivalent(monthlyCo2Kg: number): number {
  return Math.max(0, Math.round((monthlyCo2Kg / 1.8) * 10) / 10);
}

export function calculateHouseholdImpact(
  profile: HouseholdProfile,
  completedActions: PlanActionItem[],
  simulator: SimulatorInputs
): ImpactSummary {
  const currencyFactor = profile.currency === 'USD' ? 1 / 84 : 1;

  // Base from completed daily actions (scaled to weekly assuming 5 active days/week)
  const actionPm25Sum = completedActions.reduce((acc, a) => acc + a.pm25ReductionPct, 0);
  const actionCo2Weekly = completedActions.reduce((acc, a) => acc + a.co2SavedKg, 0) * 5;
  const actionMoneyWeekly = completedActions.reduce((acc, a) => acc + a.moneySavedLocal, 0) * 5;

  // Simulator contributions
  const dailyRoundTripKm = Math.max(2, profile.commuteDistanceKm * 2);
  const carpoolCo2PerTrip =
    profile.commuteMode === 'car'
      ? dailyRoundTripKm * 0.11
      : profile.commuteMode === 'motorbike'
        ? dailyRoundTripKm * 0.05
        : dailyRoundTripKm * 0.03;
  const simCarpoolCo2Weekly = simulator.carpoolDaysPerWeek * carpoolCo2PerTrip;
  const simCarpoolMoneyWeekly =
    simulator.carpoolDaysPerWeek *
    dailyRoundTripKm *
    (profile.commuteMode === 'car' ? 5.2 : 1.8) *
    currencyFactor;

  const purifierPm25 = Math.min(34, simulator.bedroomPurifierHours * 3.8);
  const windowTimingPm25 = simulator.windowTimingStrict ? 16 : 0;
  const n95Pm25 = simulator.wearN95Outdoors ? 22 : 0;
  const cookingPm25 = simulator.switchToInductionOrLpg
    ? profile.cookingFuel === 'wood' || profile.cookingFuel === 'biomass'
      ? 28
      : 8
    : 0;
  const cookingCo2Weekly = simulator.switchToInductionOrLpg ? 7.5 : 0;

  // Combine with diminishing returns cap at 85%
  const rawPm25 =
    actionPm25Sum * 0.45 + purifierPm25 + windowTimingPm25 + n95Pm25 + cookingPm25;
  const pm25ExposureReducedPct = Math.min(85, Math.max(0, Math.round(rawPm25)));

  const weeklyCo2SavedKg = Math.round((actionCo2Weekly + simCarpoolCo2Weekly + cookingCo2Weekly) * 10) / 10;
  const monthlyCo2SavedKg = Math.round(weeklyCo2SavedKg * 4.3 * 10) / 10;

  const weeklyMoneySaved = Math.round(actionMoneyWeekly + simCarpoolMoneyWeekly);
  const monthlyMoneySaved = Math.round(weeklyMoneySaved * 4.3);

  const cleanAirHoursGainedWeekly = Math.round(
    simulator.bedroomPurifierHours * 7 +
      (simulator.windowTimingStrict ? 28 : 0) +
      completedActions.length * 3
  );

  const breathScore = computeBreathScore(
    pm25ExposureReducedPct,
    completedActions.length,
    weeklyCo2SavedKg,
    simulator.wearN95Outdoors || simulator.windowTimingStrict
  );

  return {
    breathScore,
    pm25ExposureReducedPct,
    weeklyCo2SavedKg,
    monthlyCo2SavedKg,
    weeklyMoneySaved,
    monthlyMoneySaved,
    treeEquivalentMonthly: getTreeEquivalent(monthlyCo2SavedKg),
    cleanAirHoursGainedWeekly,
  };
}

export function simulateWhatIf(
  profile: HouseholdProfile,
  completedActions: PlanActionItem[],
  baseline: SimulatorInputs,
  candidate: SimulatorInputs
): {
  baselineImpact: ImpactSummary;
  projectedImpact: ImpactSummary;
  deltaBreathScore: number;
  deltaPm25Pct: number;
  deltaMonthlyCo2Kg: number;
  deltaMonthlyMoney: number;
} {
  const baselineImpact = calculateHouseholdImpact(profile, completedActions, baseline);
  const projectedImpact = calculateHouseholdImpact(profile, completedActions, candidate);

  return {
    baselineImpact,
    projectedImpact,
    deltaBreathScore: projectedImpact.breathScore - baselineImpact.breathScore,
    deltaPm25Pct:
      projectedImpact.pm25ExposureReducedPct - baselineImpact.pm25ExposureReducedPct,
    deltaMonthlyCo2Kg:
      Math.round((projectedImpact.monthlyCo2SavedKg - baselineImpact.monthlyCo2SavedKg) * 10) /
      10,
    deltaMonthlyMoney:
      projectedImpact.monthlyMoneySaved - baselineImpact.monthlyMoneySaved,
  };
}

export function generateFallbackDailyPlan(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): DailyPlan {
  const equity = profile.budgetLevel === 'low';
  const currentAqi = aqi.current.aqi;
  const isHighSmog = currentAqi > 150;
  const hasKidsOrElderly = profile.kids > 0 || profile.elderly > 0;
  const moneyScale = profile.currency === 'USD' ? 1 : 60;

  const actions: PlanActionItem[] = [
    {
      id: 'act-morning',
      section: 'morning',
      title: isHighSmog
        ? 'Seal morning drafts & wet-mop dust'
        : 'Light morning ventilation & damp wipe',
      action: isHighSmog
        ? `Keep exterior windows closed until ${aqi.bestWindow.startHour}. Place a damp cloth strip along loose window gaps and wet-mop floors instead of dry sweeping.`
        : `Open cross-ventilation windows briefly after ${aqi.bestWindow.startHour} and damp-wipe window sills so settled dust does not re-enter indoor air.`,
      whyItHelps:
        'Morning inversion traps exhaust near street level, and damp cleaning prevents settled PM10 dust from becoming airborne again.',
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~16% lower indoor PM2.5',
      pm25ReductionPct: 16,
      co2SavedKg: 0.2,
      moneySavedLocal: 0,
      confidence: aqi.confidence,
      assumptions: 'Assumes window draft gap sealing cuts morning infiltration by ~16%.',
      dataUsed: [
        `Current AQI ${currentAqi}`,
        `Worst window ${aqi.worstWindow.startHour}-${aqi.worstWindow.endHour}`,
        `${profile.windowsCount} windows`,
      ],
      culturallyRelevantNote:
        'Using a damp cotton cloth along door/window sills is a zero-cost Indian winter household barrier.',
    },
    {
      id: 'act-commute',
      section: 'commute',
      title:
        profile.commuteMode === 'car' || profile.commuteMode === 'motorbike'
          ? `Shift ${profile.commuteDistanceKm} km trip to carpool or transit + N95`
          : 'Wear fitted N95/FFP2 on main roads',
      action:
        profile.commuteMode === 'car' || profile.commuteMode === 'motorbike'
          ? `Share a carpool or take metro/bus twice this week for your ${profile.commuteDistanceKm} km commute, and wear a snug N95 mask on open stretches.`
          : `Use a well-fitted N95/FFP2 mask along busy intersections and walk on shaded side streets away from tailpipe plumes.`,
      whyItHelps:
        'Roadside NO2 and PM2.5 spikes drop sharply just 50 meters off main arterial roads, and sharing rides removes solo tailpipe emissions.',
      costTier: equity ? 'free' : 'low',
      effortLevel: 'moderate',
      estimatedImpact: `~22% less commute exposure · saves ~${Math.round(1.4 * moneyScale)} ${profile.currency}/day`,
      pm25ReductionPct: 22,
      co2SavedKg: profile.commuteMode === 'car' ? 2.4 : 0.9,
      moneySavedLocal: profile.commuteMode === 'car' ? Math.round(1.4 * moneyScale) : Math.round(0.4 * moneyScale),
      confidence: 'Medium',
      assumptions: 'Based on IPCC fuel factors and NIOSH N95 filtration rates.',
      dataUsed: [
        `Commute ${profile.commuteMode} (${profile.commuteDistanceKm} km)`,
        `NO2 ${aqi.current.no2} µg/m³`,
      ],
    },
    {
      id: 'act-school-work',
      section: 'school_work',
      title: hasKidsOrElderly
        ? `Schedule outdoor break strictly ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}`
        : 'Time outdoor errands for midday dispersion',
      action: hasKidsOrElderly
        ? `Keep kids' sports and elders' walks indoors during morning smog. Use ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour} (avg AQI ~${aqi.bestWindow.avgAqi}) for a calm 20-minute outdoor break.`
        : `Batch outdoor errands between ${aqi.bestWindow.startHour} and ${aqi.bestWindow.endHour} when wind (${aqi.current.windKmh} km/h) disperses ground smog.`,
      whyItHelps:
        'Sunlight and afternoon breezes lift the thermal inversion lid, making midday outdoor air significantly cleaner than dawn or dusk.',
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~18% lower peak inhalation',
      pm25ReductionPct: 18,
      co2SavedKg: 0.1,
      moneySavedLocal: 0,
      confidence: aqi.confidence,
      assumptions: 'Uses 24h Open-Meteo hourly dispersion dip.',
      dataUsed: [
        `Best window ${aqi.bestWindow.startHour}-${aqi.bestWindow.endHour} (AQI ~${aqi.bestWindow.avgAqi})`,
        `${profile.kids} kids, ${profile.elderly} elderly`,
      ],
    },
    {
      id: 'act-evening',
      section: 'evening',
      title:
        profile.cookingFuel === 'wood' || profile.cookingFuel === 'biomass'
          ? 'Vent cooking smoke immediately & cover pots'
          : 'Vent kitchen while tadka/frying & close by dusk',
      action:
        profile.cookingFuel === 'wood' || profile.cookingFuel === 'biomass'
          ? 'Cook with dry fuel and tight pot lids near an open cross-breeze, or shift slow-simmer dishes to a shared LPG/electric coil if accessible.'
          : 'Run the kitchen exhaust fan (or crack only the kitchen window) during high-heat frying/tadka, then seal windows before evening smog rises.',
      whyItHelps:
        'Frying and solid-fuel smoke create indoor PM2.5 spikes up to 3x outdoor levels unless vented right at the stove.',
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~20% lower indoor smoke spike',
      pm25ReductionPct: 20,
      co2SavedKg: 0.4,
      moneySavedLocal: Math.round(0.3 * moneyScale),
      confidence: 'Medium',
      assumptions: 'Based on WHO indoor cooking aerosol ratios.',
      dataUsed: [
        `Cooking fuel: ${profile.cookingFuel}`,
        `Evening rise after ${aqi.worstWindow.startHour}`,
      ],
    },
    {
      id: 'act-night',
      section: 'night',
      title:
        equity || !profile.hasPurifier
          ? 'Create a clean-air sleeping room with DIY fan filter'
          : 'Run bedroom HEPA purifier on medium from 9 PM',
      action:
        equity || !profile.hasPurifier
          ? 'Close bedroom doors/windows before 8 PM. If you have a box/table fan, tape a MERV-13 / HEPA replacement sheet behind it for a low-cost DIY room scrubber.'
          : 'Close bedroom doors and run your HEPA purifier on medium/auto overnight (clean pre-filter weekly if dusty).',
      whyItHelps:
        'Sleeping 8 hours in a sealed, filtered room cuts total 24-hour household PM2.5 dose almost in half.',
      costTier: equity || !profile.hasPurifier ? 'low' : 'medium',
      effortLevel: 'easy',
      estimatedImpact: '~28% cleaner sleep air',
      pm25ReductionPct: 28,
      co2SavedKg: 0.2,
      moneySavedLocal: 0,
      confidence: 'Medium',
      assumptions: 'Assumes closed bedroom door during 8h sleep.',
      dataUsed: [
        `Purifier: ${profile.hasPurifier ? 'Yes' : 'No'}`,
        `Budget: ${profile.budgetLevel}`,
        `PM2.5 ${aqi.current.pm25} µg/m³`,
      ],
    },
  ];

  const catLabel =
    currentAqi > 200
      ? 'Very poor winter smog'
      : currentAqi > 150
        ? 'Unhealthy smog levels'
        : currentAqi > 100
          ? 'Sensitive-group air alert'
          : 'Manageable air today';

  return {
    promptVersion: 'rule-fallback-v1',
    generatedAt: new Date().toISOString(),
    source: 'rule-fallback',
    headline: `${catLabel} in ${profile.city} — ventilate ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}`,
    summaryFor3Seconds: `AQI is ${currentAqi} (${aqi.current.pm25} µg/m³ PM2.5). Keep ${
      hasKidsOrElderly ? 'kids and elders' : 'heavy exercise'
    } indoors until ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}, then seal windows before evening.`,
    equityModeApplied: equity,
    confidence: aqi.confidence,
    disclaimer:
      'Approximate exposure estimates based on Open-Meteo data and EPA/WHO indoor ratios; not medical advice.',
    actions,
  };
}
