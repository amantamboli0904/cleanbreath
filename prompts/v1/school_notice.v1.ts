import type {
  AirQualitySnapshot,
  CommunityGroup,
} from '../../src/types/cleanbreath.ts';

export const SCHOOL_NOTICE_PROMPT_VERSION = 'school_notice.v1';

export function buildSchoolNoticePrompt(
  group: CommunityGroup,
  aqi: AirQualitySnapshot,
  atRiskCount: number
): string {
  return JSON.stringify({
    promptVersion: SCHOOL_NOTICE_PROMPT_VERSION,
    groupName: group.name,
    groupType: group.type,
    city: aqi.city,
    currentAqi: aqi.current.aqi,
    dominantPollutant: aqi.current.dominantPollutant,
    bestWindow: aqi.bestWindow,
    atRiskMembersCount: atRiskCount,
    instructions:
      'Generate a calm, actionable clean-air notice for this school/RWA/office in English, Hindi, and Marathi. Decide outdoorGamesAllowed (boolean), assemblyRecommendation, and maskAdvice strictly from the AQI value. Never provide medical diagnosis.',
  });
}
