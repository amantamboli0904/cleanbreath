import type { HouseholdProfile, SymptomEntry } from '../../src/types/cleanbreath.ts';

export const WEEKLY_REPORT_PROMPT_VERSION = 'v1.0.0';

export function buildWeeklyReportPrompt(
  profile: HouseholdProfile,
  history: SymptomEntry[],
  breathScore: number,
  pm25ReductionPct: number
): string {
  return JSON.stringify({
    promptVersion: WEEKLY_REPORT_PROMPT_VERSION,
    household: {
      name: profile.name,
      city: profile.city,
      kids: profile.kids,
      elderly: profile.elderly,
      conditions: profile.conditions,
      budgetLevel: profile.budgetLevel,
    },
    weeklyMetrics: {
      breathScore,
      estimatedPm25ExposureReductionPct: pm25ReductionPct,
      dailyLog: history.map((h) => ({
        date: h.date,
        aqi: h.aqi,
        symptoms: h.symptoms,
      })),
    },
    instructions:
      'Summarize the week calmly in 2-3 sentences, identify the best and worst air days strictly from dailyLog, and propose one practical, affordable goal for next week. Include a brief approximation and non-medical disclaimer. Return strict JSON matching the schema.',
  });
}
