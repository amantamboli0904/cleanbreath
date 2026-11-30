import type {
  AgeBand,
  AirQualitySnapshot,
  DailyPlan,
  HealthCondition,
  HouseholdMember,
  HouseholdProfile,
  MemberOutdoorStatus,
  MemberRoutine,
  PlanActionItem,
} from '../types/cleanbreath.ts';

export const AGE_BAND_LABELS: Record<AgeBand, string> = {
  child_0_5: 'Age 0–5 (Toddler)',
  child_6_12: 'Age 6–12 (Child)',
  teen_13_17: 'Age 13–17 (Teen)',
  adult_18_59: 'Age 18–59 (Adult)',
  elderly_60_plus: 'Age 60+ (Elder)',
};

export const ROUTINE_LABELS: Record<MemberRoutine, string> = {
  school: 'School',
  office: 'Office',
  outdoor_work: 'Outdoor work',
  home: 'Mostly home',
};

export function computeMemberThreshold(input: {
  name: string;
  ageBand: AgeBand;
  conditions: HealthCondition[];
  routine: MemberRoutine;
}): { thresholdAqi: number; ruleExplanation: string } {
  let limit = 200;
  const reasons: string[] = [];

  if (input.ageBand === 'child_0_5') {
    limit -= 60;
    reasons.push('young age (0–5)');
  } else if (input.ageBand === 'child_6_12') {
    limit -= 40;
    reasons.push('school-age child (6–12)');
  } else if (input.ageBand === 'teen_13_17') {
    limit -= 20;
    reasons.push('growing teen lungs');
  } else if (input.ageBand === 'elderly_60_plus') {
    limit -= 40;
    reasons.push('age 60+');
  }

  if (input.conditions.includes('asthma')) {
    limit -= 30;
    reasons.push('asthma');
  }
  if (input.conditions.includes('copd')) {
    limit -= 40;
    reasons.push('COPD');
  }
  if (input.conditions.includes('heart')) {
    limit -= 30;
    reasons.push('heart condition');
  }
  if (input.conditions.includes('pregnancy')) {
    limit -= 35;
    reasons.push('pregnancy');
  }
  if (input.routine === 'outdoor_work') {
    limit -= 15;
    reasons.push('prolonged outdoor work');
  }

  const thresholdAqi = Math.max(75, limit);
  const reasonText =
    reasons.length > 0
      ? `because of ${reasons.join(' and ')}`
      : 'based on standard adult baseline (200 AQI)';

  return {
    thresholdAqi,
    ruleExplanation: `${input.name}'s stay-in limit is AQI ${thresholdAqi} ${reasonText}.`,
  };
}

export function getMemberOutdoorStatus(
  member: HouseholdMember,
  currentAqi: number
): MemberOutdoorStatus {
  if (currentAqi >= member.thresholdAqi) {
    return 'Stay in';
  }
  if (currentAqi >= Math.round(member.thresholdAqi * 0.72)) {
    return 'Short outings only';
  }
  return 'Okay outside';
}

export function buildMemberProfile(params: {
  id: string;
  name: string;
  ageBand: AgeBand;
  ageLabel: string;
  conditions: HealthCondition[];
  routine: MemberRoutine;
}): HouseholdMember {
  const { thresholdAqi, ruleExplanation } = computeMemberThreshold(params);
  return {
    ...params,
    thresholdAqi,
    ruleExplanation,
  };
}

