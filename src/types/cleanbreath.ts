import { z } from 'zod';

export type LanguageCode = 'en' | 'hi' | 'mr';
export type BudgetLevel = 'low' | 'medium' | 'high';
export type HomeType = 'apartment' | 'house';
export type CookingFuel = 'lpg' | 'induction' | 'wood' | 'biomass';
export type CommuteMode = 'car' | 'motorbike' | 'bus' | 'metro' | 'walk_cycle' | 'wfh';
export type HealthCondition = 'asthma' | 'copd' | 'heart' | 'pregnancy';
export type TabId = 'today' | 'home_masks' | 'impact' | 'community' | 'ask';
export type ActionSectionId = 'morning' | 'commute' | 'school_work' | 'evening' | 'night';
export type AqiScaleMode = 'india_cpcb' | 'us_aqi';
export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type AgeBand = 'child_0_5' | 'child_6_12' | 'teen_13_17' | 'adult_18_59' | 'elderly_60_plus';
export type MemberRoutine = 'school' | 'office' | 'outdoor_work' | 'home';
export type MemberOutdoorStatus = 'Okay outside' | 'Short outings only' | 'Stay in';

export interface HouseholdMember {
  id: string;
  name: string;
  ageBand: AgeBand;
  ageLabel: string;
  conditions: HealthCondition[];
  routine: MemberRoutine;
  thresholdAqi: number;
  ruleExplanation: string;
}

export interface SavedCity {
  id: string;
  name: string;
  state?: string;
  country?: string;
  lat: number;
  lon: number;
  isFavorite?: boolean;
  lastAqi?: number;
}

export interface HouseholdProfile {
  id: string;
  name: string;
  city: string;
  state?: string;
  country?: string;
  area: string;
  lat: number;
  lon: number;
  adults: number;
  kids: number;
  elderly: number;
  conditions: HealthCondition[];
  members: HouseholdMember[];
  homeType: HomeType;
  windowsCount: number;
  cookingFuel: CookingFuel;
  commuteMode: CommuteMode;
  commuteDistanceKm: number;
  vehicleType: 'petrol' | 'diesel' | 'cng' | 'ev' | 'none';
  budgetLevel: BudgetLevel;
  language: LanguageCode;
  currency: 'INR' | 'USD';
  aqiAlertThreshold: number;
  aqiScalePreference: 'auto' | AqiScaleMode;
  hasPurifier: boolean;
  filterLastChangedDays: number;
  maskLastReplacedDays: number;
}

export interface HourlyForecastPoint {
  timeIso: string;
  hourLabel: string;
  hourIndex: number;
  aqi: number;
  usAqi: number;
  indianAqi: number;
  euAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  o3: number;
  co: number;
  tempC: number;
  humidity: number;
  windKmh: number;
}

export interface AirQualitySnapshot {
  locationLabel: string;
  city: string;
  state?: string;
  country?: string;
  isIndianLocation: boolean;
  lat: number;
  lon: number;
  updatedAt: string;
  isCachedFallback: boolean;
  errorNotice?: string;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  current: {
    aqi: number;
    usAqi: number;
    indianAqi: number;
    euAqi: number;
    dominantPollutant: string;
    pm25: number;
    pm10: number;
    no2: number;
    so2: number;
    o3: number;
    co: number;
    tempC: number;
    humidity: number;
    windKmh: number;
  };
  hourly: HourlyForecastPoint[];
  bestWindow: {
    startHour: string;
    endHour: string;
    avgAqi: number;
    reason: string;
  };
  worstWindow: {
    startHour: string;
    endHour: string;
    avgAqi: number;
    reason: string;
  };
}

export const PlanActionItemSchema = z.object({
  id: z.string().min(1),
  section: z.enum(['morning', 'commute', 'school_work', 'evening', 'night']),
  title: z.string().min(3),
  action: z.string().min(5),
  whyItHelps: z.string().min(5),
  costTier: z.enum(['free', 'low', 'medium']),
  effortLevel: z.enum(['easy', 'moderate', 'involved']),
  estimatedImpact: z.string().min(3),
  pm25ReductionPct: z.number().min(0).max(80),
  co2SavedKg: z.number().min(0).max(50),
  moneySavedLocal: z.number().min(0).max(5000),
  dataUsed: z.array(z.string()).min(1),
  confidence: z.enum(['High', 'Medium', 'Low']).default('Medium'),
  assumptions: z.string().optional(),
  culturallyRelevantNote: z.string().optional(),
});

