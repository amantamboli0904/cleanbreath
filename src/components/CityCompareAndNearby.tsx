import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Compass, Plus, Search, Star } from 'lucide-react';
import {
  buildCityComparisonSentence,
  fetchLiveAirQuality,
  fetchNearbyCleanerCities,
  getDisplayAqi,
  searchCities,
  type CitySearchResult,
  type NearbyCleanCity,
} from '../lib/aqi.ts';
import type {
  AirQualitySnapshot,
  AqiScaleMode,
  SavedCity,
} from '../types/cleanbreath.ts';

interface CityCompareAndNearbyProps {
  currentSnapshot: AirQualitySnapshot;
  scalePreference: 'auto' | AqiScaleMode;
  savedCities: SavedCity[];
  onSwitchCity: (city: SavedCity) => void;
  onToggleFavorite: (cityId: string) => void;
}

export const CityCompareAndNearby: React.FC<CityCompareAndNearbyProps> = ({
  currentSnapshot,
  scalePreference,
  savedCities,
  onSwitchCity,
  onToggleFavorite,
}) => {
  const [extraCompareCities, setExtraCompareCities] = useState<SavedCity[]>([]);
  const comparePool = useMemo(() => {
    const map = new Map<string, SavedCity>();
    for (const c of savedCities) map.set(c.id, c);
    for (const c of extraCompareCities) {
      if (!map.has(c.id)) map.set(c.id, c);
    }
    return Array.from(map.values());
  }, [savedCities, extraCompareCities]);

  const [compareIds, setCompareIds] = useState<string[]>(() =>
    savedCities.slice(0, 3).map((c) => c.id)
  );
  const [compareSnapshots, setCompareSnapshots] = useState<
    Array<{ id: string; city: string; aqi: number; pm25: number }>
  >([]);
  const [compareLoading, setCompareLoading] = useState(false);

  const [compareQuery, setCompareQuery] = useState('');
  const [compareResults, setCompareResults] = useState<CitySearchResult[]>([]);
  const [compareSearching, setCompareSearching] = useState(false);

  const [nearbyCities, setNearbyCities] = useState<NearbyCleanCity[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const currentDisplay = getDisplayAqi(currentSnapshot, scalePreference);

  // Ensure new savedCities are included if fewer than 2 cities selected
  useEffect(() => {
    setCompareIds((prev) => {
      const valid = prev.filter((id) => comparePool.some((c) => c.id === id));
      if (valid.length === 0 && comparePool.length > 0) {
        return comparePool.slice(0, 3).map((c) => c.id);
      }
      if (valid.length < 2 && comparePool.length >= 2) {
        const additions = comparePool
          .map((c) => c.id)
          .filter((id) => !valid.includes(id))
          .slice(0, 3 - valid.length);
        return [...valid, ...additions];
      }
      return valid;
    });
  }, [comparePool]);

  useEffect(() => {
    const trimmed = compareQuery.trim();
    if (trimmed.length < 2) {
      setCompareResults([]);
      setCompareSearching(false);
      return;
    }
    let active = true;
    setCompareSearching(true);
    const timer = setTimeout(async () => {
      const { results } = await searchCities(trimmed);
      if (!active) return;
      setCompareResults(results);
      setCompareSearching(false);
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [compareQuery]);

  useEffect(() => {
    let active = true;
    const selectedCities = compareIds
      .map((id) => comparePool.find((c) => c.id === id))
      .filter((c): c is SavedCity => Boolean(c))
      .slice(0, 3);

    if (selectedCities.length === 0) {
      setCompareSnapshots([]);
      return;
    }

    setCompareLoading(true);
    Promise.all(
      selectedCities.map(async (c) => {
        const snap = await fetchLiveAirQuality(c.name, c.lat, c.lon, {
          city: c.name,
          state: c.state,
          country: c.country,
        });
        const disp = getDisplayAqi(snap, scalePreference);
        return {
          id: c.id,
          city: c.name,
          aqi: disp.value,
          pm25: snap.current.pm25,
        };
      })
    )
      .then((rows) => {
        if (active) setCompareSnapshots(rows);
      })
      .finally(() => {
        if (active) setCompareLoading(false);
      });

    return () => {
      active = false;
    };
  }, [compareIds, comparePool, scalePreference]);

  useEffect(() => {
    let active = true;
    setNearbyLoading(true);
    fetchNearbyCleanerCities(
      currentSnapshot.city,
      currentSnapshot.lat,
      currentSnapshot.lon,
      currentDisplay.value,
      scalePreference
    )
      .then((list) => {
        if (active) setNearbyCities(list);
      })
      .finally(() => {
        if (active) setNearbyLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    currentSnapshot.city,
    currentSnapshot.lat,
    currentSnapshot.lon,
    currentDisplay.value,
    scalePreference,
  ]);

  const comparisonSentence = useMemo(
    () => buildCityComparisonSentence(compareSnapshots),
    [compareSnapshots]
  );

  const toggleCompareCity = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleAddCompareCity = (res: CitySearchResult) => {
    const id = `cmp-${res.name.toLowerCase().replace(/\s+/g, '-')}-${res.lat.toFixed(2)}`;
    const cityObj: SavedCity = {
      id,
      name: res.name,
      state: res.admin1,
      country: res.country,
      lat: res.lat,
      lon: res.lon,
      isFavorite: false,
    };
    setExtraCompareCities((prev) => {
      if (prev.some((c) => c.id === id)) return prev;
      return [...prev, cityObj].slice(-4);
    });
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev;
      return prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id];
    });
    setCompareQuery('');
    setCompareResults([]);
  };

  return (
    <section
      aria-labelledby="city-compare-heading"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Compare up to 3 cities */}
      <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="city-compare-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Compare Cities Side by Side (up to 3)
            </h2>
            <p className="mt-0.5 text-sm font-medium text-amber-700 dark:text-amber-300">
              {comparisonSentence}
            </p>
          </div>

          <div className="relative w-full sm:w-56">
            <label htmlFor="compare-city-search" className="sr-only">
              Add a city to compare
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="compare-city-search"
              type="text"
              value={compareQuery}
              onChange={(e) => setCompareQuery(e.target.value)}
              placeholder="Add city to compare..."
              className="w-full rounded-md border border-slate-300 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[34px]"
            />
            {(compareSearching || compareResults.length > 0) && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900 max-h-48 overflow-y-auto">
                {compareSearching ? (
                  <p className="px-3 py-2 text-xs text-slate-500">Searching...</p>
                ) : (
                  compareResults.map((r) => (
                    <button
                      key={`${r.name}-${r.lat}-${r.lon}`}
                      type="button"
                      onClick={() => handleAddCompareCity(r)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-900 dark:text-white truncate">
                        {r.name}
                        {r.admin1 ? `, ${r.admin1}` : ''}
                      </span>
                      <span className="text-[11px] text-amber-700 dark:text-amber-300 shrink-0">
                        + Compare
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {comparePool.slice(0, 6).map((city) => {
            const active = compareIds.includes(city.id);
            const isSaved = savedCities.some((s) => s.id === city.id);
            return (
              <div
                key={city.id}
                className={`inline-flex items-center rounded-md border text-xs ${
                  active
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleCompareCity(city.id)}
                  className="px-3 py-1.5 font-medium min-h-[32px]"
                >
                  {active ? '✓ ' : '+ '}
                  {city.name}
                </button>
                {isSaved && (
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(city.id)}
                    aria-label={
                      city.isFavorite
                        ? `Unstar ${city.name}`
                        : `Favorite ${city.name}`
                    }
                    className="pr-2 py-1.5 text-amber-500 hover:text-amber-600 min-h-[32px]"
                  >
                    <Star
                      className="w-3.5 h-3.5"
                      fill={city.isFavorite ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="h-52 w-full">
          {compareLoading && compareSnapshots.length === 0 ? (
            <div className="h-full w-full rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compareSnapshots}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="city" tick={{ fontSize: 12, fill: '#64748b' }} />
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
                <Bar
                  dataKey="aqi"
                  name={currentDisplay.scaleLabel}
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Cleanest Nearby Travel Hint */}
      <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Cleanest Nearby Cities
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          3 nearby larger cities with lower {currentDisplay.scaleLabel} if your household is planning weekend recovery travel.
        </p>

        {nearbyLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : nearbyCities.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Could not load live nearby comparison right now. Search any city above to compare air quality directly.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {nearbyCities.map((nc) => (
              <div
                key={nc.name}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {nc.name}
                    {nc.state ? `, ${nc.state}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    ~{nc.distanceKm} km away · {currentDisplay.scaleLabel} {nc.aqi}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onSwitchCity({
                      id: `c-${nc.name.toLowerCase().replace(/\s+/g, '-')}`,
                      name: nc.name,
                      state: nc.state,
                      country: nc.country,
                      lat: nc.lat,
                      lon: nc.lon,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-slate-700 dark:text-amber-300 dark:hover:bg-amber-950/40 min-h-[34px]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Switch
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
