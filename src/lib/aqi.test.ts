import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCityComparisonSentence,
  buildFallbackAirQuality,
  calculateIndianAqi,
  checkSmogThresholdAlert,
  formatFreshnessStamp,
  getAqiCategory,
  getDisplayAqi,
  searchCities,
} from './aqi.ts';
import { DEFAULT_HOUSEHOLD_PROFILE } from './defaults.ts';

test('getAqiCategory classifies US AQI and India CPCB bands properly', () => {
  assert.equal(getAqiCategory(35, true, 'us_aqi').label, 'Good');
  assert.equal(getAqiCategory(85, true, 'us_aqi').label, 'Moderate');
  assert.equal(getAqiCategory(135, true, 'us_aqi').label, 'Unhealthy for Sensitive Groups');
  assert.equal(getAqiCategory(175, true, 'us_aqi').label, 'Unhealthy');
  assert.equal(getAqiCategory(260, true, 'us_aqi').label, 'Very Unhealthy');
  assert.equal(getAqiCategory(340, true, 'us_aqi').label, 'Hazardous');

  assert.equal(getAqiCategory(40, true, 'india_cpcb').label, 'Good');
  assert.equal(getAqiCategory(85, true, 'india_cpcb').label, 'Satisfactory');
  assert.equal(getAqiCategory(160, true, 'india_cpcb').label, 'Moderate');
  assert.equal(getAqiCategory(250, true, 'india_cpcb').label, 'Poor');
  assert.equal(getAqiCategory(340, true, 'india_cpcb').label, 'Very Poor');
  assert.equal(getAqiCategory(430, true, 'india_cpcb').label, 'Severe');
});

test('calculateIndianAqi computes CPCB NAQI sub-indices and dominant pollutant', () => {
  const res = calculateIndianAqi({
    pm25: 105,
    pm10: 150,
    no2: 35,
    so2: 12,
    o3: 30,
    coUgM3: 600,
  });
  assert.ok(res.aqi >= 201 && res.aqi <= 300, `Expected Poor band NAQI, got ${res.aqi}`);
  assert.equal(res.dominantPollutant, 'PM2.5');
});

test('getDisplayAqi defaults Indian coordinates to CPCB NAQI and toggles to US AQI', () => {
  const delhi = buildFallbackAirQuality('New Delhi', 28.6139, 77.209, {
    city: 'New Delhi',
    country: 'India',
  });
  const autoRes = getDisplayAqi(delhi, 'auto');
  assert.equal(autoRes.scale, 'india_cpcb');
  assert.equal(autoRes.value, delhi.current.indianAqi);

  const usRes = getDisplayAqi(delhi, 'us_aqi');
  assert.equal(usRes.scale, 'us_aqi');
  assert.equal(usRes.value, delhi.current.usAqi);
});

test('computeBestAndWorstWindows identifies daytime minimum and peak smog hours', () => {
  const snapshot = buildFallbackAirQuality('New Delhi', 28.61, 77.21);
  assert.ok(snapshot.hourly.length === 24);
  assert.ok(snapshot.bestWindow.avgAqi < snapshot.worstWindow.avgAqi);
});

test('checkSmogThresholdAlert triggers when forecast peak exceeds household threshold', () => {
  const snapshot = buildFallbackAirQuality('New Delhi', 28.61, 77.21);
  const alertLow = checkSmogThresholdAlert(snapshot, {
    ...DEFAULT_HOUSEHOLD_PROFILE,
    aqiAlertThreshold: 120,
  });
  assert.equal(alertLow.triggered, true);

  const alertHigh = checkSmogThresholdAlert(snapshot, {
    ...DEFAULT_HOUSEHOLD_PROFILE,
    aqiAlertThreshold: 490,
  });
  assert.equal(alertHigh.triggered, false);
});

test('searchCities handles mocked Open-Meteo geocoding success and API failure gracefully', async () => {
  const okMockFetch = (async () =>
    new Response(
      JSON.stringify({
        results: [
          {
            name: 'Patna',
            admin1: 'Bihar',
            country: 'India',
            latitude: 25.5941,
            longitude: 85.1376,
          },
        ],
      }),
      { status: 200 }
    )) as unknown as typeof fetch;

  const okRes = await searchCities('Patna', okMockFetch);
  assert.equal(okRes.errorNotice, null);
  assert.equal(okRes.results[0].name, 'Patna');
  assert.equal(okRes.results[0].admin1, 'Bihar');

  const failMockFetch = (async () => {
    throw new Error('Network down');
  }) as unknown as typeof fetch;

  const failRes = await searchCities('Pune', failMockFetch);
  assert.ok(failRes.errorNotice && failRes.errorNotice.includes('offline'));
  assert.ok(failRes.results.some((c) => c.name === 'Pune'));
});

test('buildCityComparisonSentence and formatFreshnessStamp produce plain language summaries', () => {
  const sentence = buildCityComparisonSentence([
    { city: 'Pune', aqi: 75 },
    { city: 'Delhi', aqi: 300 },
  ]);
  assert.ok(sentence.includes('Pune is 4x cleaner than Delhi'));

  const now = Date.now();
  assert.equal(formatFreshnessStamp(new Date(now - 12 * 60000).toISOString(), now), 'Updated 12 minutes ago');
});
