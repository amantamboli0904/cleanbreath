import type {
  AirQualitySnapshot,
  HouseholdMember,
  HouseholdProfile,
} from '../../src/types/cleanbreath.ts';

export const PERSON_PLAN_PROMPT_VERSION = 'person_plan.v1';

export function buildPersonPlanSystemInstruction(language: HouseholdProfile['language']): string {
  const langLabel =
    language === 'hi' ? 'Hindi' : language === 'mr' ? 'Marathi' : 'English';

  return `You are CleanBreath (${PERSON_PLAN_PROMPT_VERSION}). Generate a calm, practical 5-section daily air-protection plan tailored specifically for ONE household member.

RULES:
1. NEVER invent AQI or weather values. Use ONLY the provided city measurements.
2. NEVER give a medical diagnosis or medication instruction.
3. Honor the member's personal stay-in threshold and routine (school/office/outdoor_work/home).
4. If budgetLevel is "low", prioritize FREE and LOW-COST actions first.
5. Include exact dataUsed strings and a brief confidence level ("High", "Medium", or "Low").
6. Write human-readable text in ${langLabel}. Output strict JSON matching the schema.`;
}

export function buildPersonPlanUserPrompt(
  member: HouseholdMember,
  household: HouseholdProfile,
  aqi: AirQualitySnapshot
): string {
  return JSON.stringify({
    promptVersion: PERSON_PLAN_PROMPT_VERSION,
    member,
    householdContext: {
      city: aqi.city,
      homeType: household.homeType,
      cookingFuel: household.cookingFuel,
      hasPurifier: household.hasPurifier,
      budgetLevel: household.budgetLevel,
      currency: household.currency,
    },
    airQuality: {
      aqi: aqi.current.aqi,
      pm25: aqi.current.pm25,
      no2: aqi.current.no2,
      windKmh: aqi.current.windKmh,
      bestWindow: aqi.bestWindow,
      worstWindow: aqi.worstWindow,
      confidence: aqi.confidence,
    },
  });
}
