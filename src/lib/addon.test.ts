import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyExposure,
  computeEntryEffectiveFactor,
  computePlanVsDoNothingWeek,
} from './exposure.ts';
import { buildFallbackAirQuality } from './aqi.ts';
import { findMatchingMyth } from './myths.ts';
import {
  buildMemberProfile,
  computeMemberThreshold,
  generateFallbackPersonPlan,
  getMemberOutdoorStatus,
} from './passport.ts';
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  DEFAULT_SIMULATOR_INPUTS,
} from './defaults.ts';
import {
  ComplaintMessageSchema,
  DailyPlanSchema,
  MythAnswerSchema,
  SchoolNoticeSchema,
} from '../types/cleanbreath.ts';

test('computeMemberThreshold lowers stay-in limit transparently for age and asthma', () => {
  const childAsthma = computeMemberThreshold({
    name: 'Aarav',
    ageBand: 'child_6_12',
    conditions: ['asthma'],
    routine: 'school',
  });
  const healthyAdult = computeMemberThreshold({
    name: 'Rohan',
    ageBand: 'adult_18_59',
    conditions: [],
    routine: 'office',
  });

  assert.equal(childAsthma.thresholdAqi, 130);
  assert.equal(healthyAdult.thresholdAqi, 200);
  assert.ok(childAsthma.ruleExplanation.includes('school-age child'));
  assert.ok(childAsthma.ruleExplanation.includes('asthma'));
});

test('getMemberOutdoorStatus switches between Okay, Short outings, and Stay in', () => {
  const dadi = buildMemberProfile({
    id: 'm-dadi',
    name: 'Dadi',
    ageBand: 'elderly_60_plus',
    ageLabel: 'Age 72',
    conditions: ['asthma'],
    routine: 'home',
  });
  assert.equal(getMemberOutdoorStatus(dadi, 70), 'Okay outside');
  assert.equal(getMemberOutdoorStatus(dadi, 110), 'Short outings only');
  assert.equal(getMemberOutdoorStatus(dadi, 185), 'Stay in');
});

test('generateFallbackPersonPlan validates against DailyPlanSchema', () => {
  const aqi = buildFallbackAirQuality('New Delhi', 28.6139, 77.209);
  const member = DEFAULT_HOUSEHOLD_PROFILE.members[0];
  const plan = generateFallbackPersonPlan(member, DEFAULT_HOUSEHOLD_PROFILE, aqi);
  const parsed = DailyPlanSchema.safeParse(plan);
  assert.equal(parsed.success, true);
  assert.equal(plan.targetMemberName, member.name);
});

test('computeEntryEffectiveFactor applies documented purifier, closed-window, and N95 factors', () => {
  const indoorPurifier = computeEntryEffectiveFactor({
    id: '1',
    dayLabel: 'Today',
    startHour: 22,
    place: 'home',
    durationMinutes: 480,
    mask: 'none',
    purifierOn: true,
    windowsClosed: true,
  });
  assert.equal(indoorPurifier.factor, 0.25);

  const commuteN95 = computeEntryEffectiveFactor({
    id: '2',
    dayLabel: 'Today',
    startHour: 8,
    place: 'commute',
    durationMinutes: 45,
    mask: 'n95',
    purifierOn: false,
    windowsClosed: false,
  });
  assert.equal(commuteN95.factor, 0.23); // 1.15 * 0.20 = 0.23
});

test('calculateDailyExposure handles empty logs and identifies biggest contributor on active logs', () => {
  const aqi = buildFallbackAirQuality('New Delhi', 28.6139, 77.209);
  const emptySummary = calculateDailyExposure([], aqi.hourly, aqi.current.pm25);
  assert.equal(emptySummary.totalMinutes, 0);
  assert.equal(emptySummary.biggestContributor, null);

  const sampleLogs = [
    {
      id: 'exp-t1',
      dayLabel: 'Today',
      startHour: 8,
      place: 'commute' as const,
      durationMinutes: 45,
      mask: 'none' as const,
      purifierOn: false,
      windowsClosed: false,
    },
    {
      id: 'exp-t2',
      dayLabel: 'Today',
      startHour: 21,
      place: 'home' as const,
      durationMinutes: 480,
      mask: 'none' as const,
      purifierOn: true,
      windowsClosed: true,
    },
  ];
  const summary = calculateDailyExposure(sampleLogs, aqi.hourly, aqi.current.pm25);
  assert.ok(summary.totalMinutes > 0);
  assert.ok(summary.biggestContributor !== null);
  assert.ok(summary.biggestContributorSummary.includes('% of today'));
  assert.ok(summary.whatWouldHaveChanged.length > 10);
});

test('computePlanVsDoNothingWeek yields zero savings at idle baseline and positive savings under active habits', () => {
  const idleWeek = computePlanVsDoNothingWeek(
    0,
    120,
    DEFAULT_HOUSEHOLD_PROFILE,
    DEFAULT_SIMULATOR_INPUTS
  );
  assert.equal(idleWeek.exposureSavedPct, 0);
  assert.equal(idleWeek.planCo2SavedKg, 0);
  assert.equal(idleWeek.planMoneySaved, 0);
  assert.equal(idleWeek.planFollowedExposureAvg, idleWeek.doNothingExposureAvg);

  const week = computePlanVsDoNothingWeek(
    45,
    120,
    DEFAULT_HOUSEHOLD_PROFILE,
    { ...DEFAULT_SIMULATOR_INPUTS, carpoolDaysPerWeek: 2, bedroomPurifierHours: 8 }
  );
  assert.ok(week.planFollowedExposureAvg < week.doNothingExposureAvg);
  assert.ok(week.planCo2SavedKg > 0);
  assert.ok(week.planMoneySaved > 0);
});

test('findMatchingMyth locates verified entries and returns null on unknown claims', () => {
  const jaggery = findMatchingMyth('Does jaggery clean lungs from smog?');
  assert.ok(jaggery !== null);
  assert.equal(jaggery.verdict, 'Myth');

  const wetCloth = findMatchingMyth('Does wet cloth along window frames help?');
  assert.ok(wetCloth !== null);
  assert.equal(wetCloth.verdict, 'Fact');

  const unknown = findMatchingMyth('Does playing flute remove PM2.5?');
  assert.equal(unknown, null);
});

test('Add-on Zod schemas validate expected structured payloads', () => {
  assert.equal(
    SchoolNoticeSchema.safeParse({
      title: 'DPS Advisory',
      outdoorGamesAllowed: false,
      assemblyRecommendation: 'Hold indoors',
      maskAdvice: 'N95 for buses',
      noticeEnglish: 'AQI is 280 today. Pause outdoor games and ventilate 1-3 PM.',
      noticeHindi: 'आज AQI 280 है, बाहरी खेल बंद रखें।',
      noticeMarathi: 'आजचा AQI 280 आहे, मैदानी खेळ बंद ठेवा.',
      confidence: 'Medium',
    }).success,
    true
  );

  assert.equal(
    MythAnswerSchema.safeParse({
      verdict: 'Not Sure',
      explanation: 'No reliable evidence in CleanBreath sources covers this specific claim.',
      sourceLabel: 'WHO Clean Air Guidance',
      confidence: 'Low',
    }).success,
    true
  );

  assert.equal(
    ComplaintMessageSchema.safeParse({
      subject: 'Open leaf burning near Green Park',
      messageBody: 'Requesting inspection of leaf burning reported near Green Park Gate 2 today.',
      suggestedHelpline: 'CPCB Sameer App',
      disclaimer: 'Prepared for citizen use only; action tracking unavailable.',
    }).success,
    true
  );
});
