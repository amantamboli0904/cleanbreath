import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  CalendarDays,
  Check,
  Clock,
  Info,
  LocateFixed,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  checkSmogThresholdAlert,
  formatFreshnessStamp,
  getAqiCategory,
  getDisplayAqi,
  searchCities,
  type CitySearchResult,
} from '../lib/aqi.ts';
import { readSevenDayAqiHistory } from '../lib/aqiHistory.ts';
import type { Translations } from '../lib/i18n.ts';
import type {
  ActionSectionId,
  AirQualitySnapshot,
  AqiScaleMode,
  DailyPlan,
  HouseholdMember,
  HouseholdProfile,
  ImpactSummary,
  PlanActionItem,
  SavedCity,
  WeeklyReport,
} from '../types/cleanbreath.ts';
import indoorAirSanctuaryImg from '../assets/images/indoor_air_sanctuary_1795676338499.jpg';
import communityCleanAirImg from '../assets/images/community_clean_air_1795676339151.jpg';
import { CityCompareAndNearby } from './CityCompareAndNearby.tsx';
import { SmogPassportStrip } from './SmogPassportStrip.tsx';

interface DashboardViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
  aqiLoading: boolean;
  plan: DailyPlan | null;
  planLoading: boolean;
  planNotice: string | null;
  planLayout: 'board' | 'list';
  onChangePlanLayout: (mode: 'board' | 'list') => void;
  selectedMemberId: string | 'family';
  onSelectMemberPlan: (memberId: string | 'family') => void;
  onAddMember: (member: HouseholdMember) => void;
  onRemoveMember: (memberId: string) => void;
  savedCities: SavedCity[];
  onSelectCity: (city: SavedCity) => void;
  onToggleFavoriteCity: (cityId: string) => void;
  onChangeAqiScale: (pref: 'auto' | AqiScaleMode) => void;
  completedActionIds: string[];
  onToggleAction: (actionId: string) => void;
  onRefreshPlan: () => void;
  onOpenSetup: () => void;
  onOpenShareCard: () => void;
  impact: ImpactSummary;
  weeklyReport: WeeklyReport | null;
  weeklyLoading: boolean;
  onRefreshWeeklyReport: () => void;
  onUpdateThreshold: (threshold: number) => void;
  t: Translations;
}

const SECTION_LABELS: Record<ActionSectionId, string> = {
  morning: 'Morning',
  commute: 'Commute',
  school_work: 'School & Work',
  evening: 'Evening',
  night: 'Night',
};

const SECTION_WINDOW_TAG: Record<ActionSectionId, string> = {
  morning: '06:00 – 09:30',
  commute: '08:00 – 11:00',
  school_work: '10:00 – 16:00',
  evening: '17:00 – 20:30',
  night: '21:00 – 06:00',
};

