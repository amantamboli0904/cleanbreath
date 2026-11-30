import type {
  AirQualitySnapshot,
  HouseholdProfile,
} from '../../src/types/cleanbreath.ts';

export const DAILY_CARD_TEXT_PROMPT_VERSION = 'daily_card_text.v1';

export function buildDailyCardTextPrompt(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): string {
  return JSON.stringify({
    promptVersion: DAILY_CARD_TEXT_PROMPT_VERSION,
    city: aqi.city,
    aqi: aqi.current.aqi,
    dominantPollutant: aqi.current.dominantPollutant,
    bestWindow: aqi.bestWindow,
    language: profile.language,
    instructions:
      'Create a concise, shareable WhatsApp-friendly Daily Air Card summary (under 220 characters for whatsappForwardText) grounded strictly in the provided city, AQI, and best outdoor window.',
  });
}
