import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFallbackAirQuality } from './aqi.ts';
import {
  buildSevenDayHistorySummary,
  makeCoordKey,
  mergeSnapshotIntoHistoryMap,
  toLocalDateKey,
  type DailyCachedAqiRecord,
} from './aqiHistory.ts';

function makeSnapshotForDay(
  lat: number,
  lon: number,
  isoDate: string,
  indianAqi: number,
  usAqi: number,
  pm25: number
) {
  const base = buildFallbackAirQuality('New Delhi', lat, lon, { city: 'New Delhi', country: 'India' });
  return {
    ...base,
    isCachedFallback: false,
    updatedAt: isoDate,
    current: {
      ...base.current,
      aqi: indianAqi,
      indianAqi,
      usAqi,
      pm25,
    },
  };
}

test('mergeSnapshotIntoHistoryMap aggregates same-day readings and ignores duplicate timestamps', () => {
  const lat = 28.6139;
  const lon = 77.209;
  const snap1 = makeSnapshotForDay(lat, lon, '2026-11-30T08:00:00.000Z', 200, 150, 80);
  const snap2 = makeSnapshotForDay(lat, lon, '2026-11-30T14:00:00.000Z', 240, 170, 100);

  let map: Record<string, DailyCachedAqiRecord[]> = {};
  map = mergeSnapshotIntoHistoryMap(map, snap1);
  // Duplicate timestamp should not double-count
  map = mergeSnapshotIntoHistoryMap(map, snap1);

  const key = makeCoordKey(lat, lon);
  assert.equal(map[key].length, 1);
  assert.equal(map[key][0].samplesCount, 1);
  assert.equal(map[key][0].indianAqi, 200);

  map = mergeSnapshotIntoHistoryMap(map, snap2);
  assert.equal(map[key].length, 1);
  assert.equal(map[key][0].samplesCount, 2);
  assert.equal(map[key][0].indianAqi, 220);
  assert.equal(map[key][0].usAqi, 160);
  assert.equal(map[key][0].pm25, 90);
});

test('buildSevenDayHistorySummary fills missing days cleanly and switches between India NAQI and US AQI', () => {
  const lat = 28.6139;
  const lon = 77.209;
  const now = new Date(2026, 10, 30, 12, 0, 0); // Nov 30, 2026 local
  const todayKey = toLocalDateKey(now);
  const twoDaysAgoKey = toLocalDateKey(new Date(2026, 10, 28, 12, 0, 0));
  const coordKey = makeCoordKey(lat, lon);

  const historyMap: Record<string, DailyCachedAqiRecord[]> = {
    [coordKey]: [
      {
        dateKey: twoDaysAgoKey,
        coordKey,
        city: 'New Delhi',
        indianAqi: 260,
        usAqi: 185,
        pm25: 108,
        samplesCount: 2,
        updatedAt: '2026-11-28T10:00:00.000Z',
      },
    ],
  };

  // Today's snapshot only in cachedSnapshotsMap (not yet in historyMap)
  const todaySnap = makeSnapshotForDay(lat, lon, new Date(2026, 10, 30, 9, 0, 0).toISOString(), 180, 130, 62);
  const cachedSnapshotsMap = { [coordKey]: todaySnap };

  const indiaSummary = buildSevenDayHistorySummary({
    lat,
    lon,
    scale: 'india_cpcb',
    historyMap,
    cachedSnapshotsMap,
    nowMs: now.getTime(),
  });

  assert.equal(indiaSummary.days.length, 7);
  assert.equal(indiaSummary.recordedDaysCount, 2);
  assert.equal(indiaSummary.averageAqi, 220);
  assert.equal(indiaSummary.peakAqi, 260);
  assert.equal(indiaSummary.lowestAqi, 180);
  assert.equal(indiaSummary.days[6].dateKey, todayKey);
  assert.equal(indiaSummary.days[6].shortLabel, 'Today');
  assert.equal(indiaSummary.days[6].aqi, 180);
  assert.equal(indiaSummary.days[0].hasData, false);
  assert.equal(indiaSummary.days[0].aqi, null);

  const usSummary = buildSevenDayHistorySummary({
    lat,
    lon,
    scale: 'us_aqi',
    historyMap,
    cachedSnapshotsMap,
    nowMs: now.getTime(),
  });

  assert.equal(usSummary.days[6].aqi, 130);
  assert.equal(usSummary.peakAqi, 185);
});
