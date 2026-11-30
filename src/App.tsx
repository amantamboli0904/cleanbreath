import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AskAiView } from './components/AskAiView.tsx';
import { CommunityKidsView } from './components/CommunityKidsView.tsx';
import { DailyAirCardModal } from './components/DailyAirCardModal.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { HomeMasksView } from './components/HomeMasksView.tsx';
import { ImpactView } from './components/ImpactView.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { SimpleLowLiteracyView } from './components/SimpleLowLiteracyView.tsx';
import { TopNav } from './components/TopNav.tsx';
import { WorkspaceBar } from './components/WorkspaceBar.tsx';
import { fetchLiveAirQuality, getDisplayAqi } from './lib/aqi.ts';
import { TRANSLATIONS } from './lib/i18n.ts';
import {
  calculateHouseholdImpact,
  generateFallbackDailyPlan,
} from './lib/impact.ts';
import { generateFallbackPersonPlan } from './lib/passport.ts';
import {
  buildDynamicWeeklyReport,
  DEFAULT_HOUSEHOLD_PROFILE,
  DEFAULT_KIDS_MISSIONS,
  DEFAULT_MEMBERS,
  DEFAULT_SIMULATOR_INPUTS,
} from './lib/defaults.ts';
import airHeroBadgeImg from './assets/images/air_hero_badge_1795676337547.jpg';
import type {
  AirQualitySnapshot,
  AqiScaleMode,
  DailyPlan,
  ExposureLogEntry,
  HouseholdMember,
  HouseholdProfile,
  KidsMission,
  LanguageCode,
  SavedCity,
  SimulatorInputs,
  SymptomEntry,
  TabId,
  WeeklyReport,
} from './types/cleanbreath.ts';

const PROFILE_KEY = 'cleanbreath_profile_v1';
const COMPLETED_KEY = 'cleanbreath_completed_actions_v1';
const SIMULATOR_KEY = 'cleanbreath_simulator_v1';
const SYMPTOMS_KEY = 'cleanbreath_symptoms_v1';
const MISSIONS_KEY = 'cleanbreath_kids_missions_v1';
const SAVED_CITIES_KEY = 'cleanbreath_saved_cities_v1';
const EXPOSURE_KEY = 'cleanbreath_exposure_logs_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function hydrateProfile(stored: HouseholdProfile): HouseholdProfile {
  return {
    ...DEFAULT_HOUSEHOLD_PROFILE,
    ...stored,
    members:
      Array.isArray(stored.members) && stored.members.length > 0
        ? stored.members
        : DEFAULT_MEMBERS,
    aqiScalePreference: stored.aqiScalePreference ?? 'auto',
  };
}

