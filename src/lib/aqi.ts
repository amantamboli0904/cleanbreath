import {
  AQI_CACHE_KEY_V2,
  makeCoordKey,
  recordSnapshotToHistory,
} from './aqiHistory.ts';
import type {
  AirQualitySnapshot,
  AqiScaleMode,
  ConfidenceLevel,
  HouseholdProfile,
  HourlyForecastPoint,
} from '../types/cleanbreath.ts';

export interface AqiCategoryInfo {
  label: string;
  shortLabel: string;
  plainMeaning: string;
  sensitiveGuidance: string;
  colorHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  ringColorClass: string;
}

export interface CpcbBreakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

const PM25_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
];

const PM10_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 431, cHigh: 700, iLow: 401, iHigh: 500 },
];

const NO2_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 81, cHigh: 180, iLow: 101, iHigh: 200 },
  { cLow: 181, cHigh: 280, iLow: 201, iHigh: 300 },
  { cLow: 281, cHigh: 400, iLow: 301, iHigh: 400 },
  { cLow: 401, cHigh: 600, iLow: 401, iHigh: 500 },
];

const SO2_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 81, cHigh: 380, iLow: 101, iHigh: 200 },
  { cLow: 381, cHigh: 800, iLow: 201, iHigh: 300 },
  { cLow: 801, cHigh: 1600, iLow: 301, iHigh: 400 },
  { cLow: 1601, cHigh: 2400, iLow: 401, iHigh: 500 },
];

const O3_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 168, iLow: 101, iHigh: 200 },
  { cLow: 169, cHigh: 208, iLow: 201, iHigh: 300 },
  { cLow: 209, cHigh: 748, iLow: 301, iHigh: 400 },
  { cLow: 749, cHigh: 1000, iLow: 401, iHigh: 500 },
];

