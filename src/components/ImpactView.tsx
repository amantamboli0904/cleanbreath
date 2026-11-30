import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calculator,
  Clock,
  HelpCircle,
  IndianRupee,
  Leaf,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateDailyExposure,
  computePlanVsDoNothingWeek,
  COST_OF_CLEAN_AIR_ROWS,
  EXPOSURE_ASSUMPTIONS,
  PLACE_FACTORS,
} from '../lib/exposure.ts';
import { IMPACT_ASSUMPTIONS, simulateWhatIf } from '../lib/impact.ts';
import type {
  AirQualitySnapshot,
  ExposureInsights,
  ExposureLogEntry,
  ExposurePlace,
  HouseholdProfile,
  ImpactSummary,
  MaskType,
  PlanActionItem,
  SimulatorInputs,
  SymptomEntry,
} from '../types/cleanbreath.ts';

interface ImpactViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
  completedActions: PlanActionItem[];
  simulator: SimulatorInputs;
  onChangeSimulator: (next: SimulatorInputs) => void;
  impact: ImpactSummary;
  symptomHistory: SymptomEntry[];
  onAddSymptomEntry: (entry: SymptomEntry) => void;
  exposureLogs: ExposureLogEntry[];
  onAddExposureLog: (entry: ExposureLogEntry) => void;
  onRemoveExposureLog: (id: string) => void;
}

const SYMPTOM_LABELS: Record<SymptomEntry['symptoms'][number], string> = {
  none: 'No symptoms',
  cough: 'Dry cough',
  eye_irritation: 'Eye irritation',
  wheeze: 'Wheeze / tight chest',
  fatigue: 'Fatigue / headache',
};

const SEGMENT_COLORS: Record<ExposurePlace, string> = {
  commute: '#EA580C',
  market: '#D97706',
  outdoors: '#DC2626',
  workplace: '#2563EB',
  school: '#0284C7',
  home: '#0D9488',
};