export default function App() {
  const [hasExistingProfile, setHasExistingProfile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autostart) return true;
    try {
      return Boolean(window.localStorage.getItem(PROFILE_KEY));
    } catch {
      return true;
    }
  });

  const [profile, setProfile] = useState<HouseholdProfile>(() =>
    hydrateProfile(readStoredJson<HouseholdProfile>(PROFILE_KEY, DEFAULT_HOUSEHOLD_PROFILE))
  );
  const [savedCities, setSavedCities] = useState<SavedCity[]>(() => {
    const stored = readStoredJson<SavedCity[] | null>(SAVED_CITIES_KEY, null);
    if (stored && stored.length > 0) return stored;
    const initialProf = hydrateProfile(
      readStoredJson<HouseholdProfile>(PROFILE_KEY, DEFAULT_HOUSEHOLD_PROFILE)
    );
    return [
      {
        id: `c-${initialProf.city.toLowerCase().replace(/\s+/g, '-')}`,
        name: initialProf.city,
        state: initialProf.state,
        country: initialProf.country,
        lat: initialProf.lat,
        lon: initialProf.lon,
        isFavorite: true,
      },
    ];
  });
  const [exposureLogs, setExposureLogs] = useState<ExposureLogEntry[]>(() =>
    readStoredJson<ExposureLogEntry[]>(EXPOSURE_KEY, [])
  );

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [activeSubFocus, setActiveSubFocus] = useState<'overview' | 'plan'>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [planLayout, setPlanLayout] = useState<'board' | 'list'>('board');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !hasExistingProfile);
  const [showShareModal, setShowShareModal] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [kidsMode, setKidsMode] = useState(false);
  const [simpleMode, setSimpleMode] = useState(false);

  const [aqi, setAqi] = useState<AirQualitySnapshot | null>(null);
  const [aqiLoading, setAqiLoading] = useState(true);

  const [selectedMemberId, setSelectedMemberId] = useState<string | 'family'>('family');
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planNotice, setPlanNotice] = useState<string | null>(null);

  const [completedActionIds, setCompletedActionIds] = useState<string[]>(() =>
    readStoredJson<string[]>(COMPLETED_KEY, [])
  );
  const [simulator, setSimulator] = useState<SimulatorInputs>(() =>
    readStoredJson<SimulatorInputs>(SIMULATOR_KEY, DEFAULT_SIMULATOR_INPUTS)
  );
  const [symptomHistory, setSymptomHistory] = useState<SymptomEntry[]>(() =>
    readStoredJson<SymptomEntry[]>(SYMPTOMS_KEY, [])
  );
  const [missions, setMissions] = useState<KidsMission[]>(() =>
    readStoredJson<KidsMission[]>(MISSIONS_KEY, DEFAULT_KIDS_MISSIONS)
  );

  const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null);
  const [weeklyLoading, setWeeklyLoading] = useState(false);

  // Sync accessibility & theme classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('large-text', largeText);
    root.classList.toggle('high-contrast', highContrast);
  }, [darkMode, largeText, highContrast]);

  // Persist local state once onboarding is finished or skipped
  useEffect(() => {
    if (!hasExistingProfile) return;
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile, hasExistingProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_CITIES_KEY, JSON.stringify(savedCities));
    } catch {
      // Ignore
    }
  }, [savedCities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPOSURE_KEY, JSON.stringify(exposureLogs));
    } catch {
      // Ignore
    }
  }, [exposureLogs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPLETED_KEY, JSON.stringify(completedActionIds));
    } catch {
      // Ignore
    }
  }, [completedActionIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIMULATOR_KEY, JSON.stringify(simulator));
    } catch {
      // Ignore
    }
  }, [simulator]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SYMPTOMS_KEY, JSON.stringify(symptomHistory));
    } catch {
      // Ignore
    }
  }, [symptomHistory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MISSIONS_KEY, JSON.stringify(missions));
    } catch {
      // Ignore
    }
  }, [missions]);

  const loadPlanForContext = useCallback(
    async (
      prof: HouseholdProfile,
      snapshot: AirQualitySnapshot,
      memberId: string | 'family' = 'family'
    ) => {
      setPlanLoading(true);
      setPlanNotice(null);

      const targetMember =
        memberId === 'family'
          ? null
          : prof.members?.find((m) => m.id === memberId) ?? null;

      try {
        const endpoint = targetMember ? '/api/ai/person-plan' : '/api/ai/daily-plan';
        const body = targetMember
          ? { member: targetMember, profile: prof, aqi: snapshot }
          : { profile: prof, aqi: snapshot };

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (data?.plan) {
          setPlan(data.plan as DailyPlan);
          if (data.fallbackUsed && typeof data.notice === 'string') {
            const rawNotice = data.notice.trim();
            const isRawErrorDump =
              rawNotice.includes('{') || rawNotice.length > 120 || rawNotice.toLowerCase().includes('googleapis');
            setPlanNotice(
              isRawErrorDump
                ? 'Live AI advisor is busy; showing offline rule-based plan.'
                : rawNotice
            );
          }
          return;
        }
        throw new Error('Unexpected response');
      } catch {
        const fallback = targetMember
          ? generateFallbackPersonPlan(targetMember, prof, snapshot)
          : generateFallbackDailyPlan(prof, snapshot);
        setPlan(fallback);
        setPlanNotice('Showing offline rule-based plan.');
      } finally {
        setPlanLoading(false);
      }
    },
    []
  );

  // Fetch live AQI + generate daily plan whenever location, language, budget, or selected member changes
  useEffect(() => {
    let active = true;
    const locLabel = profile.area ? `${profile.area}, ${profile.city}` : profile.city;
    setAqiLoading(true);

    fetchLiveAirQuality(locLabel, profile.lat, profile.lon, {
      city: profile.city,
      state: profile.state,
      country: profile.country,
    }).then((snapshot) => {
      if (!active) return;
      setAqi(snapshot);
      setAqiLoading(false);

      const targetMember =
        selectedMemberId === 'family'
          ? null
          : profile.members?.find((m) => m.id === selectedMemberId) ?? null;
      setPlan(
        targetMember
          ? generateFallbackPersonPlan(targetMember, profile, snapshot)
          : generateFallbackDailyPlan(profile, snapshot)
      );
      loadPlanForContext(profile, snapshot, selectedMemberId);
    });

    return () => {
      active = false;
    };
  }, [
    profile.city,
    profile.area,
    profile.lat,
    profile.lon,
    profile.state,
    profile.country,
    profile.language,
    profile.budgetLevel,
    selectedMemberId,
    loadPlanForContext,
  ]);

  const completedActions = useMemo(() => {
    if (!plan) return [];
    return plan.actions.filter((a) => completedActionIds.includes(a.id));
  }, [plan, completedActionIds]);

  const impact = useMemo(
    () => calculateHouseholdImpact(profile, completedActions, simulator),
    [profile, completedActions, simulator]
  );

  const displayScale: AqiScaleMode = useMemo(() => {
    if (aqi) return getDisplayAqi(aqi, profile.aqiScalePreference).scale;
    if (profile.aqiScalePreference === 'us_aqi') return 'us_aqi';
    return 'india_cpcb';
  }, [aqi, profile.aqiScalePreference]);

  const handleSelectNav = (tab: TabId, subFocus?: 'overview' | 'plan') => {
    setSimpleMode(false);
    setActiveTab(tab);
    if (tab === 'today') {
      const nextSub = subFocus ?? 'overview';
      setActiveSubFocus(nextSub);
      if (nextSub === 'plan') {
        setTimeout(() => {
          document.getElementById('daily-plan-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleAction = (actionId: string) => {
    setCompletedActionIds((prev) =>
      prev.includes(actionId) ? prev.filter((id) => id !== actionId) : [...prev, actionId]
    );
  };

  const handleSelectCity = (city: SavedCity) => {
    setProfile((prev) => ({
      ...prev,
      city: city.name,
      state: city.state,
      country: city.country,
      area: '',
      lat: city.lat,
      lon: city.lon,
      currency: city.country?.toLowerCase().includes('india') || !city.country ? 'INR' : 'USD',
    }));

    setSavedCities((prev) => {
      const exists = prev.find(
        (c) =>
          c.name.toLowerCase() === city.name.toLowerCase() &&
          Math.abs(c.lat - city.lat) < 0.2
      );
      if (exists) {
        return [exists, ...prev.filter((c) => c.id !== exists.id)].slice(0, 5);
      }
      return [city, ...prev].slice(0, 5);
    });
  };

  const handleToggleFavoriteCity = (cityId: string) => {
    setSavedCities((prev) =>
      prev.map((c) => (c.id === cityId ? { ...c, isFavorite: !c.isFavorite } : c))
    );
  };

  const handleAddMember = (member: HouseholdMember) => {
    setProfile((prev) => ({
      ...prev,
      members: [...(prev.members ?? []), member],
    }));
  };

  const handleRemoveMember = (memberId: string) => {
    setProfile((prev) => ({
      ...prev,
      members: (prev.members ?? []).filter((m) => m.id !== memberId),
    }));
    if (selectedMemberId === memberId) {
      setSelectedMemberId('family');
    }
  };

  const handleRefreshWeeklyReport = async () => {
    setWeeklyLoading(true);
    try {
      const res = await fetch('/api/ai/weekly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          history: symptomHistory,
          breathScore: impact.breathScore,
          pm25ReductionPct: impact.pm25ExposureReducedPct,
        }),
      });
      const data = await res.json();
      if (data?.report) {
        setWeeklyReport(data.report as WeeklyReport);
      }
    } catch {
      setWeeklyReport(
        buildDynamicWeeklyReport(
          profile,
          symptomHistory,
          impact.breathScore,
          impact.pm25ExposureReducedPct
        )
      );
    } finally {
      setWeeklyLoading(false);
    }
  };

  const t = TRANSLATIONS[profile.language] ?? TRANSLATIONS.en;

  return (
    <div
      id="top"
      className="min-h-screen overflow-x-hidden flex flex-col md:flex-row bg-[#F7F8FA] text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <TopNav
        activeTab={activeTab}
        activeSubFocus={activeSubFocus}
        onSelectTab={handleSelectNav}
        onOpenSetup={() => setShowOnboarding(true)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        simpleMode={simpleMode}
        onToggleSimpleMode={() => setSimpleMode((s) => !s)}
        kidsMode={kidsMode}
        onToggleKidsMode={() => {
          setKidsMode((k) => !k);
          if (!kidsMode) {
            setSimpleMode(false);
            setActiveTab('community');
          }
        }}
        t={t}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <WorkspaceBar
          profile={profile}
          activeTab={activeTab}
          planLayout={planLayout}
          onChangePlanLayout={setPlanLayout}
          selectedMemberId={selectedMemberId}
          onSelectMemberPlan={setSelectedMemberId}
          displayScale={displayScale}
          onChangeAqiScale={(pref: 'auto' | AqiScaleMode) =>
            setProfile((prev) => ({ ...prev, aqiScalePreference: pref }))
          }
          onSelectCity={handleSelectCity}
          onRefreshPlan={() => aqi && loadPlanForContext(profile, aqi, selectedMemberId)}
          planLoading={planLoading}
          onOpenShareCard={() => setShowShareModal(true)}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          largeText={largeText}
          onToggleLargeText={() => setLargeText((l) => !l)}
          highContrast={highContrast}
          onToggleHighContrast={() => setHighContrast((h) => !h)}
          simpleMode={simpleMode}
          onToggleSimpleMode={() => setSimpleMode((s) => !s)}
          onChangeLanguage={(lang: LanguageCode) =>
            setProfile((prev) => ({ ...prev, language: lang }))
          }
          onOpenSetup={() => setShowOnboarding(true)}
          t={t}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-10 overflow-x-hidden">
          {kidsMode && activeTab !== 'community' && !simpleMode && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-950/50 no-print">
              <div className="flex items-center gap-3">
                <img
                  src={airHeroBadgeImg}
                  alt="Air Hero badge"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-md object-cover"
                />
                <div>
                  <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                    Air Hero Kids Mode is ON
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200">
                    {missions.filter((m) => m.completed).length} of {missions.length} daily missions completed today!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('community')}
                className="rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[36px]"
              >
                Open Missions
              </button>
            </div>
          )}

          {simpleMode ? (
            <SimpleLowLiteracyView
              profile={profile}
              aqi={aqi}
              plan={plan}
              onExitSimpleMode={() => setSimpleMode(false)}
            />
          ) : (
            <>
              {activeTab === 'today' && (
                <DashboardView
                  profile={profile}
                  aqi={aqi}
                  aqiLoading={aqiLoading}
                  plan={plan}
                  planLoading={planLoading}
                  planNotice={planNotice}
                  planLayout={planLayout}
                  onChangePlanLayout={setPlanLayout}
                  selectedMemberId={selectedMemberId}
                  onSelectMemberPlan={setSelectedMemberId}
                  onAddMember={handleAddMember}
                  onRemoveMember={handleRemoveMember}
                  savedCities={savedCities}
                  onSelectCity={handleSelectCity}
                  onToggleFavoriteCity={handleToggleFavoriteCity}
                  onChangeAqiScale={(pref: 'auto' | AqiScaleMode) =>
                    setProfile((prev) => ({ ...prev, aqiScalePreference: pref }))
                  }
                  completedActionIds={completedActionIds}
                  onToggleAction={handleToggleAction}
                  onRefreshPlan={() => aqi && loadPlanForContext(profile, aqi, selectedMemberId)}
                  onOpenSetup={() => setShowOnboarding(true)}
                  onOpenShareCard={() => setShowShareModal(true)}
                  impact={impact}
                  weeklyReport={weeklyReport}
                  weeklyLoading={weeklyLoading}
                  onRefreshWeeklyReport={handleRefreshWeeklyReport}
                  onUpdateThreshold={(threshold) =>
                    setProfile((prev) => ({ ...prev, aqiAlertThreshold: threshold }))
                  }
                  t={t}
                />
              )}

              {activeTab === 'home_masks' && (
                <HomeMasksView
                  profile={profile}
                  aqi={aqi}
                  onResetFilterReminder={() =>
                    setProfile((prev) => ({ ...prev, filterLastChangedDays: 0 }))
                  }
                  onResetMaskReminder={() =>
                    setProfile((prev) => ({ ...prev, maskLastReplacedDays: 0 }))
                  }
                />
              )}

              {activeTab === 'impact' && (
                <ImpactView
                  profile={profile}
                  aqi={aqi}
                  completedActions={completedActions}
                  simulator={simulator}
                  onChangeSimulator={setSimulator}
                  impact={impact}
                  symptomHistory={symptomHistory}
                  onAddSymptomEntry={(entry) =>
                    setSymptomHistory((prev) => [...prev.slice(-6), entry])
                  }
                  exposureLogs={exposureLogs}
                  onAddExposureLog={(entry) => setExposureLogs((prev) => [...prev, entry])}
                  onRemoveExposureLog={(id) =>
                    setExposureLogs((prev) => prev.filter((item) => item.id !== id))
                  }
                />
              )}

              {activeTab === 'community' && (
                <CommunityKidsView
                  profile={profile}
                  aqi={aqi}
                  impact={impact}
                  kidsMode={kidsMode}
                  onToggleKidsMode={() => setKidsMode((k) => !k)}
                  missions={missions}
                  onToggleMission={(id) =>
                    setMissions((prev) =>
                      prev.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m))
                    )
                  }
                />
              )}

              {activeTab === 'ask' && <AskAiView profile={profile} aqi={aqi} />}
            </>
          )}
        </main>

        <footer className="hidden md:block border-t border-slate-200 bg-white py-4 dark:border-slate-800 dark:bg-slate-900 no-print">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500 dark:text-slate-400">
            <span>CleanBreath · Open-Meteo Air Quality & Geocoding + Server-Side Gemini AI</span>
            <span>{t.notMedicalAdvice}</span>
          </div>
        </footer>
      </div>

      {showOnboarding && (
        <OnboardingWizard
          initialProfile={profile}
          isFirstRun={!hasExistingProfile}
          onClose={() => {
            setHasExistingProfile(true);
            setShowOnboarding(false);
          }}
          onComplete={(updated) => {
            const hydrated = hydrateProfile(updated);
            setHasExistingProfile(true);
            setProfile(hydrated);
            setSavedCities((prev) => {
              const cityEntry: SavedCity = {
                id: `c-${hydrated.city.toLowerCase().replace(/\s+/g, '-')}-${hydrated.lat.toFixed(1)}`,
                name: hydrated.city,
                state: hydrated.state,
                country: hydrated.country,
                lat: hydrated.lat,
                lon: hydrated.lon,
                isFavorite: true,
              };
              const filtered = prev.filter(
                (c) =>
                  !(
                    c.name.toLowerCase() === cityEntry.name.toLowerCase() &&
                    Math.abs(c.lat - cityEntry.lat) < 0.2
                  )
              );
              return [cityEntry, ...filtered].slice(0, 5);
            });
            setShowOnboarding(false);
            setActiveTab('today');
          }}
        />
      )}

      {showShareModal && aqi && (
        <DailyAirCardModal
          profile={profile}
          aqi={aqi}
          onClose={() => setShowShareModal(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
