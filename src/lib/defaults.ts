import { buildMemberProfile } from './passport.ts';
import type {
  HouseholdProfile,
  KidsMission,
  SimulatorInputs,
  SymptomEntry,
  WeeklyReport,
} from '../types/cleanbreath.ts';

export const DEFAULT_MEMBERS = [
  buildMemberProfile({
    id: 'mem-primary',
    name: 'Primary Adult',
    ageBand: 'adult_18_59',
    ageLabel: 'Adult',
    conditions: [],
    routine: 'office',
  }),
];

export const DEFAULT_HOUSEHOLD_PROFILE: HouseholdProfile = {
  id: 'default-household',
  name: 'My Household',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  area: '',
  lat: 28.6139,
  lon: 77.209,
  adults: 1,
  kids: 0,
  elderly: 0,
  conditions: [],
  members: DEFAULT_MEMBERS,
  homeType: 'apartment',
  windowsCount: 6,
  cookingFuel: 'lpg',
  commuteMode: 'car',
  commuteDistanceKm: 12,
  vehicleType: 'petrol',
  budgetLevel: 'medium',
  language: 'en',
  currency: 'INR',
  aqiAlertThreshold: 180,
  aqiScalePreference: 'auto',
  hasPurifier: false,
  filterLastChangedDays: 0,
  maskLastReplacedDays: 0,
};

export const DEFAULT_SIMULATOR_INPUTS: SimulatorInputs = {
  carpoolDaysPerWeek: 0,
  bedroomPurifierHours: 0,
  switchToInductionOrLpg: false,
  wearN95Outdoors: false,
  windowTimingStrict: false,
};

export const DEFAULT_KIDS_MISSIONS: KidsMission[] = [
  {
    id: 'km-1',
    title: 'Window Guard Captain',
    description: 'Check the clock and help close bedroom windows before evening smog arrives.',
    points: 25,
    badgeName: 'Smog Shield',
    completed: false,
  },
  {
    id: 'km-2',
    title: 'Leaf & Plant Helper',
    description: 'Wipe dust off indoor plant leaves with a damp cloth so they stay healthy.',
    points: 20,
    badgeName: 'Green Sprout',
    completed: false,
  },
  {
    id: 'km-3',
    title: 'Mask Fit Hero',
    description: 'Pinch the nose clip on your kid-size mask and check there is no air leak!',
    points: 30,
    badgeName: 'Air Hero Gold',
    completed: false,
  },
  {
    id: 'km-4',
    title: 'No-Idle Reminder',
    description: 'Remind grown-ups to turn off the car engine when waiting outside school.',
    points: 25,
    badgeName: 'Clean Street',
    completed: false,
  },
];

export function buildDynamicWeeklyReport(
  profile: HouseholdProfile,
  history: SymptomEntry[],
  breathScore: number,
  pm25ReductionPct: number
): WeeklyReport {
  const safeReduction = Math.max(0, Math.min(85, Math.round(pm25ReductionPct)));
  if (!history || history.length === 0) {
    return {
      summary: `No daily check-ins have been logged for ${profile.city} yet. Your active routine currently achieves a Breath Score of ${breathScore}/100 (~${safeReduction}% estimated PM2.5 reduction). Log daily observations in the Impact tab to compare high-smog and cleaner days.`,
      bestDay: 'No logs yet',
      worstDay: 'No logs yet',
      estimatedExposureReductionPct: safeReduction,
      nextWeekGoal:
        'Log at least 3 daily check-ins in the Impact tab and mark off your daily air actions to unlock personal trend insights.',
      disclaimer:
        'Calculated directly from your logged household actions and check-ins; not medical advice.',
    };
  }

  const sortedByAqi = [...history].sort((a, b) => a.aqi - b.aqi);
  const cleanest = sortedByAqi[0];
  const heaviest = sortedByAqi[sortedByAqi.length - 1];
  const symptomFreeDays = history.filter((h) => h.symptoms.includes('none')).length;

  return {
    summary: `Across ${history.length} logged day${history.length === 1 ? '' : 's'} in ${profile.city}, ${symptomFreeDays} day${symptomFreeDays === 1 ? '' : 's'} were symptom-free. Current household protections cut estimated PM2.5 exposure by ~${safeReduction}% (Breath Score ${breathScore}/100).`,
    bestDay: `${cleanest.date} (AQI ${cleanest.aqi})`,
    worstDay: `${heaviest.date} (AQI ${heaviest.aqi})`,
    estimatedExposureReductionPct: safeReduction,
    nextWeekGoal:
      safeReduction < 25
        ? 'Add midday window timing or a fitted N95 on commute days to lift exposure protection above 25%.'
        : 'Keep sealing bedroom doors at night and maintain your midday ventilation routine.',
    disclaimer:
      'Approximate weekly synthesis from your logged AQI check-ins and household actions; not medical advice.',
  };
}