export const ImpactView: React.FC<ImpactViewProps> = ({
  profile,
  aqi,
  completedActions,
  simulator,
  onChangeSimulator,
  impact,
  symptomHistory,
  onAddSymptomEntry,
  exposureLogs,
  onAddExposureLog,
  onRemoveExposureLog,
}) => {
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomEntry['symptoms']>(['none']);
  const [symptomNote, setSymptomNote] = useState('');

  // Exposure Diary quick-tap state
  const [newPlace, setNewPlace] = useState<ExposurePlace>('commute');
  const [newHour, setNewHour] = useState(8);
  const [newMinutes, setNewMinutes] = useState(45);
  const [newMask, setNewMask] = useState<MaskType>('none');
  const [newPurifier, setNewPurifier] = useState(false);
  const [newWindowsClosed, setNewWindowsClosed] = useState(true);
  const [aiExposureInsight, setAiExposureInsight] = useState<ExposureInsights | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  const dailyExposure = useMemo(
    () => calculateDailyExposure(exposureLogs, aqi?.hourly ?? [], aqi?.current.pm25 ?? 110),
    [exposureLogs, aqi]
  );

  const planVsDoNothing = useMemo(
    () =>
      computePlanVsDoNothingWeek(
        Math.max(dailyExposure.exposureAvoidedPct, impact.pm25ExposureReducedPct),
        aqi?.current.pm25 ?? 110,
        profile,
        simulator
      ),
    [dailyExposure.exposureAvoidedPct, impact.pm25ExposureReducedPct, aqi?.current.pm25, profile, simulator]
  );

  const costRows = useMemo(() => {
    if (profile.budgetLevel !== 'low') return COST_OF_CLEAN_AIR_ROWS;
    return [...COST_OF_CLEAN_AIR_ROWS].sort((a, b) => a.monthlyCostInr - b.monthlyCostInr);
  }, [profile.budgetLevel]);

  const handleAnalyzeExposure = async () => {
    if (!aqi) return;
    setInsightLoading(true);
    try {
      const res = await fetch('/api/ai/exposure-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          aqi,
          summary: dailyExposure,
        }),
      });
      const data = await res.json();
      if (data?.insights) {
        setAiExposureInsight(data.insights as ExposureInsights);
      }
    } catch {
      setAiExposureInsight({
        headline: `Estimated ${dailyExposure.exposureAvoidedPct}% exposure avoided today`,
        biggestDriverSummary: dailyExposure.biggestContributorSummary,
        whatWouldChangeTip: dailyExposure.whatWouldHaveChanged,
        confidence: dailyExposure.confidence,
        assumptionsUsed: EXPOSURE_ASSUMPTIONS,
      });
    } finally {
      setInsightLoading(false);
    }
  };

  const handleAddDiaryEntry = (e: React.FormEvent) => {
    e.preventDefault();
    onAddExposureLog({
      id: `exp-${Date.now()}`,
      dayLabel: 'Today',
      startHour: newHour,
      place: newPlace,
      durationMinutes: Math.max(10, Math.min(720, newMinutes)),
      mask: newMask,
      purifierOn: newPurifier,
      windowsClosed: newWindowsClosed,
    });
  };

  const whatIf = useMemo(() => {
    const baseline: SimulatorInputs = {
      carpoolDaysPerWeek: 0,
      bedroomPurifierHours: 0,
      switchToInductionOrLpg: false,
      wearN95Outdoors: false,
      windowTimingStrict: false,
    };
    return simulateWhatIf(profile, completedActions, baseline, simulator);
  }, [profile, completedActions, simulator]);

  const comparisonChartData = [
    {
      metric: 'Breath Score',
      Baseline: whatIf.baselineImpact.breathScore,
      'Your Choice': whatIf.projectedImpact.breathScore,
    },
    {
      metric: 'PM2.5 Cut %',
      Baseline: whatIf.baselineImpact.pm25ExposureReducedPct,
      'Your Choice': whatIf.projectedImpact.pm25ExposureReducedPct,
    },
    {
      metric: 'CO2 Saved kg/mo',
      Baseline: Math.round(whatIf.baselineImpact.monthlyCo2SavedKg),
      'Your Choice': Math.round(whatIf.projectedImpact.monthlyCo2SavedKg),
    },
  ];

  const symptomChartData = symptomHistory.map((item) => ({
    date: item.date,
    aqi: item.aqi,
    symptomCount: item.symptoms.includes('none') ? 0 : item.symptoms.length,
  }));

  const toggleSymptom = (s: SymptomEntry['symptoms'][number]) => {
    if (s === 'none') {
      setSelectedSymptoms(['none']);
      return;
    }
    setSelectedSymptoms((prev) => {
      const cleaned = prev.filter((x) => x !== 'none');
      return cleaned.includes(s)
        ? cleaned.filter((x) => x !== s)
        : [...cleaned, s];
    });
  };

  const handleSubmitSymptom = (e: React.FormEvent) => {
    e.preventDefault();
    const list = selectedSymptoms.length > 0 ? selectedSymptoms : (['none'] as SymptomEntry['symptoms']);
    const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    onAddSymptomEntry({
      id: `sym-${Date.now()}`,
      date: todayLabel,
      aqi: aqi?.current.aqi ?? 195,
      symptoms: list,
      note: symptomNote.trim() || 'Logged today',
    });
    setSymptomNote('');
  };

  const currencySymbol = profile.currency === 'INR' ? '₹' : '$';

  const alternatives = [
    {
      option: 'Metro / Rail instead of Solo Car',
      tradeoff: 'Time: +10 min walk · Cost: ~70% cheaper · Convenience: Predictable in smog traffic',
      impact: '~1.9 kg CO2 saved per 10 km trip',
    },
    {
      option: '2–3 Day Neighborhood Carpool',
      tradeoff: 'Time: ±10 min pickup · Cost: Halves fuel split · Convenience: Door-to-door comfort',
      impact: '~50% tailpipe drop per rider',
    },
    {
      option: `Walk / Cycle strictly during ${aqi?.bestWindow.startHour ?? '13:00'}–${aqi?.bestWindow.endHour ?? '15:00'}`,
      tradeoff: 'Time: Flexible midday errands · Cost: Free · Convenience: Avoid on >200 AQI days',
      impact: 'Zero emissions · ~30% lower dose vs morning rush',
    },
    {
      option: 'Induction Coil / Vented LPG + Composting Leaves',
      tradeoff: 'Time: Faster boiling · Cost: Moderate upfront / ₹0 composting · Convenience: Cleaner kitchen',
      impact: 'Cuts indoor smoke spikes & prevents RWA waste burning',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Impact Summary Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div aria-hidden="true" className="h-[3px] -mx-5 -mt-5 mb-4 bg-amber-500" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              See What Your Choice Does
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              Household Breath Score: <span className="font-mono tabular-nums">{impact.breathScore}/100</span>
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Equivalent to planting <strong className="font-mono">{impact.treeEquivalentMonthly}</strong> urban trees each month · {impact.cleanAirHoursGainedWeekly} cleaner air hours/week.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAssumptions(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 min-h-[36px]"
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
            How we calculated this
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">PM2.5 Exposure Reduced</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
              ~{impact.pm25ExposureReducedPct}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Weekly / Monthly CO2 Saved</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {impact.weeklyCo2SavedKg} / {impact.monthlyCo2SavedKg} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Cost Savings</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {currencySymbol}{impact.monthlyMoneySaved}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tree Equivalent (Monthly)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              = {impact.treeEquivalentMonthly} trees
            </p>
          </div>
        </div>
      </section>

      {/* Exposure Diary ("Your day in air") */}
      <section
        aria-labelledby="exposure-diary-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h2
                id="exposure-diary-heading"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                Exposure Diary — Your Day in Air
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tap places you visited today to estimate personal PM2.5 inhalation · Confidence: <strong>{dailyExposure.confidence}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAssumptions(true)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 min-h-[34px]"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Factors & Assumptions
            </button>
            <button
              type="button"
              onClick={handleAnalyzeExposure}
              disabled={insightLoading || !aqi}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 disabled:opacity-50 min-h-[34px]"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {insightLoading ? 'Analyzing...' : 'AI Day Breakdown'}
            </button>
          </div>
        </div>

        {/* Summary Metrics & What Would Have Changed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="lg:col-span-5 space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Time-Weighted Exposure Today
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {dailyExposure.timeWeightedAvgPm25} µg/m³{' '}
              <span className="text-xs font-normal text-teal-700 dark:text-teal-300">
                (~{dailyExposure.exposureAvoidedPct}% avoided vs unprotected {dailyExposure.unprotectedAvgPm25} µg/m³)
              </span>
            </p>
          </div>

          <div className="lg:col-span-7 space-y-1 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">
              {dailyExposure.biggestContributorSummary}
            </p>
            <p className="text-teal-700 dark:text-teal-300 font-medium">
              What would have changed: {dailyExposure.whatWouldHaveChanged}
            </p>
          </div>
        </div>

        {aiExposureInsight && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 text-xs dark:border-teal-900 dark:bg-teal-950/30 space-y-1">
            <p className="font-bold text-slate-900 dark:text-white">{aiExposureInsight.headline}</p>
            <p className="text-slate-700 dark:text-slate-200">{aiExposureInsight.biggestDriverSummary}</p>
            <p className="text-teal-800 dark:text-teal-200 font-medium">{aiExposureInsight.whatWouldChangeTip}</p>
          </div>
        )}

        {/* Stacked Exposure Share Timeline Bar */}
        {dailyExposure.breakdown.length > 0 && (
          <div className="space-y-2">
            <div
              className="flex h-6 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
              aria-label="Your day in air exposure share bar"
            >
              {dailyExposure.breakdown.map((item) => (
                <div
                  key={item.id}
                  style={{
                    width: `${Math.max(4, item.sharePct)}%`,
                    backgroundColor: SEGMENT_COLORS[item.place],
                  }}
                  title={`${item.label}: ${item.sharePct}% of daily exposure`}
                  className="flex items-center justify-center text-[10px] font-mono font-bold text-white"
                >
                  {item.sharePct >= 10 ? `${item.sharePct}%` : ''}
                </div>
              ))}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyExposure.breakdown.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-sm shrink-0"
                      style={{ backgroundColor: SEGMENT_COLORS[item.place] }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      ({item.factorLabel})
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {item.effectivePm25} µg/m³ · <strong>{item.sharePct}%</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveExposureLog(item.id)}
                      aria-label={`Delete ${item.label}`}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick-Tap Log Form */}
        <form
          onSubmit={handleAddDiaryEntry}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800 items-end"
        >
          <div>
            <label htmlFor="exp-place" className="block text-[11px] font-medium text-slate-500 mb-1">
              Place
            </label>
            <select
              id="exp-place"
              value={newPlace}
              onChange={(e) => setNewPlace(e.target.value as ExposurePlace)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[38px]"
            >
              {(Object.keys(PLACE_FACTORS) as ExposurePlace[]).map((p) => (
                <option key={p} value={p}>
                  {PLACE_FACTORS[p].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-hour" className="block text-[11px] font-medium text-slate-500 mb-1">
              Start Hour
            </label>
            <input
              id="exp-hour"
              type="number"
              min={0}
              max={23}
              value={newHour}
              onChange={(e) => setNewHour(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[38px]"
            />
          </div>

          <div>
            <label htmlFor="exp-min" className="block text-[11px] font-medium text-slate-500 mb-1">
              Minutes
            </label>
            <input
              id="exp-min"
              type="number"
              min={10}
              max={720}
              step={5}
              value={newMinutes}
              onChange={(e) => setNewMinutes(Number(e.target.value) || 30)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[38px]"
            />
          </div>

          <div>
            <label htmlFor="exp-mask" className="block text-[11px] font-medium text-slate-500 mb-1">
              Mask
            </label>
            <select
              id="exp-mask"
              value={newMask}
              onChange={(e) => setNewMask(e.target.value as MaskType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[38px]"
            >
              <option value="none">No mask</option>
              <option value="surgical">Surgical</option>
              <option value="n95">Fitted N95</option>
            </select>
          </div>

          <div className="flex flex-col gap-1 text-[11px] text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={newPurifier}
                onChange={(e) => setNewPurifier(e.target.checked)}
                className="accent-teal-600"
              />
              Purifier on
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={newWindowsClosed}
                onChange={(e) => setNewWindowsClosed(e.target.checked)}
                className="accent-teal-600"
              />
              Windows shut
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 min-h-[38px]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Block
          </button>
        </form>
      </section>

      {/* Plan Followed vs Do-Nothing Week */}
      <section
        aria-labelledby="plan-vs-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="plan-vs-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Plan Followed vs. Do-Nothing Week
            </h2>
            <p className="mt-0.5 text-sm text-amber-700 dark:text-amber-300 font-medium">
              {planVsDoNothing.honestSummary}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Confidence: {planVsDoNothing.confidence}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              CleanBreath Plan Followed
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono tabular-nums">
              <div>
                <p className="text-[11px] text-slate-500">Avg PM2.5 Dose</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {planVsDoNothing.planFollowedExposureAvg}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">CO2 Saved</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {planVsDoNothing.planCo2SavedKg} kg
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Money Saved</p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-300">
                  {currencySymbol}{planVsDoNothing.planMoneySaved}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Do-Nothing Baseline
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono tabular-nums">
              <div>
                <p className="text-[11px] text-slate-500">Avg PM2.5 Dose</p>
                <p className="text-lg font-bold text-rose-700 dark:text-rose-300">
                  {planVsDoNothing.doNothingExposureAvg}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Commute CO2</p>
                <p className="text-lg font-bold text-slate-700 dark:text-slate-300">
                  {planVsDoNothing.doNothingCo2Kg} kg
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Fuel Spent</p>
                <p className="text-lg font-bold text-slate-700 dark:text-slate-300">
                  {currencySymbol}{planVsDoNothing.doNothingMoneyCost}
                </p>
              </div>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Assumptions: {planVsDoNothing.assumptions.join(' ')}
        </p>
      </section>

      {/* What If? Interactive Simulator */}
      <section aria-labelledby="sim-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2 id="sim-heading" className="font-display text-base font-bold text-slate-900 dark:text-white">
              “What If?” Impact Simulator
            </h2>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="sim-carpool" className="font-medium text-slate-700 dark:text-slate-300">
                What if I carpool or take metro?
              </label>
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                {simulator.carpoolDaysPerWeek} days / week
              </span>
            </div>
            <input
              id="sim-carpool"
              type="range"
              min={0}
              max={6}
              value={simulator.carpoolDaysPerWeek}
              onChange={(e) =>
                onChangeSimulator({ ...simulator, carpoolDaysPerWeek: Number(e.target.value) })
              }
              className="w-full accent-teal-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="sim-purifier" className="font-medium text-slate-700 dark:text-slate-300">
                What if I run a purifier / DIY box-fan in the bedroom?
              </label>
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                {simulator.bedroomPurifierHours} hrs / night
              </span>
            </div>
            <input
              id="sim-purifier"
              type="range"
              min={0}
              max={12}
              value={simulator.bedroomPurifierHours}
              onChange={(e) =>
                onChangeSimulator({ ...simulator, bedroomPurifierHours: Number(e.target.value) })
              }
              className="w-full accent-teal-600"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            {[
              {
                key: 'windowTimingStrict' as const,
                label: 'Seal windows & ventilate only in midday dip',
              },
              {
                key: 'wearN95Outdoors' as const,
                label: 'Wear fitted N95/FFP2 during peak outdoor commute',
              },
              {
                key: 'switchToInductionOrLpg' as const,
                label: 'Use induction / vented clean cooking with lids',
              },
            ].map((toggle) => {
              const checked = simulator[toggle.key];
              return (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 dark:border-slate-800 dark:text-slate-200 cursor-pointer min-h-[44px]"
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onChangeSimulator({ ...simulator, [toggle.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Projected Change vs Unprotected Baseline
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              +{whatIf.deltaPm25Pct}% PM2.5 exposure avoided · +{whatIf.deltaMonthlyCo2Kg} kg CO2/mo · +{currencySymbol}
              {whatIf.deltaMonthlyMoney}/mo saved
            </p>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Your Choice" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Cost of Clean Air Comparison Table */}
      <section
        aria-labelledby="cost-clean-air-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="cost-clean-air-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Cost of Clean Air — Monthly Spend vs. Savings & Health Benefit
            </h2>
          </div>
          {profile.budgetLevel === 'low' && (
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
              Equity Mode active: lowest-cost options listed first
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Action</th>
                <th className="py-2.5 pr-4 font-medium">Monthly Cost</th>
                <th className="py-2.5 pr-4 font-medium">Monthly Savings</th>
                <th className="py-2.5 pr-4 font-medium">PM2.5 Cut</th>
                <th className="py-2.5 font-medium">Health & Equity Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
              {costRows.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                    {row.action}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums">
                    {row.monthlyCostInr === 0 ? 'Free (₹0)' : `₹${row.monthlyCostInr}`}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    {row.monthlySavingsInr > 0 ? `+₹${row.monthlySavingsInr}` : '—'}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-teal-700 dark:text-teal-300">
                    {row.pm25ReductionRange}
                  </td>
                  <td className="py-3 text-xs">
                    <span className="block text-slate-800 dark:text-slate-100">{row.healthBenefit}</span>
                    <span className="text-slate-500 dark:text-slate-400">{row.equityNote}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sustainable Alternatives Engine */}
      <section aria-labelledby="alt-heading" className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h2 id="alt-heading" className="font-display text-base font-bold text-slate-900 dark:text-white">
              Sustainable Alternatives & Honest Tradeoffs
            </h2>
          </div>
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Community Nudge: Never burn dry winter leaves or household trash—1 small pile equals hours of car exhaust.
          </p>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {alternatives.map((alt) => (
            <div key={alt.option} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{alt.option}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{alt.tradeoff}</p>
              </div>
              <span className="font-mono text-xs font-medium text-amber-700 dark:text-amber-300 shrink-0">
                {alt.impact}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Health Symptom Journal Correlated with AQI */}
      <section aria-labelledby="symptom-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 id="symptom-heading" className="font-display text-base font-bold text-slate-900 dark:text-white">
            Health Symptom Journal
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Track mild smog irritation alongside daily AQI to spot household patterns. Not a medical diagnosis.
          </p>

          <form onSubmit={handleSubmitSymptom} className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SYMPTOM_LABELS) as Array<SymptomEntry['symptoms'][number]>).map(
                (key) => {
                  const active = selectedSymptoms.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleSymptom(key)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium min-h-[34px] ${
                        active
                          ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-200'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {SYMPTOM_LABELS[key]}
                    </button>
                  );
                }
              )}
            </div>

            <div>
              <label htmlFor="sym-note" className="sr-only">
                Optional symptom context note
              </label>
              <input
                id="sym-note"
                type="text"
                value={symptomNote}
                onChange={(e) => setSymptomNote(e.target.value)}
                placeholder="Context (e.g., morning bus stop, kitchen smoke)..."
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[40px]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Log Today (AQI {aqi?.current.aqi ?? 195})
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            7-Day AQI vs Logged Symptoms
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Bars show outdoor AQI; amber line shows symptom count reported by the household.
          </p>

          <div className="mt-4 h-56 w-full">
            {symptomChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                No symptom check-ins logged yet. Log today’s observation on the left to start tracking trends against daily AQI.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={symptomChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 4]} tick={{ fontSize: 11, fill: '#D97706' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar yAxisId="left" dataKey="aqi" name="AQI" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="symptomCount"
                    name="Symptoms"
                    stroke="#D97706"
                    strokeWidth={2.5}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* How We Calculated This Drawer */}
      {showAssumptions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assumptions-title"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg bg-white p-6 sm:p-8 shadow-2xl overflow-y-auto dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 id="assumptions-title" className="font-display text-xl font-bold text-slate-900 dark:text-white">
                How We Calculated Your Exposure & Impact
              </h2>
              <button
                type="button"
                onClick={() => setShowAssumptions(false)}
                aria-label="Close assumptions drawer"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-900 dark:bg-teal-950/30 space-y-1.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Exposure Diary Multipliers
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                  {EXPOSURE_ASSUMPTIONS.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              {IMPACT_ASSUMPTIONS.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.metric}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.formula}
                  </p>
                  <p className="mt-2 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                    Source: {item.source}
                  </p>
                </div>
              ))}
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All figures are transparent approximations designed to compare household actions, not clinical measurements.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
