import type {
  AirQualitySnapshot,
  DailyExposureSummary,
  HouseholdProfile,
} from '../../src/types/cleanbreath.ts';

export const EXPOSURE_INSIGHTS_PROMPT_VERSION = 'exposure_insights.v1';

export function buildExposureInsightsPrompt(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot,
  summary: DailyExposureSummary
): string {
  return JSON.stringify({
    promptVersion: EXPOSURE_INSIGHTS_PROMPT_VERSION,
    city: aqi.city,
    ambientPm25: aqi.current.pm25,
    budgetLevel: profile.budgetLevel,
    exposureSummary: {
      totalMinutes: summary.totalMinutes,
      timeWeightedAvgPm25: summary.timeWeightedAvgPm25,
      exposureAvoidedPct: summary.exposureAvoidedPct,
      biggestDriver: summary.biggestContributor,
      breakdown: summary.breakdown,
    },
    instructions:
      'Summarize the day in plain calm language, explain the biggest exposure driver, and highlight one practical change that would cut exposure most tomorrow (free/low-cost first if budget is low). State confidence and exact assumptions used. Never invent numbers.',
  });
}
