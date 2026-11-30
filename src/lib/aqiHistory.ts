import type { AirQualitySnapshot, AqiScaleMode } from '../types/cleanbreath.ts';

export const AQI_CACHE_KEY_V2 = 'cleanbreath_aqi_cache_v2';
export const AQI_HISTORY_KEY_V1 = 'cleanbreath_aqi_history_v1';

export interface DailyCachedAqiRecord {
  dateKey: string;
  coordKey: string;
  city: string;
  indianAqi: number;
  usAqi: number;
  pm25: number;
  samplesCount: number;
  updatedAt: string;
}

export interface SevenDayHistoryPoint {
  dateKey: string;
  shortLabel: string;
  fullDateLabel: string;
  aqi: number | null;
  indianAqi: number | null;
  usAqi: number | null;
  pm25: number | null;
  samplesCount: number;
  updatedAt: string | null;
  hasData: boolean;
}

export interface SevenDayHistorySummary {
  days: SevenDayHistoryPoint[];
  recordedDaysCount: number;
  averageAqi: number | null;
  peakAqi: number | null;
  lowestAqi: number | null;
  scale: AqiScaleMode;
}

export function makeCoordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLast7DateKeys(nowMs = Date.now()): Array<{
  dateKey: string;
  shortLabel: string;
  fullDateLabel: string;
}> {
  const anchor = new Date(nowMs);
  const result: Array<{ dateKey: string; shortLabel: string; fullDateLabel: string }> = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - offset);
    const dateKey = toLocalDateKey(d);
    const shortLabel =
      offset === 0
        ? 'Today'
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const fullDateLabel = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    result.push({ dateKey, shortLabel, fullDateLabel });
  }

  return result;
}

export function mergeSnapshotIntoHistoryMap(
  historyMap: Record<string, DailyCachedAqiRecord[]>,
  snapshot: AirQualitySnapshot
): Record<string, DailyCachedAqiRecord[]> {
  if (snapshot.isCachedFallback) return historyMap;
  const parsedDate = new Date(snapshot.updatedAt);
  if (Number.isNaN(parsedDate.getTime())) return historyMap;

  const coordKey = makeCoordKey(snapshot.lat, snapshot.lon);
  const dateKey = toLocalDateKey(parsedDate);
  const existingList = Array.isArray(historyMap[coordKey]) ? [...historyMap[coordKey]] : [];

  const existingIdx = existingList.findIndex((item) => item.dateKey === dateKey);
  if (existingIdx >= 0) {
    const prev = existingList[existingIdx];
    if (prev.updatedAt === snapshot.updatedAt) {
      return historyMap;
    }
    const nextSamples = prev.samplesCount + 1;
    existingList[existingIdx] = {
      ...prev,
      city: snapshot.city || prev.city,
      indianAqi: Math.round(
        (prev.indianAqi * prev.samplesCount + snapshot.current.indianAqi) / nextSamples
      ),
      usAqi: Math.round(
        (prev.usAqi * prev.samplesCount + snapshot.current.usAqi) / nextSamples
      ),
      pm25:
        Math.round(
          ((prev.pm25 * prev.samplesCount + snapshot.current.pm25) / nextSamples) * 10
        ) / 10,
      samplesCount: nextSamples,
      updatedAt: snapshot.updatedAt,
    };
  } else {
    existingList.push({
      dateKey,
      coordKey,
      city: snapshot.city,
      indianAqi: snapshot.current.indianAqi,
      usAqi: snapshot.current.usAqi,
      pm25: snapshot.current.pm25,
      samplesCount: 1,
      updatedAt: snapshot.updatedAt,
    });
  }

  // Keep up to the 14 most recent recorded calendar days per city
  const trimmed = existingList
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-14);

  const nextMap = { ...historyMap, [coordKey]: trimmed };
  const coordKeys = Object.keys(nextMap);
  if (coordKeys.length > 15) {
    delete nextMap[coordKeys[0]];
  }
  return nextMap;
}