const COLUMN_GROUPS: Array<{
  id: string;
  title: string;
  sections: ActionSectionId[];
  topColor: string;
  subLabel: string;
}> = [
  {
    id: 'col-morning',
    title: 'Morning & Indoor Setup',
    sections: ['morning'],
    topColor: 'bg-emerald-500',
    subLabel: 'Seal & baseline checks',
  },
  {
    id: 'col-day',
    title: 'Commute, School & Work',
    sections: ['commute', 'school_work'],
    topColor: 'bg-amber-500',
    subLabel: 'Outdoor transit & masks',
  },
  {
    id: 'col-night',
    title: 'Evening & Sleep Recovery',
    sections: ['evening', 'night'],
    topColor: 'bg-indigo-500',
    subLabel: 'Cooking & clean sleep',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  aqi,
  aqiLoading,
  plan,
  planLoading,
  planNotice,
  planLayout,
  onChangePlanLayout,
  selectedMemberId,
  onSelectMemberPlan,
  onAddMember,
  onRemoveMember,
  savedCities,
  onSelectCity,
  onToggleFavoriteCity,
  onChangeAqiScale,
  completedActionIds,
  onToggleAction,
  onRefreshPlan,
  onOpenSetup,
  onOpenShareCard,
  impact,
  weeklyReport,
  weeklyLoading,
  onRefreshWeeklyReport,
  onUpdateThreshold,
  t,
}) => {
  const [expandedWhyId, setExpandedWhyId] = useState<string | null>(null);
  const [showConfidenceDrawer, setShowConfidenceDrawer] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [alertStatusMsg, setAlertStatusMsg] = useState<string | null>(null);

  // Mobile AcePlace hero city search (debounced 300ms)
  const [mobileCityQuery, setMobileCityQuery] = useState('');
  const [mobileSuggestions, setMobileSuggestions] = useState<CitySearchResult[]>([]);
  const [mobileSearching, setMobileSearching] = useState(false);
  const [mobileDropdownOpen, setMobileDropdownOpen] = useState(false);

  useEffect(() => {
    const trimmed = mobileCityQuery.trim();
    if (trimmed.length < 2) {
      setMobileSuggestions([]);
      setMobileSearching(false);
      return;
    }

    let active = true;
    setMobileSearching(true);
    const timer = setTimeout(async () => {
      const { results } = await searchCities(trimmed);
      if (!active) return;
      setMobileSuggestions(results);
      setMobileSearching(false);
      setMobileDropdownOpen(true);
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mobileCityQuery]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setAlertStatusMsg('Geolocation is unavailable in this browser; search for your city instead.');
      return;
    }
    setAlertStatusMsg('Detecting your current location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        onSelectCity({
          id: `gps-${lat}-${lon}`,
          name: 'Current Location',
          lat,
          lon,
          isFavorite: false,
        });
        setAlertStatusMsg(null);
      },
      () => {
        setAlertStatusMsg('Location permission skipped; pick a saved city or search above.');
      },
      { timeout: 6000 }
    );
  };

  const hasSensitive =
    profile.kids > 0 || profile.elderly > 0 || profile.conditions.length > 0;

  const displayAqi = useMemo(
    () =>
      aqi
        ? getDisplayAqi(aqi, profile.aqiScalePreference)
        : { value: 180, scale: 'india_cpcb' as AqiScaleMode, scaleLabel: 'India NAQI (CPCB)' },
    [aqi, profile.aqiScalePreference]
  );

  const aqiMeta = useMemo(
    () => getAqiCategory(displayAqi.value, hasSensitive, displayAqi.scale),
    [displayAqi.value, hasSensitive, displayAqi.scale]
  );

  const smogAlert = useMemo(
    () => (aqi ? checkSmogThresholdAlert(aqi, profile) : null),
    [aqi, profile]
  );

  const chartData = useMemo(() => {
    if (!aqi) return [];
    return aqi.hourly.map((pt) => ({
      ...pt,
      displayAqi: displayAqi.scale === 'india_cpcb' ? pt.indianAqi : pt.usAqi,
    }));
  }, [aqi, displayAqi.scale]);

  const aqiHistory = useMemo(
    () => readSevenDayAqiHistory(profile.lat, profile.lon, displayAqi.scale),
    [profile.lat, profile.lon, displayAqi.scale, aqi?.updatedAt]
  );

  const historyChartDays = useMemo(
    () =>
      aqiHistory.days.map((day) => {
        const meta =
          day.hasData && day.aqi !== null
            ? getAqiCategory(day.aqi, hasSensitive, displayAqi.scale)
            : null;
        return {
          ...day,
          categoryLabel: meta?.label ?? 'No cached snapshot',
          colorHex: meta?.colorHex ?? '#cbd5e1',
        };
      }),
    [aqiHistory.days, hasSensitive, displayAqi.scale]
  );

  const sortedPlanActions = useMemo(() => {
    if (!plan) return [];
    if (profile.budgetLevel !== 'low') return plan.actions;
    const rank = { free: 0, low: 1, medium: 2 };
    return [...plan.actions].sort((a, b) => rank[a.costTier] - rank[b.costTier]);
  }, [plan, profile.budgetLevel]);

  const activeMember = useMemo(
    () =>
      selectedMemberId === 'family'
        ? null
        : profile.members?.find((m) => m.id === selectedMemberId) ?? null,
    [selectedMemberId, profile.members]
  );

  const speakSingleItem = (item: PlanActionItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${item.title}. ${item.action} ${item.whyItHelps}`);
    u.lang =
      profile.language === 'hi'
        ? 'hi-IN'
        : profile.language === 'mr'
          ? 'mr-IN'
          : 'en-IN';
    window.speechSynthesis.speak(u);
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setAlertStatusMsg('Voice read-aloud is not supported in this browser.');
      return;
    }

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    if (!plan) return;
    const text = `${plan.summaryFor3Seconds}. ${plan.actions
      .map((a) => `${SECTION_LABELS[a.section]}: ${a.title}. ${a.action}`)
      .join(' ')}`;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang =
      profile.language === 'hi'
        ? 'hi-IN'
        : profile.language === 'mr'
          ? 'mr-IN'
          : 'en-IN';
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setAlertStatusMsg('Browser notifications are unavailable on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      const body = smogAlert?.triggered
        ? `AQI forecast reaches ${smogAlert.peakAqi} around ${smogAlert.peakHour}. Close windows and keep N95 masks ready.`
        : `Smog alerts active for ${profile.city} above AQI ${profile.aqiAlertThreshold}.`;

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          reg.showNotification('CleanBreath Smog Alert', {
            body,
            icon: '/pwa-192x192.png',
          });
          setAlertStatusMsg('Smog alert notification enabled and tested.');
          return;
        }
      }
      new Notification('CleanBreath Smog Alert', { body });
      setAlertStatusMsg('Smog alert notification enabled.');
    } else {
      setAlertStatusMsg('Notifications blocked in browser settings; alerts will show inline.');
    }
  };

  const gaugeRadius = 52;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeRatio = Math.min(1, Math.max(0.08, displayAqi.value / 450));
  const gaugeOffset = gaugeCirc * (1 - gaugeRatio);

  const memberCount = profile.members?.length ?? profile.adults + profile.kids + profile.elderly;

  const renderPipelineCard = (item: PlanActionItem, colTopColor: string) => {
    const isDone = completedActionIds.includes(item.id);
    const showWhy = expandedWhyId === item.id;
    const priorityTag =
      item.costTier === 'free'
        ? { label: 'FREE · QUICK WIN', cls: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' }
        : item.costTier === 'low'
          ? { label: 'LOW COST', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200' }
          : { label: 'MEDIUM COST', cls: 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200' };

    const assigneeInitials = (activeMember?.name ?? profile.name)
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');

    return (
      <article
        key={item.id}
        className={`rounded-lg border p-3.5 transition-colors bg-white dark:bg-slate-900 overflow-hidden ${
          isDone
            ? 'border-emerald-400/70 bg-emerald-50/20 dark:border-emerald-700/70 dark:bg-emerald-950/15'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        {/* Top 3px Color Accent Strip (InsuredMine Card Style) */}
        <div
          aria-hidden="true"
          className={`h-[3px] -mx-3.5 -mt-3.5 mb-3 ${isDone ? 'bg-emerald-500' : colTopColor}`}
        />

        {/* Category Tag + Done Checkbox */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${priorityTag.cls}`}
          >
            {priorityTag.label}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {SECTION_LABELS[item.section]}
          </span>
        </div>

        {/* Title */}
        <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
          {item.title}
        </h3>

        {/* Tabular Impact + Effort Row */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            {item.estimatedImpact}
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-sans text-[11px] capitalize text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {item.effortLevel} effort
          </span>
        </div>

        {/* Assignee Avatar + Crisp Rectangular Window Tag (Matches Mon, 13 Mar badge in screenshot) */}
        <div className="mt-2.5 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white dark:bg-amber-600"
          >
            {assigneeInitials || 'CB'}
          </span>
          <span className="inline-block rounded-sm bg-amber-600 px-2 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
            {SECTION_WINDOW_TAG[item.section]}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {item.confidence ?? 'Medium'} conf.
          </span>
        </div>

        <p className="mt-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
          {item.action}
        </p>

        {/* Bottom Card Action Toolbar */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleAction(item.id)}
              aria-pressed={isDone}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors min-h-[30px] ${
                isDone
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50 hover:border-amber-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Check className="w-3 h-3" aria-hidden="true" />
              {isDone ? t.completed : t.markDone}
            </button>

            <button
              type="button"
              onClick={() => speakSingleItem(item)}
              aria-label={`Read aloud: ${item.title}`}
              title="Read aloud"
              className="inline-flex items-center justify-center rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 min-h-[30px] min-w-[30px]"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpandedWhyId(showWhy ? null : item.id)}
            aria-expanded={showWhy}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-300 min-h-[30px]"
          >
            <Info className="w-3 h-3" aria-hidden="true" />
            {t.whyThis}
          </button>
        </div>

        {showWhy && (
          <div className="mt-2.5 rounded-md bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300 space-y-1 border border-slate-100 dark:border-slate-800">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Why it helps: {item.whyItHelps}
            </p>
            <p>
              Data: {aqi?.city ?? profile.city} · Wind: {aqi?.current.windKmh ?? '--'} km/h ·{' '}
              {item.dataUsed.join(' · ')}
            </p>
            {item.assumptions && <p>Assumptions: {item.assumptions}</p>}
            {item.culturallyRelevantNote && (
              <p className="text-slate-500 dark:text-slate-400">
                Local tip: {item.culturallyRelevantNote}
              </p>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* MOBILE-ONLY ACEPLACE-INSPIRED DEEP OCEANIC HERO + CLEAN LOCATION/TRIP BAR */}
      <section aria-label="Mobile live air hero" className="md:hidden space-y-3 -mx-3 -mt-4">
        <div className="relative overflow-hidden bg-[#0B2830] px-5 pt-7 pb-8 text-white">
          <img
            src={indoorAirSanctuaryImg}
            alt="Atmospheric clean air home backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#071D24]/85 via-[#0B2830]/75 to-[#06181E]/95"
          />

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 border border-white/25 text-amber-300">
                  <Wind className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold tracking-wider uppercase leading-none">
                    CLEANBREATH
                  </p>
                  <p className="text-[10px] tracking-widest uppercase text-teal-200/80 mt-0.5">
                    LIVE AIR SANCTUARY
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenShareCard}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md min-h-[36px]"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                Air Card
              </button>
            </div>

            <div className="relative">
              <label htmlFor="mobile-city-search" className="sr-only">
                Search any city worldwide
              </label>
              <Search
                className="w-4 h-4 text-white/75 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="mobile-city-search"
                type="text"
                value={mobileCityQuery}
                onFocus={() => mobileSuggestions.length > 0 && setMobileDropdownOpen(true)}
                onBlur={() => setTimeout(() => setMobileDropdownOpen(false), 180)}
                onChange={(e) => setMobileCityQuery(e.target.value)}
                placeholder={`Discover clean air in ${profile.city}...`}
                className="w-full rounded-full border border-white/25 bg-white/15 backdrop-blur-md pl-10 pr-11 py-2.5 text-sm text-white placeholder:text-white/75 focus:outline-none focus:border-amber-300 min-h-[44px]"
              />
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                aria-label="Detect current location"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-amber-300 hover:bg-white/10"
              >
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
              </button>

              {mobileDropdownOpen && (mobileSearching || mobileSuggestions.length > 0) && (
                <div
                  role="listbox"
                  aria-label="Mobile city search suggestions"
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl max-h-56 overflow-y-auto"
                >
                  {mobileSearching ? (
                    <p className="px-4 py-3 text-xs text-slate-500">Searching cities...</p>
                  ) : (
                    mobileSuggestions.map((c) => (
                      <button
                        key={`${c.name}-${c.lat}-${c.lon}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={() => {
                          onSelectCity({
                            id: `c-${c.name.toLowerCase().replace(/\s+/g, '-')}-${c.lat.toFixed(2)}`,
                            name: c.name,
                            state: c.admin1,
                            country: c.country,
                            lat: c.lat,
                            lon: c.lon,
                          });
                          setMobileCityQuery('');
                          setMobileDropdownOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 text-xs hover:bg-amber-50 flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-100"
                      >
                        <span className="font-semibold">
                          {c.name}
                          {c.admin1 ? `, ${c.admin1}` : ''}
                        </span>
                        <span className="text-slate-500">{c.country}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* AcePlace Clean Location + Household Summary Card */}
        <div className="px-3 space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                {profile.city}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                {displayAqi.scaleLabel} {displayAqi.value} · {memberCount}{' '}
                {memberCount === 1 ? 'member' : 'members'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onChangeAqiScale(displayAqi.scale === 'india_cpcb' ? 'us_aqi' : 'india_cpcb')
                }
                className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 min-h-[36px]"
              >
                {displayAqi.scale === 'india_cpcb' ? 'NAQI' : 'US AQI'}
              </button>
              <button
                type="button"
                onClick={onOpenSetup}
                aria-label="Open household setup"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Featured Photo Card with Crisp Corner Stat Label (AcePlace card grammar) */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="relative h-36 bg-slate-900">
              <img
                src={communityCleanAirImg}
                alt={`${profile.city} daily air view`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-90"
              />
              <div className="absolute top-3 left-3 rounded bg-white/95 px-2 py-1 text-[11px] font-semibold text-slate-900 shadow-xs">
                {aqiMeta.label}
              </div>
              <div className="absolute bottom-3 right-3 rounded-lg bg-white/95 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-900 shadow-sm">
                AQI {displayAqi.value} · PM2.5 {aqi?.current.pm25 ?? '--'}
              </div>
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  Best outdoor window: {aqi?.bestWindow.startHour ?? '13:00'}–{aqi?.bestWindow.endHour ?? '15:00'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {aqiMeta.plainMeaning}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 shrink-0 min-h-[36px]"
              >
                {speaking ? 'Stop' : 'Listen'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Recent & Saved Quick-Switch Cities Strip (Desktop + Mobile) */}
      <section
        aria-label="Recent and saved cities"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            Saved Locations:
          </span>
          {savedCities.slice(0, 5).map((city) => {
            const active =
              city.name.toLowerCase() === profile.city.toLowerCase() &&
              Math.abs(city.lat - profile.lat) < 0.25;
            return (
              <div
                key={city.id}
                className={`inline-flex items-center rounded-md border text-xs transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-100'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCity(city)}
                  className="px-2.5 py-1 font-medium min-h-[30px]"
                >
                  {city.name}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavoriteCity(city.id)}
                  aria-label={city.isFavorite ? `Unstar ${city.name}` : `Star ${city.name}`}
                  className="pr-2 py-1 text-amber-500 min-h-[30px]"
                >
                  <Star
                    className="w-3 h-3"
                    fill={city.isFavorite ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {aqi && (
            <span className="font-mono text-[11px] tabular-nums">
              {formatFreshnessStamp(aqi.updatedAt)} · {aqi.confidence} conf.
            </span>
          )}
        </div>
      </section>

      {aqi?.errorNotice && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
        >
          {aqi.errorNotice}
        </p>
      )}

      {/* 3-Second Live Air Overview + 24h Forecast Chart */}
      <section aria-labelledby="hero-air-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 min-w-0 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between overflow-hidden">
          {aqiLoading || !aqi ? (
            <div className="animate-pulse space-y-4">
              <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-28 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="h-[3px] -mx-5 -mt-5 mb-4"
                style={{ backgroundColor: aqiMeta.colorHex }}
              />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.howIsAirTitle}
                  </p>
                  <h2
                    id="hero-air-heading"
                    className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight"
                  >
                    {aqiMeta.label}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {aqi.locationLabel} · {formatFreshnessStamp(aqi.updatedAt)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                    Dominant: <span className="font-mono font-bold">{aqi.current.dominantPollutant}</span>
                  </p>
                </div>

                <div
                  className="relative flex items-center justify-center shrink-0"
                  aria-label={`Current ${displayAqi.scaleLabel} ${displayAqi.value}`}
                >
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 132 132">
                    <circle
                      cx="66"
                      cy="66"
                      r={gaugeRadius}
                      fill="none"
                      strokeWidth="10"
                      className="stroke-slate-100 dark:stroke-slate-800"
                    />
                    <circle
                      cx="66"
                      cy="66"
                      r={gaugeRadius}
                      fill="none"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCirc}
                      strokeDashoffset={gaugeOffset}
                      style={{ stroke: aqiMeta.colorHex, transition: 'stroke-dashoffset 300ms ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {displayAqi.value}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {displayAqi.scale === 'india_cpcb' ? 'India NAQI' : 'US AQI'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {aqiMeta.plainMeaning}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {aqiMeta.sensitiveGuidance}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    Confidence: <strong>{aqi.confidence}</strong> (Modelled grid)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowConfidenceDrawer((v) => !v)}
                    aria-expanded={showConfidenceDrawer}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300"
                  >
                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    Why this?
                  </button>
                </div>

                {showConfidenceDrawer && (
                  <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300 space-y-1 border border-slate-200 dark:border-slate-800">
                    <p>{aqi.confidenceReason}</p>
                    <p className="font-mono text-[11px]">
                      City: {aqi.city} · Wind: {aqi.current.windKmh} km/h · EU AQI: {aqi.current.euAqi}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">PM2.5</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.pm25}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">PM10</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.pm10}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">NO2</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.no2}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">SO2 / O3</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.so2}/{aqi.current.o3}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">CO µg/m³</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.co}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">EU AQI</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.euAqi}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Temp</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.tempC}°C
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Humidity</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.humidity}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Wind</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {aqi.current.windKmh} km/h
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Hero Column: 3-Second Plan Summary + 24h Forecast Chart */}
        <div className="lg:col-span-7 min-w-0 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between overflow-hidden">
          <div
            aria-hidden="true"
            className="h-[3px] -mx-5 -mt-5 mb-4 bg-amber-500"
          />
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {t.whatToDoTitle} · {activeMember ? `${activeMember.name}'s Plan` : 'Merged Family Plan'}
                </p>
                <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white text-balance">
                  {plan?.headline ?? 'Loading personalized guidance...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[34px]"
              >
                {speaking ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.stopAudio}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.listenPlan}
                  </>
                )}
              </button>
            </div>

            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {plan?.summaryFor3Seconds}
            </p>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Next 24 Hours ({displayAqi.scaleLabel})
              </span>
              {aqi && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-emerald-700 dark:text-emerald-300 font-medium font-mono tabular-nums">
                    {t.bestTimeOutside}: {aqi.bestWindow.startHour}–{aqi.bestWindow.endHour} (~{aqi.bestWindow.avgAqi})
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-rose-700 dark:text-rose-300 font-medium font-mono tabular-nums">
                    {t.worstTimeOutside}: {aqi.worstWindow.startHour}–{aqi.worstWindow.endHour} (~{aqi.worstWindow.avgAqi})
                  </span>
                </div>
              )}
            </div>

            <div className="h-44 w-full">
              {aqi ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="aqiGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D97706" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#D97706" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis
                      dataKey="hourLabel"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      interval={3}
                    />
                    <YAxis
                      domain={['dataMin - 15', 'dataMax + 15']}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        borderColor: '#334155',
                        borderRadius: '0.5rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceLine
                      y={profile.aqiAlertThreshold}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{
                        value: `Alert ${profile.aqiAlertThreshold}`,
                        fill: '#dc2626',
                        fontSize: 10,
                        position: 'insideTopRight',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="displayAqi"
                      name={displayAqi.scaleLabel}
                      stroke="#D97706"
                      strokeWidth={2.5}
                      fill="url(#aqiGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI & Smog Alert Strip */}
      <section aria-label="Household impact and smog alert strip" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.breathScore}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {impact.breathScore} <span className="text-sm font-normal text-slate-400">/ 100</span>
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.pm25Reduced}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            ~{impact.pm25ExposureReducedPct}%
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.co2Saved} (month)</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {impact.monthlyCo2SavedKg} kg
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Smog Alert ({smogAlert?.triggered ? `Peak ${smogAlert.peakAqi} @ ${smogAlert.peakHour}` : `Set @ ${profile.aqiAlertThreshold}`})
            </p>
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 whitespace-nowrap shrink-0 min-h-[28px]"
            >
              <Bell className="w-3 h-3" aria-hidden="true" />
              Test Alert
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <label htmlFor="alert-thresh-range" className="sr-only">
              Personal smog alert AQI threshold
            </label>
            <input
              id="alert-thresh-range"
              type="range"
              min={80}
              max={350}
              step={10}
              value={profile.aqiAlertThreshold}
              onChange={(e) => onUpdateThreshold(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
              {profile.aqiAlertThreshold}
            </span>
          </div>
          {alertStatusMsg && (
            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{alertStatusMsg}</p>
          )}
        </div>
      </section>

      {/* Per-Person Smog Passport Strip */}
      <SmogPassportStrip
        members={profile.members ?? []}
        currentAqi={displayAqi.value}
        selectedMemberId={selectedMemberId}
        onSelectMemberPlan={onSelectMemberPlan}
        onAddMember={onAddMember}
        onRemoveMember={onRemoveMember}
      />

      {/* AI Daily Plan Pipelines (Board View matching InsuredMine Kanban OR List View) */}
      <section aria-labelledby="daily-plan-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="daily-plan-heading"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {activeMember
                ? `${activeMember.name}’s Daily Action Pipeline`
                : t.dailyPlanTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {plan?.source === 'gemini' ? 'Generated by Gemini AI' : 'Rule-based offline plan'} · Confidence: {plan?.confidence ?? 'Medium'} · {t.notMedicalAdvice}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="md:hidden inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => onChangePlanLayout('board')}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  planLayout === 'board' ? 'bg-amber-50 text-amber-900 font-semibold' : 'text-slate-600'
                }`}
              >
                Board
              </button>
              <button
                type="button"
                onClick={() => onChangePlanLayout('list')}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  planLayout === 'list' ? 'bg-amber-50 text-amber-900 font-semibold' : 'text-slate-600'
                }`}
              >
                List
              </button>
            </div>

            <button
              type="button"
              onClick={onRefreshPlan}
              disabled={planLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${planLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {planLoading ? 'Updating...' : t.refreshAiPlan}
            </button>
          </div>
        </div>

        {planNotice && (
          <div
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
          >
            {planNotice}
          </div>
        )}

        {planLoading && !plan ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : planLayout === 'board' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {COLUMN_GROUPS.map((col) => {
              const colActions = sortedPlanActions.filter((a) =>
                col.sections.includes(a.section)
              );
              const doneCount = colActions.filter((a) =>
                completedActionIds.includes(a.id)
              ).length;

              return (
                <div
                  key={col.id}
                  className="rounded-lg border border-slate-200/80 bg-slate-100/60 p-3 dark:border-slate-800 dark:bg-slate-900/50 space-y-3"
                >
                  {/* Column Header (Matches InsuredMine Lead in / Gather Info / Quoting header) */}
                  <div className="flex items-start justify-between gap-2 px-1">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {col.title}
                        </h3>
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                          {colActions.length}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {doneCount}/{colActions.length} completed · {col.subLabel}
                      </p>
                    </div>
                  </div>

                  {/* Cards Stack */}
                  <div className="space-y-3">
                    {colActions.map((item) => renderPipelineCard(item, col.topColor))}
                  </div>

                  {/* Inline Planned Checklist beneath column (InsuredMine Planned Tasklist feel) */}
                  {colActions.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 px-1 space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span>Quick Check</span>
                        <span className="font-mono tabular-nums">
                          {doneCount}/{colActions.length}
                        </span>
                      </p>
                      {colActions.map((item) => {
                        const checked = completedActionIds.includes(item.id);
                        return (
                          <label
                            key={`chk-${item.id}`}
                            className="flex items-start gap-2 rounded bg-white/80 px-2.5 py-2 text-xs text-slate-700 hover:bg-white cursor-pointer border border-slate-200/60 dark:bg-slate-900/70 dark:text-slate-200 dark:border-slate-800"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleAction(item.id)}
                              className="mt-0.5 h-3.5 w-3.5 accent-amber-600 rounded"
                            />
                            <span className={checked ? 'line-through text-slate-400' : 'font-medium'}>
                              {item.title}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedPlanActions.map((item) => renderPipelineCard(item, 'bg-amber-500'))}
          </div>
        )}
      </section>

      {/* Air Quality History (Last 7 Days from Cached Snapshots) */}
      <section
        aria-labelledby="aqi-history-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h2
                id="aqi-history-heading"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                Air Quality History
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Last 7 days for {profile.city} ({displayAqi.scaleLabel}) ·{' '}
              <span className="font-mono tabular-nums">
                {aqiHistory.recordedDaysCount}/7 days cached
              </span>
            </p>
          </div>

          {aqiHistory.recordedDaysCount > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">7-Day Avg </span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {aqiHistory.averageAqi}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Peak </span>
                <span className="font-mono font-bold tabular-nums text-rose-700 dark:text-rose-300">
                  {aqiHistory.peakAqi}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Best </span>
                <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {aqiHistory.lowestAqi}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="h-52 w-full">
          {aqiHistory.recordedDaysCount === 0 ? (
            <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              No cached AQI snapshots recorded for {profile.city} over the last 7 days yet. Live readings are saved automatically as you check the dashboard.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historyChartDays} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.max(
                        Math.ceil((dataMax + 30) / 10) * 10,
                        profile.aqiAlertThreshold + 20,
                        100
                      ),
                  ]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0]?.payload as (typeof historyChartDays)[number] | undefined;
                    if (!item) return null;
                    return (
                      <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 shadow-lg space-y-0.5">
                        <p className="font-semibold text-white">{item.fullDateLabel}</p>
                        {item.hasData && item.aqi !== null ? (
                          <>
                            <p className="font-mono tabular-nums text-amber-300">
                              {displayAqi.scaleLabel}: <strong>{item.aqi}</strong> ({item.categoryLabel})
                            </p>
                            <p className="font-mono tabular-nums text-slate-300">
                              PM2.5: {item.pm25} µg/m³ · {item.samplesCount}{' '}
                              {item.samplesCount === 1 ? 'snapshot' : 'snapshots'}
                            </p>
                          </>
                        ) : (
                          <p className="text-slate-400">No cached snapshot for this day</p>
                        )}
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={profile.aqiAlertThreshold}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{
                    value: `Alert ${profile.aqiAlertThreshold}`,
                    fill: '#dc2626',
                    fontSize: 10,
                    position: 'insideTopRight',
                  }}
                />
                <Bar dataKey="aqi" name={displayAqi.scaleLabel} radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {historyChartDays.map((entry) => (
                    <Cell
                      key={entry.dateKey}
                      fill={entry.hasData ? entry.colorHex : '#e2e8f0'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Built from your local cached snapshots (updated automatically on each live air-quality refresh). Days without a recorded visit appear as empty slots.
        </p>
      </section>

      {/* Compare 3 Cities + Cleanest Nearby */}
      {aqi && (
        <CityCompareAndNearby
          currentSnapshot={aqi}
          scalePreference={profile.aqiScalePreference}
          savedCities={savedCities}
          onSwitchCity={onSelectCity}
          onToggleFavorite={onToggleFavoriteCity}
        />
      )}

      {/* Weekly AI Report Section */}
      <section aria-labelledby="weekly-report-heading" className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="weekly-report-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Weekly Exposure & Progress Report
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefreshWeeklyReport}
            disabled={weeklyLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 min-h-[34px]"
          >
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            {weeklyLoading ? 'Summarizing...' : 'Generate AI Summary'}
          </button>
        </div>

        {weeklyReport ? (
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8 space-y-2">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {weeklyReport.summary}
              </p>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Next week goal: {weeklyReport.nextWeekGoal}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {weeklyReport.disclaimer}
              </p>
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 gap-3 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-5 dark:border-slate-800">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Best Day</p>
                <p className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  {weeklyReport.bestDay}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Worst Day</p>
                <p className="font-mono text-sm font-semibold text-rose-700 dark:text-rose-300">
                  {weeklyReport.worstDay}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Est. Weekly Reduction</p>
                <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  ~{weeklyReport.estimatedExposureReductionPct}% PM2.5 avoided
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No weekly summary generated yet. Log daily check-ins in Impact or click Generate AI Summary to review your household trend.
          </p>
        )}
      </section>
    </div>
  );
};
