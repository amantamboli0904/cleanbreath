import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateHouseholdImpact,
  computeBreathScore,
  generateFallbackDailyPlan,
  getTreeEquivalent,
  simulateWhatIf,
} from './impact.ts';
import { buildFallbackAirQuality } from './aqi.ts';
import { buildDynamicWeeklyReport, DEFAULT_HOUSEHOLD_PROFILE, DEFAULT_SIMULATOR_INPUTS } from './defaults.ts';

test('computeBreathScore stays bounded between 0 and 100', () => {
  assert.equal(computeBreathScore(0, 0, 0, false), 5);
  assert.equal(computeBreathScore(95, 10, 50, true), 100);
});

test('getTreeEquivalent computes 1.8 kg CO2 per tree-month accurately', () => {
  assert.equal(getTreeEquivalent(18), 10);
  assert.equal(getTreeEquivalent(0), 0);
});

test('DEFAULT_SIMULATOR_INPUTS starts with zero savings on first customer run', () => {
  const zeroImpact = calculateHouseholdImpact(DEFAULT_HOUSEHOLD_PROFILE, [], DEFAULT_SIMULATOR_INPUTS);
  assert.equal(zeroImpact.pm25ExposureReducedPct, 0);
  assert.equal(zeroImpact.weeklyCo2SavedKg, 0);
  assert.equal(zeroImpact.monthlyMoneySaved, 0);
});

test('calculateHouseholdImpact increases savings and CO2 when carpool days increase', () => {
  const plan = generateFallbackDailyPlan(
    DEFAULT_HOUSEHOLD_PROFILE,
    buildFallbackAirQuality('New Delhi', 28.61, 77.21)
  );
  const lowSim = { ...DEFAULT_SIMULATOR_INPUTS, carpoolDaysPerWeek: 0 };
  const highSim = { ...DEFAULT_SIMULATOR_INPUTS, carpoolDaysPerWeek: 4 };

  const lowImpact = calculateHouseholdImpact(DEFAULT_HOUSEHOLD_PROFILE, plan.actions, lowSim);
  const highImpact = calculateHouseholdImpact(DEFAULT_HOUSEHOLD_PROFILE, plan.actions, highSim);

  assert.ok(highImpact.weeklyCo2SavedKg > lowImpact.weeklyCo2SavedKg);
  assert.ok(highImpact.weeklyMoneySaved > lowImpact.weeklyMoneySaved);
  assert.ok(highImpact.breathScore >= lowImpact.breathScore);
});

test('simulateWhatIf calculates positive deltas when adding bedroom purifier hours', () => {
  const baseline = { ...DEFAULT_SIMULATOR_INPUTS, bedroomPurifierHours: 0 };
  const candidate = { ...DEFAULT_SIMULATOR_INPUTS, bedroomPurifierHours: 8 };
  const delta = simulateWhatIf(DEFAULT_HOUSEHOLD_PROFILE, [], baseline, candidate);

  assert.ok(delta.deltaPm25Pct > 0);
  assert.ok(delta.deltaBreathScore > 0);
});

test('generateFallbackDailyPlan applies Equity Mode for low-budget households', () => {
  const lowBudgetProfile = { ...DEFAULT_HOUSEHOLD_PROFILE, budgetLevel: 'low' as const, hasPurifier: false };
  const aqi = buildFallbackAirQuality('New Delhi', 28.61, 77.21);
  const plan = generateFallbackDailyPlan(lowBudgetProfile, aqi);

  assert.equal(plan.equityModeApplied, true);
  assert.equal(plan.actions.length, 5);
  const sections = new Set(plan.actions.map((a) => a.section));
  assert.deepEqual(sections, new Set(['morning', 'commute', 'school_work', 'evening', 'night']));
  assert.ok(plan.actions.every((a) => a.costTier === 'free' || a.costTier === 'low'));
});

test('buildDynamicWeeklyReport synthesizes empty and logged histories without hardcoded fixtures', () => {
  const emptyRep = buildDynamicWeeklyReport(DEFAULT_HOUSEHOLD_PROFILE, [], 5, 0);
  assert.equal(emptyRep.bestDay, 'No logs yet');
  assert.equal(emptyRep.estimatedExposureReductionPct, 0);

  const loggedRep = buildDynamicWeeklyReport(
    DEFAULT_HOUSEHOLD_PROFILE,
    [
      { id: '1', date: 'Mon', aqi: 220, symptoms: ['cough'], note: 'Haze' },
      { id: '2', date: 'Tue', aqi: 130, symptoms: ['none'], note: 'Breeze' },
    ],
    64,
    38
  );
  assert.equal(loggedRep.bestDay, 'Tue (AQI 130)');
  assert.equal(loggedRep.worstDay, 'Mon (AQI 220)');
  assert.equal(loggedRep.estimatedExposureReductionPct, 38);
});
