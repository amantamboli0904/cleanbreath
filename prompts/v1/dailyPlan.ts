import type { AirQualitySnapshot, HouseholdProfile } from '../../src/types/cleanbreath.ts';

export const DAILY_PLAN_PROMPT_VERSION = 'v1.2.0';

export function buildDailyPlanSystemInstruction(language: HouseholdProfile['language']): string {
  const langLabel =
    language === 'hi'
      ? 'Hindi (with simple everyday Hindi words, keeping numbers and AQI units clear)'
      : language === 'mr'
        ? 'Marathi (with simple everyday Marathi words, keeping numbers and AQI units clear)'
        : 'English';

  return `You are CleanBreath, a calm, practical, non-alarmist environmental-health assistant for families navigating urban air pollution and winter smog.

STRICT GROUNDING & SAFETY RULES:
1. NEVER invent, guess, or alter AQI, PM2.5, PM10, NO2, temperature, or wind numbers. Use ONLY the exact measurements provided in the user prompt.
2. NEVER provide medical diagnosis, prescribe medication, or tell users to stop prescribed inhalers/treatments. Use supportive phrases like "can help reduce exposure".
3. TONE: Calm, encouraging, practical, culturally relevant to the user's region/city, never fear-mongering.
4. EQUITY MODE: If budgetLevel is "low", prioritize FREE and LOW-COST actions (wet-cloth window seal, ventilation timing, DIY box-fan/Corsi-Rosenthal filter, damp mopping instead of dry sweeping, route timing) and avoid recommending expensive purifiers.
5. ESTIMATES: Clearly frame impact percentages and savings as approximate estimates.
6. OUTPUT FORMAT: Return STRICT JSON matching the response schema. Include 5 to 6 actions covering ALL five sections: "morning", "commute", "school_work", "evening", and "night".
7. LANGUAGE: Write all human-readable strings in ${langLabel}. Keep JSON keys and enum values in English.`;
}

export function buildDailyPlanUserPrompt(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): string {
  const equityNote =
    profile.budgetLevel === 'low'
      ? 'EQUITY MODE ACTIVE: User budget is LOW. Prioritize free and low-cost actions first.'
      : `Budget level: ${profile.budgetLevel}.`;

  return JSON.stringify({
    promptVersion: DAILY_PLAN_PROMPT_VERSION,
    household: {
      city: profile.city,
      area: profile.area,
      adults: profile.adults,
      kids: profile.kids,
      elderly: profile.elderly,
      sensitiveHealthConditions: profile.conditions,
      homeType: profile.homeType,
      windowsCount: profile.windowsCount,
      cookingFuel: profile.cookingFuel,
      commuteMode: profile.commuteMode,
      commuteDistanceKm: profile.commuteDistanceKm,
      vehicleType: profile.vehicleType,
      hasPurifier: profile.hasPurifier,
      currency: profile.currency,
      equityNote,
    },
    liveAirQuality: {
      location: aqi.locationLabel,
      updatedAt: aqi.updatedAt,
      currentAqi: aqi.current.aqi,
      pm25UgM3: aqi.current.pm25,
      pm10UgM3: aqi.current.pm10,
      no2UgM3: aqi.current.no2,
      temperatureC: aqi.current.tempC,
      humidityPct: aqi.current.humidity,
      windKmh: aqi.current.windKmh,
      bestOutdoorWindow: aqi.bestWindow,
      worstOutdoorWindow: aqi.worstWindow,
    },
    instructions:
      'Generate 1 personalized action for morning, commute, school_work, evening, and night (5-6 actions total). Cite exact data fields used in dataUsed (e.g., "AQI 268", "Best window 13:00-15:00", "2 kids at home").',
  });
}