export type PlanActionItem = z.infer<typeof PlanActionItemSchema>;

export const DailyPlanSchema = z.object({
  promptVersion: z.string(),
  generatedAt: z.string(),
  source: z.enum(['gemini', 'rule-fallback']),
  targetMemberName: z.string().optional(),
  headline: z.string().min(5),
  summaryFor3Seconds: z.string().min(5),
  equityModeApplied: z.boolean(),
  confidence: z.enum(['High', 'Medium', 'Low']).default('Medium'),
  disclaimer: z.string().min(5),
  actions: z.array(PlanActionItemSchema).min(5).max(10),
});

export type DailyPlan = z.infer<typeof DailyPlanSchema>;

export const ChatReplySchema = z.object({
  answer: z.string().min(5),
  keySteps: z.array(z.string()).max(4),
  safetyDisclaimer: z.string(),
  shouldConsultDoctor: z.boolean(),
  confidence: z.enum(['High', 'Medium', 'Low']).default('Medium'),
  dataGrounded: z.array(z.string()),
});

export type ChatReply = z.infer<typeof ChatReplySchema>;

export const PhotoScanResultSchema = z.object({
  roomAssessment: z.string().min(5),
  riskLevel: z.enum(['low', 'moderate', 'high']),
  improvements: z
    .array(
      z.object({
        title: z.string().min(3),
        action: z.string().min(5),
        costTier: z.enum(['free', 'low', 'medium']),
        whyItHelps: z.string().min(5),
      })
    )
    .length(3),
  note: z.string(),
});

export type PhotoScanResult = z.infer<typeof PhotoScanResultSchema>;

export const WeeklyReportSchema = z.object({
  summary: z.string().min(10),
  bestDay: z.string(),
  worstDay: z.string(),
  estimatedExposureReductionPct: z.number().min(0).max(95),
  nextWeekGoal: z.string().min(5),
  disclaimer: z.string(),
});

export type WeeklyReport = z.infer<typeof WeeklyReportSchema>;

export const ExposureInsightsSchema = z.object({
  headline: z.string().min(5),
  biggestDriverSummary: z.string().min(5),
  whatWouldChangeTip: z.string().min(5),
  confidence: z.enum(['High', 'Medium', 'Low']),
  assumptionsUsed: z.array(z.string()).min(1),
});

export type ExposureInsights = z.infer<typeof ExposureInsightsSchema>;

export const SchoolNoticeSchema = z.object({
  title: z.string().min(3),
  outdoorGamesAllowed: z.boolean(),
  assemblyRecommendation: z.string().min(3),
  maskAdvice: z.string().min(3),
  noticeEnglish: z.string().min(10),
  noticeHindi: z.string().min(10),
  noticeMarathi: z.string().min(10),
  confidence: z.enum(['High', 'Medium', 'Low']),
});

export type SchoolNotice = z.infer<typeof SchoolNoticeSchema>;

export const ComplaintMessageSchema = z.object({
  subject: z.string().min(3),
  messageBody: z.string().min(15),
  suggestedHelpline: z.string().min(3),
  disclaimer: z.string().min(5),
});

export type ComplaintMessage = z.infer<typeof ComplaintMessageSchema>;

export const MythAnswerSchema = z.object({
  verdict: z.enum(['Fact', 'Partially True', 'Myth', 'Not Sure']),
  explanation: z.string().min(5),
  sourceLabel: z.string().min(2),
  sourceUrl: z.string().optional(),
  confidence: z.enum(['High', 'Medium', 'Low']),
});

export type MythAnswerResult = z.infer<typeof MythAnswerSchema>;

