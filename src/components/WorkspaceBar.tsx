import React, { useEffect, useState } from 'react';
import {
  Columns3,
  Contrast,
  Eye,
  LayoutList,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sun,
  Type as TypeIcon,
} from 'lucide-react';
import { searchCities, type CitySearchResult } from '../lib/aqi.ts';
import type {
  AqiScaleMode,
  HouseholdProfile,
  LanguageCode,
  SavedCity,
  TabId,
} from '../types/cleanbreath.ts';
import type { Translations } from '../lib/i18n.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface WorkspaceBarProps {
  profile: HouseholdProfile;
  activeTab: TabId;
  planLayout: 'board' | 'list';
  onChangePlanLayout: (mode: 'board' | 'list') => void;
  selectedMemberId: string | 'family';
  onSelectMemberPlan: (memberId: string | 'family') => void;
  displayScale: AqiScaleMode;
  onChangeAqiScale: (pref: 'auto' | AqiScaleMode) => void;
  onSelectCity: (city: SavedCity) => void;
  onRefreshPlan: () => void;
  planLoading: boolean;
  onOpenShareCard: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  largeText: boolean;
  onToggleLargeText: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onOpenSetup: () => void;
  t: Translations;
}

const TAB_TITLES: Record<TabId, string> = {
  today: 'Pipelines & Air Status',
  home_masks: 'Home & Mask Advisor',
  impact: 'Exposure & Impact Lab',
  community: 'Community & Burning Map',
  ask: 'Ask AI & Photo Scan',
};

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({
  profile,
  activeTab,
  planLayout,
  onChangePlanLayout,
  selectedMemberId,
  onSelectMemberPlan,
  displayScale,
  onChangeAqiScale,
  onSelectCity,
  onRefreshPlan,
  planLoading,
  onOpenShareCard,
  darkMode,
  onToggleDark,
  largeText,
  onToggleLargeText,
  highContrast,
  onToggleHighContrast,
  simpleMode,
  onToggleSimpleMode,
  onChangeLanguage,
  onOpenSetup,
  t,
}) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      const { results } = await searchCities(trimmed);
      if (!active) return;
      setSuggestions(results);
      setSearching(false);
      setDropdownOpen(true);
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable here; type a city name.');
      return;
    }
    setGpsStatus('Detecting...');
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
        setGpsStatus(null);
      },
      () => {
        setGpsStatus('GPS skipped; pick a city.');
      },
      { timeout: 6000 }
    );
  };

  const pageTitle = simpleMode ? 'Simple Daily Card' : TAB_TITLES[activeTab];
  const members = profile.members ?? [];

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 no-print">
      {/* Row 1: Global Smart Search + Accessibility / Language Utilities (Hidden on mobile Today view where AcePlace hero provides search) */}
      <div
        className={`h-14 px-4 sm:px-6 items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 ${
          activeTab === 'today' && !simpleMode ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="flex items-center gap-2 flex-1 max-w-md relative">
          <div className="relative flex-1">
            <label htmlFor="global-smart-search" className="sr-only">
              Smart Search city, state, or country
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="global-smart-search"
              type="text"
              value={query}
              onFocus={() => suggestions.length > 0 && setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Smart Search (Delhi, Pune, Patna, London...)"
              className="w-full rounded-md border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[36px]"
            />

            {dropdownOpen && (searching || suggestions.length > 0) && (
              <div
                role="listbox"
                aria-label="Global city autocomplete results"
                className="absolute left-0 right-0 top-full mt-1 z-40 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900 max-h-64 overflow-y-auto"
              >
                {searching ? (
                  <p className="px-3.5 py-2.5 text-xs text-slate-500">Searching cities...</p>
                ) : (
                  suggestions.map((c) => (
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
                        setQuery('');
                        setDropdownOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-900 dark:text-white">
                        {c.name}
                        {c.admin1 ? `, ${c.admin1}` : ''}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.country}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLocate}
            aria-label="Use my current location"
            title="Use my current location"
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 min-h-[36px] shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="hidden lg:inline">GPS</span>
          </button>

          {gpsStatus && (
            <span className="hidden xl:inline text-[11px] text-amber-700 dark:text-amber-300 whitespace-nowrap">
              {gpsStatus}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <label htmlFor="lang-select" className="sr-only">
            Language
          </label>
          <select
            id="lang-select"
            value={profile.language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 min-h-[34px] focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            <option value="en">EN</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
          </select>

          <button
            type="button"
            onClick={onToggleSimpleMode}
            aria-pressed={simpleMode}
            aria-label={t.simpleMode}
            title={t.simpleMode}
            className={`md:hidden inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium min-h-[34px] ${
              simpleMode
                ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simple</span>
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={largeText}
            aria-label={t.largeText}
            title={t.largeText}
            className={`hidden sm:inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium min-h-[34px] ${
              largeText
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <TypeIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-pressed={highContrast}
            aria-label={t.highContrast}
            title={t.highContrast}
            className={`hidden sm:inline-flex items-center justify-center rounded-md border px-2 py-1.5 text-xs font-medium min-h-[34px] min-w-[34px] ${
              highContrast
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            title={t.darkMode}
            className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-2 py-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors min-h-[34px] min-w-[34px]"
          >
            {darkMode ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            aria-label={t.setupBtn}
            title={t.setupBtn}
            className="md:hidden inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-2 py-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 min-h-[34px] min-w-[34px]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <div className="hidden lg:block">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* Row 2: Pipeline Header + Amber Segmented Switchers (Hidden on mobile Today view so AcePlace layout owns mobile Today) */}
      <div
        className={`px-4 sm:px-6 py-2.5 flex-wrap items-center justify-between gap-3 ${
          activeTab === 'today' && !simpleMode ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {pageTitle}
          </h1>

          {activeTab === 'today' && !simpleMode && (
            <div
              role="group"
              aria-label="Daily plan layout"
              className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => onChangePlanLayout('board')}
                aria-pressed={planLayout === 'board'}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium min-h-[28px] transition-colors ${
                  planLayout === 'board'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                Board
              </button>
              <button
                type="button"
                onClick={() => onChangePlanLayout('list')}
                aria-pressed={planLayout === 'list'}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium min-h-[28px] transition-colors ${
                  planLayout === 'list'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                List
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSetup}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="font-medium text-slate-800 dark:text-slate-100">
              {profile.area ? `${profile.area}, ${profile.city}` : profile.city}
            </span>
            <span className="text-slate-400">·</span>
            <span>{profile.name} ({members.length})</span>
            {profile.budgetLevel === 'low' && (
              <>
                <span className="text-slate-400">·</span>
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {t.equityBadge}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Right Segmented Toolbar (Warm Amber Active Borders like Reference Screenshot) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefreshPlan}
            disabled={planLoading}
            aria-label={t.refreshAiPlan}
            title={t.refreshAiPlan}
            className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 min-h-[34px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${planLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          {/* Family vs Personal Segmented Control */}
          <div
            role="group"
            aria-label="Plan scope"
            className="inline-flex items-center rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onSelectMemberPlan('family')}
              className={`px-3 py-1.5 text-xs font-medium min-h-[32px] transition-colors ${
                selectedMemberId === 'family'
                  ? 'ring-1 ring-inset ring-amber-400 bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Family
            </button>
            {members.slice(0, 2).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMemberPlan(m.id)}
                className={`px-2.5 py-1.5 text-xs font-medium border-l border-slate-200 dark:border-slate-700 min-h-[32px] transition-colors whitespace-nowrap ${
                  selectedMemberId === m.id
                    ? 'ring-1 ring-inset ring-amber-400 bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>

          {/* AQI Scale Segmented Control */}
          <div
            role="group"
            aria-label="AQI scale"
            className="inline-flex items-center rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onChangeAqiScale('india_cpcb')}
              className={`px-2.5 py-1.5 text-xs font-medium min-h-[32px] transition-colors ${
                displayScale === 'india_cpcb'
                  ? 'ring-1 ring-inset ring-amber-400 bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              India NAQI
            </button>
            <button
              type="button"
              onClick={() => onChangeAqiScale('us_aqi')}
              className={`px-2.5 py-1.5 text-xs font-medium border-l border-slate-200 dark:border-slate-700 min-h-[32px] transition-colors ${
                displayScale === 'us_aqi'
                  ? 'ring-1 ring-inset ring-amber-400 bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              US AQI
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenShareCard}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 whitespace-nowrap min-h-[34px]"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Air Card</span>
          </button>
        </div>
      </div>
    </header>
  );
};