// CO in mg/m3 (Open-Meteo returns ug/m3, so divide by 1000 before calling)
const CO_MG_CPCB_BREAKPOINTS: CpcbBreakpoint[] = [
  { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
  { cLow: 1.1, cHigh: 2.0, iLow: 51, iHigh: 100 },
  { cLow: 2.1, cHigh: 10.0, iLow: 101, iHigh: 200 },
  { cLow: 10.1, cHigh: 17.0, iLow: 201, iHigh: 300 },
  { cLow: 17.1, cHigh: 34.0, iLow: 301, iHigh: 400 },
  { cLow: 34.1, cHigh: 60.0, iLow: 401, iHigh: 500 },
];

function computeSubIndex(value: number, breakpoints: CpcbBreakpoint[]): number {
  const safeVal = Math.max(0, value);
  for (let idx = 0; idx < breakpoints.length; idx++) {
    const bp = breakpoints[idx];
    if (safeVal <= bp.cHigh || idx === breakpoints.length - 1) {
      const clamped = Math.min(safeVal, bp.cHigh);
      const ratio = (clamped - bp.cLow) / Math.max(0.001, bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  return 0;
}

export function calculateIndianAqi(pollutants: {
  pm25: number;
  pm10: number;
  no2?: number;
  so2?: number;
  o3?: number;
  coUgM3?: number;
}): {
  aqi: number;
  dominantPollutant: string;
  subIndices: Record<string, number>;
} {
  const coMg = (pollutants.coUgM3 ?? 400) / 1000;
  const subIndices: Record<string, number> = {
    'PM2.5': computeSubIndex(pollutants.pm25, PM25_CPCB_BREAKPOINTS),
    PM10: computeSubIndex(pollutants.pm10, PM10_CPCB_BREAKPOINTS),
    NO2: computeSubIndex(pollutants.no2 ?? 0, NO2_CPCB_BREAKPOINTS),
    SO2: computeSubIndex(pollutants.so2 ?? 0, SO2_CPCB_BREAKPOINTS),
    O3: computeSubIndex(pollutants.o3 ?? 0, O3_CPCB_BREAKPOINTS),
    CO: computeSubIndex(coMg, CO_MG_CPCB_BREAKPOINTS),
  };

  let maxAqi = 0;
  let dominantPollutant = 'PM2.5';
  for (const [key, val] of Object.entries(subIndices)) {
    if (val > maxAqi) {
      maxAqi = val;
      dominantPollutant = key;
    }
  }

  return {
    aqi: maxAqi,
    dominantPollutant,
    subIndices,
  };
}

export function isCoordinatesInIndia(lat: number, lon: number, country?: string): boolean {
  if (country && country.toLowerCase().includes('india')) return true;
  return lat >= 6.5 && lat <= 37.5 && lon >= 68.0 && lon <= 97.5;
}

export function getDisplayAqi(
  snapshot: AirQualitySnapshot,
  preference: 'auto' | AqiScaleMode
): { value: number; scale: AqiScaleMode; scaleLabel: string } {
  const scale: AqiScaleMode =
    preference === 'auto'
      ? snapshot.isIndianLocation
        ? 'india_cpcb'
        : 'us_aqi'
      : preference;

  return scale === 'india_cpcb'
    ? { value: snapshot.current.indianAqi, scale, scaleLabel: 'India NAQI (CPCB)' }
    : { value: snapshot.current.usAqi, scale, scaleLabel: 'US AQI' };
}

export function getAqiCategory(
  aqi: number,
  hasSensitiveMembers = true,
  scale: AqiScaleMode = 'india_cpcb'
): AqiCategoryInfo {
  if (scale === 'india_cpcb') {
    if (aqi <= 50) {
      return {
        label: 'Good',
        shortLabel: 'Good',
        plainMeaning: 'Clean air with minimal health impact. Safe for outdoor play.',
        sensitiveGuidance: 'Normal outdoor activity is safe for everyone.',
        colorHex: '#16A34A',
        badgeBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
        badgeTextClass: 'text-emerald-700 dark:text-emerald-300',
        ringColorClass: 'stroke-emerald-600',
      };
    }
    if (aqi <= 100) {
      return {
        label: 'Satisfactory',
        shortLabel: 'Satisfactory',
        plainMeaning: 'Acceptable air; mild breathing discomfort possible for very sensitive people.',
        sensitiveGuidance: hasSensitiveMembers
          ? 'Kids and asthma patients should prefer midday hours for active sports.'
          : 'Comfortable for most outdoor routines.',
        colorHex: '#65A30D',
        badgeBgClass: 'bg-lime-50 dark:bg-lime-950/60',
        badgeTextClass: 'text-lime-700 dark:text-lime-300',
        ringColorClass: 'stroke-lime-600',
      };
    }
    if (aqi <= 200) {
      return {
        label: 'Moderate',
        shortLabel: 'Moderate',
        plainMeaning: 'Unhealthy for kids, elderly, and people with asthma or heart conditions.',
        sensitiveGuidance: 'Limit heavy outdoor exertion; wear N95/FFP2 on dusty main roads.',
        colorHex: '#CA8A04',
        badgeBgClass: 'bg-amber-50 dark:bg-amber-950/60',
        badgeTextClass: 'text-amber-700 dark:text-amber-300',
        ringColorClass: 'stroke-amber-500',
      };
    }
    if (aqi <= 300) {
      return {
        label: 'Poor',
        shortLabel: 'Poor',
        plainMeaning: 'Breathing discomfort on prolonged exposure; keep outdoor trips brief.',
        sensitiveGuidance: 'Move kids and elders indoors; open windows only during the midday dip.',
        colorHex: '#EA580C',
        badgeBgClass: 'bg-orange-50 dark:bg-orange-950/60',
        badgeTextClass: 'text-orange-700 dark:text-orange-300',
        ringColorClass: 'stroke-orange-500',
      };
    }
    if (aqi <= 400) {
      return {
        label: 'Very Poor',
        shortLabel: 'Very Poor',
        plainMeaning: 'Heavy winter smog; respiratory irritation likely for everyone outdoors.',
        sensitiveGuidance: 'Keep kids and asthma/heart patients indoors with sealed windows and N95 outside.',
        colorHex: '#DC2626',
        badgeBgClass: 'bg-red-50 dark:bg-red-950/60',
        badgeTextClass: 'text-red-700 dark:text-red-300',
        ringColorClass: 'stroke-red-600',
      };
    }
    return {
      label: 'Severe',
      shortLabel: 'Severe',
      plainMeaning: 'Severe smog alert — stay indoors with sealed windows and clean indoor air.',
      sensitiveGuidance: 'Avoid all non-essential outdoor exposure; keep rescue inhalers close.',
      colorHex: '#881337',
      badgeBgClass: 'bg-rose-100 dark:bg-rose-950/70',
      badgeTextClass: 'text-rose-800 dark:text-rose-200',
      ringColorClass: 'stroke-rose-800',
    };
  }

  // US AQI scale
  if (aqi <= 50) {
    return {
      label: 'Good',
      shortLabel: 'Good',
      plainMeaning: 'Air is clean and safe for outdoor play and walks.',
      sensitiveGuidance: 'Normal outdoor activity is safe for everyone.',
      colorHex: '#16A34A',
      badgeBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
      badgeTextClass: 'text-emerald-700 dark:text-emerald-300',
      ringColorClass: 'stroke-emerald-600',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate',
      shortLabel: 'Moderate',
      plainMeaning: 'Acceptable air; sensitive kids or asthma patients should pace heavy exertion.',
      sensitiveGuidance: hasSensitiveMembers
        ? 'Prefer midday hours for active outdoor play; watch for mild cough.'
        : 'Generally comfortable for most outdoor routines.',
      colorHex: '#CA8A04',
      badgeBgClass: 'bg-amber-50 dark:bg-amber-950/60',
      badgeTextClass: 'text-amber-700 dark:text-amber-300',
      ringColorClass: 'stroke-amber-500',
    };
  }
  if (aqi <= 150) {
    return {
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive',
      plainMeaning: 'Unhealthy for kids, elderly, and people with asthma or heart conditions.',
      sensitiveGuidance: 'Keep vigorous play indoors; use N95/FFP2 masks during peak commute.',
      colorHex: '#EA580C',
      badgeBgClass: 'bg-orange-50 dark:bg-orange-950/60',
      badgeTextClass: 'text-orange-700 dark:text-orange-300',
      ringColorClass: 'stroke-orange-500',
    };
  }
  if (aqi <= 200) {
    return {
      label: 'Unhealthy',
      shortLabel: 'Unhealthy',
      plainMeaning: 'Everyone may feel throat or eye irritation; keep outdoor trips brief.',
      sensitiveGuidance: 'Move kids and elderly routines indoors; ventilate only in the midday dip.',
      colorHex: '#DC2626',
      badgeBgClass: 'bg-red-50 dark:bg-red-950/60',
      badgeTextClass: 'text-red-700 dark:text-red-300',
      ringColorClass: 'stroke-red-600',
    };
  }
  if (aqi <= 300) {
    return {
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      plainMeaning: 'Heavy winter smog; keep windows sealed outside the midday window.',
      sensitiveGuidance: 'High exposure risk for kids, elderly, and asthma; wear fitted N95 outdoors.',
      colorHex: '#9333EA',
      badgeBgClass: 'bg-purple-50 dark:bg-purple-950/60',
      badgeTextClass: 'text-purple-700 dark:text-purple-300',
      ringColorClass: 'stroke-purple-600',
    };
  }
  return {
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    plainMeaning: 'Severe smog alert — stay indoors with sealed windows and clean indoor air.',
    sensitiveGuidance: 'Avoid all non-essential outdoor exposure; keep rescue inhalers accessible.',
    colorHex: '#881337',
    badgeBgClass: 'bg-rose-100 dark:bg-rose-950/70',
    badgeTextClass: 'text-rose-800 dark:text-rose-200',
    ringColorClass: 'stroke-rose-800',
  };
}

export function formatFreshnessStamp(updatedAtIso: string, nowMs = Date.now()): string {
  const diffMin = Math.max(0, Math.round((nowMs - new Date(updatedAtIso).getTime()) / 60000));
  if (diffMin < 1) return 'Updated just now';
  if (diffMin === 1) return 'Updated 1 minute ago';
  if (diffMin < 60) return `Updated ${diffMin} minutes ago`;
  const hrs = Math.round(diffMin / 60);
  return hrs === 1 ? 'Updated 1 hour ago' : `Updated ${hrs} hours ago`;
}

export function computeBestAndWorstWindows(hourly: HourlyForecastPoint[]): {
  bestWindow: AirQualitySnapshot['bestWindow'];
  worstWindow: AirQualitySnapshot['worstWindow'];
} {
  if (hourly.length < 2) {
    return {
      bestWindow: {
        startHour: '13:00',
        endHour: '15:00',
        avgAqi: hourly[0]?.aqi ?? 160,
        reason: 'Warmest midday dispersion window.',
      },
      worstWindow: {
        startHour: '07:00',
        endHour: '09:00',
        avgAqi: hourly[0]?.aqi ?? 240,
        reason: 'Morning inversion and peak traffic.',
      },
    };
  }

  let bestIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;
  let worstIdx = 0;
  let worstAvg = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < hourly.length - 1; i++) {
    const avg = (hourly[i].aqi + hourly[i + 1].aqi) / 2;
    const hourNum = Number.parseInt(hourly[i].hourLabel.split(':')[0] || '12', 10);
    const isDaytime = hourNum >= 9 && hourNum <= 17;

    if (isDaytime && avg < bestAvg) {
      bestAvg = avg;
      bestIdx = i;
    }
    if (avg > worstAvg) {
      worstAvg = avg;
      worstIdx = i;
    }
  }

  if (!Number.isFinite(bestAvg)) {
    for (let i = 0; i < hourly.length - 1; i++) {
      const avg = (hourly[i].aqi + hourly[i + 1].aqi) / 2;
      if (avg < bestAvg) {
        bestAvg = avg;
        bestIdx = i;
      }
    }
  }

  const endBestLabel = hourly[Math.min(bestIdx + 2, hourly.length - 1)].hourLabel;
  const endWorstLabel = hourly[Math.min(worstIdx + 2, hourly.length - 1)].hourLabel;

  return {
    bestWindow: {
      startHour: hourly[bestIdx].hourLabel,
      endHour: endBestLabel,
      avgAqi: Math.round(bestAvg),
      reason:
        hourly[bestIdx].windKmh >= 8
          ? 'Higher afternoon breeze helps disperse trapped smog.'
          : 'Daytime warming lifts the low morning smog layer.',
    },
    worstWindow: {
      startHour: hourly[worstIdx].hourLabel,
      endHour: endWorstLabel,
      avgAqi: Math.round(worstAvg),
      reason: 'Cool air traps exhaust and dust near ground level.',
    },
  };
}

export function buildFallbackAirQuality(
  locationLabel: string,
  lat: number,
  lon: number,
  options?: { city?: string; state?: string; country?: string; errorNotice?: string }
): AirQualitySnapshot {
  const isIndia = isCoordinatesInIndia(lat, lon, options?.country);
  const isNorthIndiaSmogBelt = lat >= 25 && lat <= 32 && lon >= 73 && lon <= 85;
  const basePm25 = isNorthIndiaSmogBelt ? 112 : isIndia ? 58 : 34;
  const now = new Date();
  const hourly: HourlyForecastPoint[] = [];

  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getTime() + i * 3600 * 1000);
    const hr = d.getHours();
    let pmDelta = 0;
    if (hr >= 6 && hr <= 9) pmDelta = 26;
    else if (hr >= 12 && hr <= 15) pmDelta = -34;
    else if (hr >= 19 && hr <= 23) pmDelta = 32;
    else if (hr >= 0 && hr <= 4) pmDelta = 18;

    const pm25 = Math.max(12, Math.round(basePm25 + pmDelta));
    const pm10 = Math.round(pm25 * 1.55);
    const no2 = Math.round(28 + (pmDelta > 0 ? pmDelta * 0.4 : 0));
    const so2 = Math.round(12 + (pmDelta > 0 ? pmDelta * 0.12 : 0));
    const o3 = hr >= 12 && hr <= 16 ? 58 : 26;
    const co = Math.round(750 + (pmDelta > 0 ? pmDelta * 12 : 0));

    const cpcb = calculateIndianAqi({ pm25, pm10, no2, so2, o3, coUgM3: co });
    const usAqi = Math.max(25, Math.round(pm25 * 1.72));
    const euAqi = Math.max(18, Math.round(usAqi * 0.65));
    const mainAqi = isIndia ? cpcb.aqi : usAqi;

    const tempC = hr >= 12 && hr <= 16 ? 23 : hr >= 6 && hr <= 9 ? 14 : 17;
    const humidity = hr >= 12 && hr <= 16 ? 44 : 72;
    const windKmh = hr >= 12 && hr <= 16 ? 11 : 4;

    hourly.push({
      timeIso: d.toISOString(),
      hourLabel: `${String(hr).padStart(2, '0')}:00`,
      hourIndex: i,
      aqi: mainAqi,
      usAqi,
      indianAqi: cpcb.aqi,
      euAqi,
      pm25,
      pm10,
      no2,
      so2,
      o3,
      co,
      tempC,
      humidity,
      windKmh,
    });
  }

  const { bestWindow, worstWindow } = computeBestAndWorstWindows(hourly);
  const current = hourly[0];
  const currentCpcb = calculateIndianAqi({
    pm25: current.pm25,
    pm10: current.pm10,
    no2: current.no2,
    so2: current.so2,
    o3: current.o3,
    coUgM3: current.co,
  });

  return {
    locationLabel,
    city: options?.city ?? locationLabel.split(',')[0].trim(),
    state: options?.state,
    country: options?.country ?? (isIndia ? 'India' : undefined),
    isIndianLocation: isIndia,
    lat,
    lon,
    updatedAt: now.toISOString(),
    isCachedFallback: true,
    errorNotice: options?.errorNotice,
    confidence: 'Low' as ConfidenceLevel,
    confidenceReason: 'Offline modelled winter-smog fallback; not a street-level sensor.',
    current: {
      aqi: current.aqi,
      usAqi: current.usAqi,
      indianAqi: current.indianAqi,
      euAqi: current.euAqi,
      dominantPollutant: currentCpcb.dominantPollutant,
      pm25: current.pm25,
      pm10: current.pm10,
      no2: current.no2,
      so2: current.so2,
      o3: current.o3,
      co: current.co,
      tempC: current.tempC,
      humidity: current.humidity,
      windKmh: current.windKmh,
    },
    hourly,
    bestWindow,
    worstWindow,
  };
}

const CACHE_TTL_MS = 15 * 60 * 1000;

export function getCachedAirQuality(
  lat: number,
  lon: number,
  ignoreTtl = false
): AirQualitySnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AQI_CACHE_KEY_V2);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, AirQualitySnapshot>;
    const key = makeCoordKey(lat, lon);
    const entry = map[key];
    if (!entry) return null;

    const ageMs = Date.now() - new Date(entry.updatedAt).getTime();
    if (!ignoreTtl && ageMs > CACHE_TTL_MS) {
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

function saveCachedAirQuality(snapshot: AirQualitySnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(AQI_CACHE_KEY_V2);
    const map = raw ? (JSON.parse(raw) as Record<string, AirQualitySnapshot>) : {};
    map[makeCoordKey(snapshot.lat, snapshot.lon)] = snapshot;
    const keys = Object.keys(map);
    if (keys.length > 10) {
      delete map[keys[0]];
    }
    window.localStorage.setItem(AQI_CACHE_KEY_V2, JSON.stringify(map));
    recordSnapshotToHistory(snapshot);
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchLiveAirQuality(
  locationLabel: string,
  lat: number,
  lon: number,
  options?: {
    city?: string;
    state?: string;
    country?: string;
    forceRefresh?: boolean;
  }
): Promise<AirQualitySnapshot> {
  if (!options?.forceRefresh) {
    const freshCache = getCachedAirQuality(lat, lon, false);
    if (freshCache) {
      return freshCache;
    }
  }

  const isIndia = isCoordinatesInIndia(lat, lon, options?.country);
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&hourly=us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide&forecast_days=2&timezone=auto`;
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&forecast_days=2&timezone=auto`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const [aqRes, weatherRes] = await Promise.all([
      fetch(aqUrl, { signal: controller.signal }),
      fetch(weatherUrl, { signal: controller.signal }),
    ]);
    clearTimeout(timer);

    if (!aqRes.ok) {
      throw new Error(`Open-Meteo AQI HTTP ${aqRes.status}`);
    }

    const aqData = await aqRes.json();
    const weatherData = weatherRes.ok ? await weatherRes.json() : null;

    const times: string[] = aqData?.hourly?.time ?? [];
    const nowMs = Date.now();
    let startIdx = times.findIndex((t) => new Date(t).getTime() >= nowMs - 3600 * 1000);
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyForecastPoint[] = [];
    for (let offset = 0; offset < 24 && startIdx + offset < times.length; offset++) {
      const idx = startIdx + offset;
      const t = times[idx];
      const d = new Date(t);
      const hr = d.getHours();
      const pm25 = Math.round((aqData?.hourly?.pm2_5?.[idx] ?? aqData?.current?.pm2_5 ?? 45) * 10) / 10;
      const pm10 = Math.round((aqData?.hourly?.pm10?.[idx] ?? aqData?.current?.pm10 ?? 75) * 10) / 10;
      const no2 = Math.round((aqData?.hourly?.nitrogen_dioxide?.[idx] ?? aqData?.current?.nitrogen_dioxide ?? 24) * 10) / 10;
      const so2 = Math.round((aqData?.hourly?.sulphur_dioxide?.[idx] ?? aqData?.current?.sulphur_dioxide ?? 10) * 10) / 10;
      const o3 = Math.round((aqData?.hourly?.ozone?.[idx] ?? aqData?.current?.ozone ?? 40) * 10) / 10;
      const co = Math.round(aqData?.hourly?.carbon_monoxide?.[idx] ?? aqData?.current?.carbon_monoxide ?? 450);
      const usAqi = Math.round(aqData?.hourly?.us_aqi?.[idx] ?? aqData?.current?.us_aqi ?? 120);
      const euAqi = Math.round(aqData?.hourly?.european_aqi?.[idx] ?? aqData?.current?.european_aqi ?? 65);
      const indianAqi = calculateIndianAqi({ pm25, pm10, no2, so2, o3, coUgM3: co }).aqi;

      hourly.push({
        timeIso: t,
        hourLabel: `${String(hr).padStart(2, '0')}:00`,
        hourIndex: offset,
        aqi: isIndia ? indianAqi : usAqi,
        usAqi,
        indianAqi,
        euAqi,
        pm25,
        pm10,
        no2,
        so2,
        o3,
        co,
        tempC: Math.round(weatherData?.hourly?.temperature_2m?.[idx] ?? weatherData?.current?.temperature_2m ?? 18),
        humidity: Math.round(weatherData?.hourly?.relative_humidity_2m?.[idx] ?? weatherData?.current?.relative_humidity_2m ?? 55),
        windKmh: Math.round(weatherData?.hourly?.wind_speed_10m?.[idx] ?? weatherData?.current?.wind_speed_10m ?? 7),
      });
    }

    const curPm25 = Math.round((aqData?.current?.pm2_5 ?? hourly[0]?.pm25 ?? 45) * 10) / 10;
    const curPm10 = Math.round((aqData?.current?.pm10 ?? hourly[0]?.pm10 ?? 75) * 10) / 10;
    const curNo2 = Math.round((aqData?.current?.nitrogen_dioxide ?? hourly[0]?.no2 ?? 24) * 10) / 10;
    const curSo2 = Math.round((aqData?.current?.sulphur_dioxide ?? hourly[0]?.so2 ?? 10) * 10) / 10;
    const curO3 = Math.round((aqData?.current?.ozone ?? hourly[0]?.o3 ?? 40) * 10) / 10;
    const curCo = Math.round(aqData?.current?.carbon_monoxide ?? hourly[0]?.co ?? 450);
    const curUsAqi = Math.round(aqData?.current?.us_aqi ?? hourly[0]?.usAqi ?? 120);
    const curEuAqi = Math.round(aqData?.current?.european_aqi ?? hourly[0]?.euAqi ?? 65);
    const curCpcb = calculateIndianAqi({
      pm25: curPm25,
      pm10: curPm10,
      no2: curNo2,
      so2: curSo2,
      o3: curO3,
      coUgM3: curCo,
    });

    const { bestWindow, worstWindow } = computeBestAndWorstWindows(hourly);
    const snapshot: AirQualitySnapshot = {
      locationLabel,
      city: options?.city ?? locationLabel.split(',')[0].trim(),
      state: options?.state,
      country: options?.country ?? (isIndia ? 'India' : undefined),
      isIndianLocation: isIndia,
      lat,
      lon,
      updatedAt: new Date().toISOString(),
      isCachedFallback: false,
      confidence: 'Medium',
      confidenceReason: 'Modelled regional estimate from Open-Meteo (4–11 km grid), not a street-level sensor.',
      current: {
        aqi: isIndia ? curCpcb.aqi : curUsAqi,
        usAqi: curUsAqi,
        indianAqi: curCpcb.aqi,
        euAqi: curEuAqi,
        dominantPollutant: curCpcb.dominantPollutant,
        pm25: curPm25,
        pm10: curPm10,
        no2: curNo2,
        so2: curSo2,
        o3: curO3,
        co: curCo,
        tempC: Math.round(weatherData?.current?.temperature_2m ?? hourly[0]?.tempC ?? 18),
        humidity: Math.round(weatherData?.current?.relative_humidity_2m ?? hourly[0]?.humidity ?? 55),
        windKmh: Math.round(weatherData?.current?.wind_speed_10m ?? hourly[0]?.windKmh ?? 7),
      },
      hourly,
      bestWindow,
      worstWindow,
    };

    saveCachedAirQuality(snapshot);
    return snapshot;
  } catch {
    const stale = getCachedAirQuality(lat, lon, true);
    if (stale) {
      return {
        ...stale,
        isCachedFallback: true,
        confidence: 'Low',
        errorNotice: 'Live refresh failed — showing your last saved air quality reading.',
      };
    }
    return buildFallbackAirQuality(locationLabel, lat, lon, {
      ...options,
      errorNotice: 'Live air quality service unreachable — showing offline modelled estimate.',
    });
  }
}

export interface CitySearchResult {
  name: string;
  admin1?: string;
  country?: string;
  lat: number;
  lon: number;
}

export const PRESET_CITIES: CitySearchResult[] = [
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', lat: 28.6139, lon: 77.209 },
  { name: 'Gurugram', admin1: 'Haryana', country: 'India', lat: 28.4595, lon: 77.0266 },
  { name: 'Noida', admin1: 'Uttar Pradesh', country: 'India', lat: 28.5355, lon: 77.391 },
  { name: 'Pune', admin1: 'Maharashtra', country: 'India', lat: 18.5204, lon: 73.8567 },
  { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', lat: 19.076, lon: 72.8777 },
  { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', lat: 12.9716, lon: 77.5946 },
  { name: 'Jaipur', admin1: 'Rajasthan', country: 'India', lat: 26.9124, lon: 75.7873 },
  { name: 'Chandigarh', admin1: 'Chandigarh', country: 'India', lat: 30.7333, lon: 76.7794 },
  { name: 'Dehradun', admin1: 'Uttarakhand', country: 'India', lat: 30.3165, lon: 78.0322 },
  { name: 'Shimla', admin1: 'Himachal Pradesh', country: 'India', lat: 31.1048, lon: 77.1734 },
  { name: 'Hyderabad', admin1: 'Telangana', country: 'India', lat: 17.385, lon: 78.4867 },
  { name: 'Chennai', admin1: 'Tamil Nadu', country: 'India', lat: 13.0827, lon: 80.2707 },
  { name: 'London', admin1: 'England', country: 'United Kingdom', lat: 51.5072, lon: -0.1276 },
];

export async function searchCities(
  query: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ results: CitySearchResult[]; errorNotice: string | null }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { results: PRESET_CITIES.slice(0, 6), errorNotice: null };
  }

  try {
    const res = await fetchImpl(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`
    );
    if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
    const data = await res.json();
    const results = (data?.results ?? []) as Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
    if (results.length === 0) {
      return {
        results: PRESET_CITIES.filter((c) =>
          c.name.toLowerCase().includes(trimmed.toLowerCase())
        ),
        errorNotice: null,
      };
    }
    return {
      results: results.map((r) => ({
        name: r.name,
        admin1: r.admin1,
        country: r.country,
        lat: r.latitude,
        lon: r.longitude,
      })),
      errorNotice: null,
    };
  } catch {
    const localMatches = PRESET_CITIES.filter((c) =>
      c.name.toLowerCase().includes(trimmed.toLowerCase())
    );
    return {
      results: localMatches,
      errorNotice: 'City search API unavailable — showing offline city matches.',
    };
  }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface NearbyCleanCity {
  name: string;
  state?: string;
  country?: string;
  distanceKm: number;
  aqi: number;
  lat: number;
  lon: number;
}

export async function fetchNearbyCleanerCities(
  currentCity: string,
  lat: number,
  lon: number,
  currentDisplayAqi: number,
  scalePreference: 'auto' | AqiScaleMode
): Promise<NearbyCleanCity[]> {
  const candidates = PRESET_CITIES.filter(
    (c) => c.name.toLowerCase() !== currentCity.toLowerCase()
  )
    .map((c) => ({
      ...c,
      distanceKm: Math.round(haversineKm(lat, lon, c.lat, c.lon)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 5);

  const snapshots = await Promise.all(
    candidates.map((c) =>
      fetchLiveAirQuality(`${c.name}`, c.lat, c.lon, {
        city: c.name,
        state: c.admin1,
        country: c.country,
      })
    )
  );

  const enriched: NearbyCleanCity[] = candidates.map((c, idx) => {
    const snap = snapshots[idx];
    const disp = getDisplayAqi(snap, scalePreference);
    return {
      name: c.name,
      state: c.admin1,
      country: c.country,
      distanceKm: c.distanceKm,
      aqi: disp.value,
      lat: c.lat,
      lon: c.lon,
    };
  });

  const cleaner = enriched.filter((c) => c.aqi < currentDisplayAqi).sort((a, b) => a.aqi - b.aqi);
  return (cleaner.length >= 3 ? cleaner : enriched.sort((a, b) => a.aqi - b.aqi)).slice(0, 3);
}

export function buildCityComparisonSentence(
  items: Array<{ city: string; aqi: number }>
): string {
  if (items.length < 2) return 'Add at least 2 cities to compare air quality side by side.';
  const sorted = [...items].sort((a, b) => a.aqi - b.aqi);
  const cleanest = sorted[0];
  const highest = sorted[sorted.length - 1];
  if (cleanest.aqi <= 0) return `${cleanest.city} has the cleanest air today.`;
  const ratio = Math.round((highest.aqi / cleanest.aqi) * 10) / 10;
  if (ratio <= 1.15) {
    return `${cleanest.city} (${cleanest.aqi}) and ${highest.city} (${highest.aqi}) have similar air quality today.`;
  }
  return `${cleanest.city} is ${ratio}x cleaner than ${highest.city} today (${cleanest.aqi} vs ${highest.aqi}).`;
}

export function checkSmogThresholdAlert(
  aqi: AirQualitySnapshot,
  profile: HouseholdProfile
): {
  triggered: boolean;
  peakAqi: number;
  peakHour: string;
  threshold: number;
} {
  const hasHighRisk =
    profile.conditions.length > 0 || profile.kids > 0 || profile.elderly > 0;
  const effectiveThreshold = Math.min(
    profile.aqiAlertThreshold,
    hasHighRisk ? profile.aqiAlertThreshold : profile.aqiAlertThreshold + 25
  );
  let peakAqi = aqi.current.aqi;
  let peakHour = aqi.hourly[0]?.hourLabel ?? 'Now';

  for (const h of aqi.hourly.slice(0, 12)) {
    if (h.aqi > peakAqi) {
      peakAqi = h.aqi;
      peakHour = h.hourLabel;
    }
  }

  return {
    triggered: peakAqi >= effectiveThreshold,
    peakAqi,
    peakHour,
    threshold: effectiveThreshold,
  };
}