export function recordSnapshotToHistory(snapshot: AirQualitySnapshot): void {
  if (typeof window === 'undefined' || snapshot.isCachedFallback) return;
  try {
    const raw = window.localStorage.getItem(AQI_HISTORY_KEY_V1);
    const parsed = raw ? (JSON.parse(raw) as Record<string, DailyCachedAqiRecord[]>) : {};
    const updated = mergeSnapshotIntoHistoryMap(parsed, snapshot);
    window.localStorage.setItem(AQI_HISTORY_KEY_V1, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

function parseCoordKey(key: string): { lat: number; lon: number } | null {
  const parts = key.split(',');
  if (parts.length !== 2) return null;
  const lat = Number.parseFloat(parts[0]);
  const lon = Number.parseFloat(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

function isNearbyCoordKey(key: string, targetLat: number, targetLon: number): boolean {
  const parsed = parseCoordKey(key);
  if (!parsed) return false;
  return Math.abs(parsed.lat - targetLat) < 0.15 && Math.abs(parsed.lon - targetLon) < 0.15;
}

export function buildSevenDayHistorySummary(params: {
  lat: number;
  lon: number;
  scale: AqiScaleMode;
  historyMap: Record<string, DailyCachedAqiRecord[]>;
  cachedSnapshotsMap?: Record<string, AirQualitySnapshot>;
  nowMs?: number;
}): SevenDayHistorySummary {
  const { lat, lon, scale, historyMap, cachedSnapshotsMap = {}, nowMs = Date.now() } = params;
  const targetCoordKey = makeCoordKey(lat, lon);
  const byDate = new Map<string, DailyCachedAqiRecord>();

  // 1. Collect matching records from dedicated rolling history cache
  const exactRecords = historyMap[targetCoordKey] ?? [];
  for (const rec of exactRecords) {
    byDate.set(rec.dateKey, rec);
  }

  if (byDate.size === 0) {
    for (const [key, records] of Object.entries(historyMap)) {
      if (isNearbyCoordKey(key, lat, lon)) {
        for (const rec of records) {
          if (!byDate.has(rec.dateKey)) {
            byDate.set(rec.dateKey, rec);
          }
        }
      }
    }
  }

  // 2. Backfill from cached live snapshots map if a day's snapshot exists there
  for (const [key, snap] of Object.entries(cachedSnapshotsMap)) {
    if (!snap || typeof snap.updatedAt !== 'string') continue;
    const matches = key === targetCoordKey || isNearbyCoordKey(key, lat, lon);
    if (!matches) continue;
    const dt = new Date(snap.updatedAt);
    if (Number.isNaN(dt.getTime())) continue;
    const dateKey = toLocalDateKey(dt);
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, {
        dateKey,
        coordKey: makeCoordKey(snap.lat, snap.lon),
        city: snap.city,
        indianAqi: snap.current.indianAqi,
        usAqi: snap.current.usAqi,
        pm25: snap.current.pm25,
        samplesCount: 1,
        updatedAt: snap.updatedAt,
      });
    }
  }

  const windowDates = getLast7DateKeys(nowMs);
  const days: SevenDayHistoryPoint[] = windowDates.map(({ dateKey, shortLabel, fullDateLabel }) => {
    const rec = byDate.get(dateKey);
    if (!rec) {
      return {
        dateKey,
        shortLabel,
        fullDateLabel,
        aqi: null,
        indianAqi: null,
        usAqi: null,
        pm25: null,
        samplesCount: 0,
        updatedAt: null,
        hasData: false,
      };
    }

    const aqiVal = scale === 'india_cpcb' ? rec.indianAqi : rec.usAqi;
    return {
      dateKey,
      shortLabel,
      fullDateLabel,
      aqi: aqiVal,
      indianAqi: rec.indianAqi,
      usAqi: rec.usAqi,
      pm25: rec.pm25,
      samplesCount: rec.samplesCount,
      updatedAt: rec.updatedAt,
      hasData: true,
    };
  });

  const populated = days.filter((d): d is SevenDayHistoryPoint & { aqi: number } => d.hasData && d.aqi !== null);
  const recordedDaysCount = populated.length;
  const averageAqi =
    recordedDaysCount > 0
      ? Math.round(populated.reduce((sum, d) => sum + d.aqi, 0) / recordedDaysCount)
      : null;
  const peakAqi = recordedDaysCount > 0 ? Math.max(...populated.map((d) => d.aqi)) : null;
  const lowestAqi = recordedDaysCount > 0 ? Math.min(...populated.map((d) => d.aqi)) : null;

  return {
    days,
    recordedDaysCount,
    averageAqi,
    peakAqi,
    lowestAqi,
    scale,
  };
}

export function readSevenDayAqiHistory(
  lat: number,
  lon: number,
  scale: AqiScaleMode,
  nowMs = Date.now()
): SevenDayHistorySummary {
  if (typeof window === 'undefined') {
    return buildSevenDayHistorySummary({
      lat,
      lon,
      scale,
      historyMap: {},
      cachedSnapshotsMap: {},
      nowMs,
    });
  }

  let historyMap: Record<string, DailyCachedAqiRecord[]> = {};
  let cachedSnapshotsMap: Record<string, AirQualitySnapshot> = {};

  try {
    const rawHistory = window.localStorage.getItem(AQI_HISTORY_KEY_V1);
    if (rawHistory) {
      historyMap = JSON.parse(rawHistory) as Record<string, DailyCachedAqiRecord[]>;
    }
  } catch {
    historyMap = {};
  }

  try {
    const rawCache = window.localStorage.getItem(AQI_CACHE_KEY_V2);
    if (rawCache) {
      cachedSnapshotsMap = JSON.parse(rawCache) as Record<string, AirQualitySnapshot>;
    }
  } catch {
    cachedSnapshotsMap = {};
  }

  return buildSevenDayHistorySummary({
    lat,
    lon,
    scale,
    historyMap,
    cachedSnapshotsMap,
    nowMs,
  });
}