export const DailyCardTextSchema = z.object({
  headline: z.string().min(5),
  kidsEldersAdvice: z.string().min(5),
  bestWindowLine: z.string().min(5),
  whatsappForwardText: z.string().min(10),
});

export type DailyCardText = z.infer<typeof DailyCardTextSchema>;

export interface SimulatorInputs {
  carpoolDaysPerWeek: number;
  bedroomPurifierHours: number;
  switchToInductionOrLpg: boolean;
  wearN95Outdoors: boolean;
  windowTimingStrict: boolean;
}

export interface ImpactSummary {
  breathScore: number;
  pm25ExposureReducedPct: number;
  weeklyCo2SavedKg: number;
  monthlyCo2SavedKg: number;
  weeklyMoneySaved: number;
  monthlyMoneySaved: number;
  treeEquivalentMonthly: number;
  cleanAirHoursGainedWeekly: number;
}

export interface SymptomEntry {
  id: string;
  date: string;
  aqi: number;
  symptoms: ('cough' | 'eye_irritation' | 'wheeze' | 'fatigue' | 'none')[];
  note: string;
}

export interface CommunityMember {
  id: string;
  name: string;
  points: number;
  co2SavedKg: number;
  cleanAirHours: number;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  description: string;
  points: number;
  participantsCount: number;
  completedByUser?: boolean;
}

export interface CommunityGroup {
  code: string;
  name: string;
  type: 'RWA' | 'School' | 'Office';
  city: string;
  atRiskMembersCount?: number;
  totalCo2SavedKg: number;
  totalCleanAirHours: number;
  challenges: CommunityChallenge[];
  leaderboard: CommunityMember[];
}

export interface KidsMission {
  id: string;
  title: string;
  description: string;
  points: number;
  badgeName: string;
  completed: boolean;
}

export type ExposurePlace = 'home' | 'school' | 'commute' | 'market' | 'workplace' | 'outdoors';
export type MaskType = 'none' | 'surgical' | 'n95';

export interface ExposureLogEntry {
  id: string;
  dayLabel: string;
  startHour: number;
  place: ExposurePlace;
  durationMinutes: number;
  mask: MaskType;
  purifierOn: boolean;
  windowsClosed: boolean;
}

export interface ExposureBreakdownItem {
  id: string;
  label: string;
  place: ExposurePlace;
  durationMinutes: number;
  ambientPm25: number;
  effectivePm25: number;
  doseUgHrM3: number;
  sharePct: number;
  factorLabel: string;
}

export interface DailyExposureSummary {
  totalMinutes: number;
  totalDoseUgHrM3: number;
  timeWeightedAvgPm25: number;
  unprotectedAvgPm25: number;
  exposureAvoidedPct: number;
  biggestContributor: ExposureBreakdownItem | null;
  biggestContributorSummary: string;
  whatWouldHaveChanged: string;
  confidence: ConfidenceLevel;
  breakdown: ExposureBreakdownItem[];
}

export interface PlanVsDoNothingSummary {
  planFollowedExposureAvg: number;
  doNothingExposureAvg: number;
  exposureSavedPct: number;
  planCo2SavedKg: number;
  doNothingCo2Kg: number;
  planMoneySaved: number;
  doNothingMoneyCost: number;
  honestSummary: string;
  confidence: ConfidenceLevel;
  assumptions: string[];
}

export type HotspotCategory = 'waste' | 'leaf' | 'crop';

export interface HotspotReport {
  id: string;
  category: HotspotCategory;
  city: string;
  areaLabel: string;
  lat: number;
  lon: number;
  description: string;
  reportedAt: string;
  photoDataUrl?: string;
}

export interface MythEntry {
  id: string;
  belief: string;
  keywords: string[];
  verdict: 'Fact' | 'Partially True' | 'Myth';
  explanation: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface CostOfCleanAirRow {
  id: string;
  action: string;
  category: 'protection' | 'indoor' | 'commute' | 'cooking';
  monthlyCostInr: number;
  monthlySavingsInr: number;
  healthBenefit: string;
  pm25ReductionRange: string;
  equityNote: string;
}
