import React, { useState } from 'react';
import { Check, LocateFixed, Search, X } from 'lucide-react';
import { PRESET_CITIES, searchCities, type CitySearchResult } from '../lib/aqi.ts';
import { buildMemberProfile } from '../lib/passport.ts';
import type {
  BudgetLevel,
  CommuteMode,
  CookingFuel,
  HealthCondition,
  HomeType,
  HouseholdMember,
  HouseholdProfile,
  LanguageCode,
} from '../types/cleanbreath.ts';

interface OnboardingWizardProps {
  initialProfile: HouseholdProfile;
  isFirstRun: boolean;
  onComplete: (profile: HouseholdProfile) => void;
  onClose?: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  isFirstRun,
  onComplete,
  onClose,
}) => {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<HouseholdProfile>(initialProfile);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CitySearchResult[]>(PRESET_CITIES.slice(0, 5));
  const [searchingCity, setSearchingCity] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string>('');

  const handleCitySearch = async (query: string) => {
    setCityQuery(query);
    setSearchingCity(true);
    const { results } = await searchCities(query);
    setCityResults(results);
    setSearchingCity(false);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Location detection not supported in this browser; pick a city below.');
      return;
    }
    setGeoStatus('Detecting your coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        setDraft((prev) => ({
          ...prev,
          lat,
          lon,
          city: 'Detected Location',
          area: `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        }));
        setGeoStatus('Coordinates detected. You can also enter a street/area name.');
      },
      () => {
        setGeoStatus('Location permission skipped; select your city below.');
      },
      { timeout: 6000 }
    );
  };

  const toggleCondition = (cond: HealthCondition) => {
    setDraft((prev) => {
      const exists = prev.conditions.includes(cond);
      return {
        ...prev,
        conditions: exists
          ? prev.conditions.filter((c) => c !== cond)
          : [...prev.conditions, cond],
      };
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
              Step {step} of 4 · Takes under 60 seconds
            </p>
            <h2
              id="onboarding-title"
              className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white"
            >
              Personalize CleanBreath for your home
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close setup wizard"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-4 grid grid-cols-4 gap-2" aria-hidden="true">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ob-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Household / Family Name
                </label>
                <input
                  id="ob-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="e.g., My Household"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
              <div>
                <label
                  htmlFor="ob-area"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Neighborhood / Area
                </label>
                <input
                  id="ob-area"
                  type="text"
                  value={draft.area}
                  onChange={(e) => setDraft({ ...draft, area: e.target.value })}
                  placeholder="e.g., Green Park, Sector 18"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="ob-city-search"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Search City (currently: <strong>{draft.city}</strong>)
                </label>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-300 min-h-[32px]"
                >
                  <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                  Auto-detect GPS
                </button>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" aria-hidden="true" />
                <input
                  id="ob-city-search"
                  type="text"
                  value={cityQuery}
                  onChange={(e) => handleCitySearch(e.target.value)}
                  placeholder="Type a city (e.g., Delhi, Mumbai, Pune, London)..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
              {geoStatus && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{geoStatus}</p>
              )}

              <div className="mt-2.5 flex flex-wrap gap-2">
                {searchingCity ? (
                  <span className="text-xs text-slate-500">Searching cities...</span>
                ) : (
                  cityResults.map((c) => {
                    const selected =
                      draft.city === c.name && Math.abs(draft.lat - c.lat) < 0.05;
                    return (
                      <button
                        key={`${c.name}-${c.lat}`}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            city: c.name,
                            state: c.admin1,
                            country: c.country,
                            lat: c.lat,
                            lon: c.lon,
                            currency: c.country === 'India' ? 'INR' : 'USD',
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
                          selected
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {c.name}
                        {c.admin1 ? `, ${c.admin1}` : ''}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'adults' as const, label: 'Adults', min: 1 },
                { key: 'kids' as const, label: 'Kids (<14)', min: 0 },
                { key: 'elderly' as const, label: 'Elderly (60+)', min: 0 },
              ].map((group) => (
                <div
                  key={group.key}
                  className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {group.label}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label={`Decrease ${group.label}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          [group.key]: Math.max(group.min, prev[group.key] - 1),
                        }))
                      }
                      className="h-9 w-9 rounded-lg border border-slate-200 text-base font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      -
                    </button>
                    <span className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      {draft[group.key]}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${group.label}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          [group.key]: Math.min(12, prev[group.key] + 1),
                        }))
                      }
                      className="h-9 w-9 rounded-lg border border-slate-200 text-base font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Any sensitive health needs in the household? (Used only to tailor smog thresholds)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'asthma', label: 'Asthma / Wheezing' },
                    { id: 'copd', label: 'COPD / Bronchitis' },
                    { id: 'heart', label: 'Heart / BP Condition' },
                    { id: 'pregnancy', label: 'Pregnancy' },
                  ] as const
                ).map((item) => {
                  const active = draft.conditions.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCondition(item.id)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors min-h-[44px] ${
                        active
                          ? 'border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <Check className="w-4 h-4 text-teal-600" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Home Type
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(['apartment', 'house'] as HomeType[]).map((ht) => (
                    <button
                      key={ht}
                      type="button"
                      onClick={() => setDraft({ ...draft, homeType: ht })}
                      className={`rounded-xl border py-2.5 text-sm font-medium capitalize min-h-[44px] ${
                        draft.homeType === ht
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {ht}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="ob-windows"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Exterior Windows Count
                </label>
                <input
                  id="ob-windows"
                  type="number"
                  min={1}
                  max={30}
                  value={draft.windowsCount}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      windowsCount: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Cooking Fuel
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'lpg', label: 'LPG Gas' },
                    { id: 'induction', label: 'Induction / Electric' },
                    { id: 'wood', label: 'Firewood' },
                    { id: 'biomass', label: 'Coal / Biomass' },
                  ] as Array<{ id: CookingFuel; label: string }>
                ).map((fuel) => (
                  <button
                    key={fuel.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, cookingFuel: fuel.id })}
                    className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-medium min-h-[44px] ${
                      draft.cookingFuel === fuel.id
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {fuel.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Do you own a HEPA air purifier?
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  If not, CleanBreath highlights free window sealing & DIY box-fan filters.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.hasPurifier}
                onClick={() => setDraft({ ...draft, hasPurifier: !draft.hasPurifier })}
                className={`rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] ${
                  draft.hasPurifier
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {draft.hasPurifier ? 'Yes' : 'No'}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ob-commute"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Daily Commute Mode
                </label>
                <select
                  id="ob-commute"
                  value={draft.commuteMode}
                  onChange={(e) =>
                    setDraft({ ...draft, commuteMode: e.target.value as CommuteMode })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                >
                  <option value="car">Car (Solo / Family)</option>
                  <option value="motorbike">Two-wheeler / Scooter</option>
                  <option value="bus">Public Bus / Auto</option>
                  <option value="metro">Metro / Train</option>
                  <option value="walk_cycle">Walk / Cycle</option>
                  <option value="wfh">Work / Study from Home</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ob-dist"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  One-Way Distance (km)
                </label>
                <input
                  id="ob-dist"
                  type="number"
                  min={0}
                  max={100}
                  value={draft.commuteDistanceKm}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      commuteDistanceKm: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Household Budget Level (Low unlocks Equity Mode — free/DIY solutions first)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as BudgetLevel[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setDraft({ ...draft, budgetLevel: b })}
                    className={`rounded-xl border py-2.5 text-sm font-medium capitalize min-h-[44px] ${
                      draft.budgetLevel === b
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {b === 'low' ? 'Low (Equity)' : b}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ob-lang"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Preferred Language
                </label>
                <select
                  id="ob-lang"
                  value={draft.language}
                  onChange={(e) =>
                    setDraft({ ...draft, language: e.target.value as LanguageCode })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="mr">मराठी (Marathi)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="ob-thresh"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Smog Alert AQI Threshold
                </label>
                <input
                  id="ob-thresh"
                  type="number"
                  min={50}
                  max={400}
                  step={10}
                  value={draft.aqiAlertThreshold}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aqiAlertThreshold: Math.max(50, Number(e.target.value) || 150),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
                />
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 min-h-[44px]"
            >
              Back
            </button>
          ) : onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 min-h-[40px]"
            >
              {isFirstRun ? 'Skip for now' : 'Cancel'}
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Saved locally
            </span>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors min-h-[44px]"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const syncedMembers: HouseholdMember[] = (() => {
                  const hasCustomMembers =
                    draft.members &&
                    draft.members.some((m) => m.id !== 'mem-primary');
                  if (hasCustomMembers) return draft.members;

                  const list: HouseholdMember[] = [
                    buildMemberProfile({
                      id: 'mem-primary',
                      name: 'Primary Adult',
                      ageBand: 'adult_18_59',
                      ageLabel: 'Adult',
                      conditions: draft.conditions,
                      routine: draft.commuteMode === 'wfh' ? 'home' : 'office',
                    }),
                  ];
                  if (draft.kids > 0) {
                    list.push(
                      buildMemberProfile({
                        id: 'mem-child-1',
                        name: draft.kids > 1 ? `Kids (${draft.kids})` : 'Child',
                        ageBand: 'child_6_12',
                        ageLabel: 'Under 14',
                        conditions: draft.conditions.includes('asthma') ? ['asthma'] : [],
                        routine: 'school',
                      })
                    );
                  }
                  if (draft.elderly > 0) {
                    list.push(
                      buildMemberProfile({
                        id: 'mem-elder-1',
                        name: draft.elderly > 1 ? `Elders (${draft.elderly})` : 'Senior Member',
                        ageBand: 'elderly_60_plus',
                        ageLabel: '60+',
                        conditions: draft.conditions,
                        routine: 'home',
                      })
                    );
                  }
                  return list;
                })();
                onComplete({ ...draft, members: syncedMembers });
              }}
              className="rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors min-h-[44px]"
            >
              Build My Daily Plan
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