export function generateFallbackPersonPlan(
  member: HouseholdMember,
  household: HouseholdProfile,
  aqi: AirQualitySnapshot
): DailyPlan {
  const equity = household.budgetLevel === 'low';
  const currentAqi = aqi.current.aqi;
  const status = getMemberOutdoorStatus(member, currentAqi);
  const moneyScale = household.currency === 'USD' ? 1 : 60;
  const isChild = member.ageBand === 'child_0_5' || member.ageBand === 'child_6_12';
  const isElder = member.ageBand === 'elderly_60_plus';

  const actions: PlanActionItem[] = [
    {
      id: `p-${member.id}-morning`,
      section: 'morning',
      title: `${member.name}: Morning indoor prep`,
      action:
        status === 'Stay in'
          ? `Keep ${member.name} indoors during morning smog (${aqi.worstWindow.startHour}–${aqi.worstWindow.endHour}). Seal window edges with a damp cloth strip and wet-mop dust.`
          : `Keep windows closed until ${aqi.bestWindow.startHour} and prepare a snug mask before leaving.`,
      whyItHelps: member.ruleExplanation,
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~18% lower morning dose',
      pm25ReductionPct: 18,
      co2SavedKg: 0.2,
      moneySavedLocal: 0,
      confidence: aqi.confidence,
      dataUsed: [
        `${aqi.city} AQI ${currentAqi}`,
        `Personal limit ${member.thresholdAqi}`,
        `Routine: ${ROUTINE_LABELS[member.routine]}`,
      ],
    },
    {
      id: `p-${member.id}-commute`,
      section: 'commute',
      title:
        member.routine === 'home'
          ? `${member.name}: Skip morning errands`
          : `${member.name}: Protected ${member.routine} travel`,
      action:
        member.routine === 'home'
          ? `Postpone local market or walking errands until ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`
          : `Use ${
              isChild ? 'a fitted kid-size KN95/KF94 mask' : 'a sealed N95/FFP2 respirator'
            } during travel; prefer side streets or metro over open traffic.`,
      whyItHelps: 'Fitted N95 filtration cuts personal PM2.5 inhalation during peak roadside traffic.',
      costTier: equity ? 'free' : 'low',
      effortLevel: 'easy',
      estimatedImpact: '~24% less commute exposure',
      pm25ReductionPct: 24,
      co2SavedKg: member.routine === 'office' ? 1.8 : 0.4,
      moneySavedLocal: member.routine === 'office' ? Math.round(1.1 * moneyScale) : 0,
      confidence: 'Medium',
      dataUsed: [
        `NO2 ${aqi.current.no2} µg/m³`,
        `Routine: ${member.routine}`,
      ],
    },
    {
      id: `p-${member.id}-day`,
      section: 'school_work',
      title:
        isChild
          ? `${member.name}: Indoor recess & midday play`
          : isElder
            ? `${member.name}: Swap morning walk to ${aqi.bestWindow.startHour}`
            : `${member.name}: Midday fresh-air break`,
      action:
        status === 'Stay in'
          ? `Keep vigorous games or walks indoors today. Only step out briefly between ${aqi.bestWindow.startHour} and ${aqi.bestWindow.endHour} (avg AQI ~${aqi.bestWindow.avgAqi}).`
          : `Take a calm 20-minute outdoor break strictly between ${aqi.bestWindow.startHour} and ${aqi.bestWindow.endHour}.`,
      whyItHelps: 'Daytime warming disperses trapped morning soot near the ground.',
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~16% lower daytime spike',
      pm25ReductionPct: 16,
      co2SavedKg: 0.1,
      moneySavedLocal: 0,
      confidence: aqi.confidence,
      dataUsed: [
        `Best window ${aqi.bestWindow.startHour}-${aqi.bestWindow.endHour}`,
        `Wind ${aqi.current.windKmh} km/h`,
      ],
    },
    {
      id: `p-${member.id}-evening`,
      section: 'evening',
      title: `${member.name}: Evening smoke & draft guard`,
      action: `Keep ${member.name}'s room door shut while kitchen frying/tadka runs, and close all windows before dusk.`,
      whyItHelps: 'Kitchen aerosols and falling evening temperatures double indoor particle buildup.',
      costTier: 'free',
      effortLevel: 'easy',
      estimatedImpact: '~20% lower evening peak',
      pm25ReductionPct: 20,
      co2SavedKg: 0.3,
      moneySavedLocal: 0,
      confidence: 'Medium',
      dataUsed: [`Cooking fuel ${household.cookingFuel}`, `Humidity ${aqi.current.humidity}%`],
    },
    {
      id: `p-${member.id}-night`,
      section: 'night',
      title:
        equity || !household.hasPurifier
          ? `${member.name}: Sealed sleep room + DIY fan filter`
          : `${member.name}: Clean-air sleep room (HEPA on)`,
      action:
        equity || !household.hasPurifier
          ? `Close ${member.name}'s bedroom windows by 8 PM and run a box-fan MERV-13 filter if available.`
          : `Run the bedroom HEPA purifier on medium from 9 PM through sleep hours.`,
      whyItHelps: 'Eight hours of cleaner sleep air lowers overnight respiratory irritation.',
      costTier: equity || !household.hasPurifier ? 'low' : 'medium',
      effortLevel: 'easy',
      estimatedImpact: '~28% cleaner sleep air',
      pm25ReductionPct: 28,
      co2SavedKg: 0.2,
      moneySavedLocal: 0,
      confidence: 'Medium',
      dataUsed: [
        `Purifier: ${household.hasPurifier ? 'Yes' : 'No'}`,
        `Budget: ${household.budgetLevel}`,
      ],
    },
  ];

  return {
    promptVersion: 'person-fallback-v1',
    generatedAt: new Date().toISOString(),
    source: 'rule-fallback',
    targetMemberName: member.name,
    headline: `${member.name}: ${status} (Limit AQI ${member.thresholdAqi})`,
    summaryFor3Seconds: `${member.ruleExplanation} Current AQI in ${aqi.city} is ${currentAqi} — ${
      status === 'Stay in'
        ? `stay indoors and step out only briefly at ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`
        : status === 'Short outings only'
          ? `keep outdoor time short and wear a fitted mask outside ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`
          : 'normal routines are safe with routine ventilation.'
    }`,
    equityModeApplied: equity,
    confidence: aqi.confidence,
    disclaimer:
      'Approximate personal exposure guidance based on modelled AQI and household rules; not a medical diagnosis.',
    actions,
  };
}
