import React, { useState } from 'react';
import { CheckCircle2, Fan, Shield } from 'lucide-react';
import indoorAirSanctuaryImg from '../assets/images/indoor_air_sanctuary_1795676338499.jpg';
import type { AirQualitySnapshot, HouseholdProfile } from '../types/cleanbreath.ts';
import { MythLibrarySection } from './MythLibrarySection.tsx';

interface HomeMasksViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
  onResetFilterReminder: () => void;
  onResetMaskReminder: () => void;
}

export const HomeMasksView: React.FC<HomeMasksViewProps> = ({
  profile,
  aqi,
  onResetFilterReminder,
  onResetMaskReminder,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<'bedroom' | 'kitchen' | 'kids'>('bedroom');
  const [roomSqFt, setRoomSqFt] = useState(160);
  const currentAqi = aqi?.current.aqi ?? 190;
  const bestStart = aqi?.bestWindow.startHour ?? '13:00';
  const bestEnd = aqi?.bestWindow.endHour ?? '15:00';

  // Recommended CADR in m3/hr for 4.8 ACH at 9ft ceiling (~0.32 * sqFt)
  const recommendedCadrM3h = Math.round(roomSqFt * 1.35);

  const maskRecommendation =
    currentAqi > 200
      ? 'N95 / FFP2 respirator strictly recommended for all outdoor travel.'
      : currentAqi > 100
        ? 'N95 / FFP2 recommended for kids, elderly, asthma, and roadside commutes.'
        : 'Optional mask; standard N95 useful only near heavy construction or traffic.';

  return (
    <div className="space-y-6">
      {/* Live Ventilation Timing Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch rounded-lg border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="lg:col-span-7 p-6 flex flex-col justify-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Live Ventilation Window · Based on {profile.city} AQI ({currentAqi})
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white text-balance">
            Open windows only between {bestStart} and {bestEnd} today
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Keep {profile.windowsCount} exterior windows latched during morning and night smog peaks.
            Cross-ventilate briefly for 20 minutes during the midday dip (avg AQI ~{aqi?.bestWindow.avgAqi ?? 145}) to clear stale indoor CO2.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                HEPA Filter Status
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                  {profile.filterLastChangedDays} days since clean
                </span>
                <button
                  type="button"
                  onClick={onResetFilterReminder}
                  className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300 min-h-[32px]"
                >
                  Mark cleaned
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                N95 Mask Rotation
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                  {profile.maskLastReplacedDays} days in use
                </span>
                <button
                  type="button"
                  onClick={onResetMaskReminder}
                  className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300 min-h-[32px]"
                >
                  Swapped fresh
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 dark:bg-slate-800">
          <img
            src={indoorAirSanctuaryImg}
            alt="Serene living room with indoor snake plants, sealed windows, and clean air purifiers"
            referrerPolicy="no-referrer"
            className="h-56 lg:h-full w-full object-cover"
          />
        </div>
      </section>

      {/* Room-by-Room Guide + Purifier Sizing */}
      <section aria-labelledby="room-guide-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="room-guide-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Room-by-Room Clean Air Guide
            </h2>

            <div className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'bedroom', label: 'Bedroom' },
                  { id: 'kitchen', label: 'Kitchen' },
                  { id: 'kids', label: "Kids' Room" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRoom(tab.id)}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap min-h-[32px] ${
                    selectedRoom === tab.id
                      ? 'border border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:bg-amber-950/60 dark:text-amber-200'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {selectedRoom === 'bedroom' && (
            <ul className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Create a Clean-Sleep Sanctuary:</strong> You spend 7–8 hours breathing bedroom air. Keep the bedroom door closed at night and seal under-door drafts with a rolled cotton towel.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Wet Dusting Only:</strong> Avoid dry broom sweeping or feather dusters; wipe shelves with a damp microfiber cloth so fine dust does not stay suspended.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Skip Incense & Coils Indoors:</strong> Mosquito coils, agarbatti, and scented candles raise indoor PM2.5 above outdoor winter smog; use window nets instead.
                </span>
              </li>
            </ul>
          )}

          {selectedRoom === 'kitchen' && (
            <ul className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Always Run Chimney / Exhaust During Tadka:</strong> High-heat oil frying emits ultrafine particles; run exhaust 5 minutes before and 10 minutes after cooking.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Cover Pots & Use Induction Where Possible:</strong> Lids cut steam and oil aerosols by half. Current household fuel: <strong className="uppercase">{profile.cookingFuel}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Isolate Kitchen Door:</strong> Close the door to bedrooms during frying so cooking smoke stays confined near the exhaust window.
                </span>
              </li>
            </ul>
          )}

          {selectedRoom === 'kids' && (
            <ul className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Wash Plush Toys & Heavy Curtains Weekly:</strong> Fabrics trap outdoor soot and allergens that stir up during bedtime play.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Purifier Placement:</strong> Place HEPA or DIY box-fan filter at least 30 cm away from walls and never behind thick curtains.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Honest Note on Indoor Plants:</strong> Snake plants and areca palms look calming and trap slight leaf dust when wiped, but you would need dozens per room to match a fan filter for PM2.5.
                </span>
              </li>
            </ul>
          )}
        </div>

        {/* Low-Cost DIY Hacks + Purifier Sizing */}
        <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center gap-2">
            <Fan className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              DIY Box-Fan Filter & Purifier Sizing
            </h2>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Low-Cost Corsi-Rosenthal / Box-Fan Hack (~₹1,500 / $20 total)
            </p>
            <p>
              1. Take a standard square box fan or 16-inch table fan.
              <br />
              2. Tape a MERV-13 / HEPA replacement filter sheet tightly to the air-intake back side (check airflow arrow).
              <br />
              3. Run on low-medium speed in a closed bedroom—cuts PM2.5 up to 45–60% at 1/5th the price of commercial purifiers.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="room-sqft-range" className="font-medium text-slate-700 dark:text-slate-300">
                Room Size Calculator: <strong className="font-mono">{roomSqFt} sq ft</strong>
              </label>
              <span className="font-mono font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                Target CADR ≥ {recommendedCadrM3h} m³/hr
              </span>
            </div>
            <input
              id="room-sqft-range"
              type="range"
              min={80}
              max={450}
              step={10}
              value={roomSqFt}
              onChange={(e) => setRoomSqFt(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Sized for ~4.8 air changes per hour (ACH) during heavy winter smog. Always prefer True HEPA H13 without ionizer mode.
            </p>
          </div>
        </div>
      </section>

      {/* Mask & Protection Advisor */}
      <section aria-labelledby="mask-advisor-heading" className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="mask-advisor-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Mask & Protection Advisor
            </h2>
          </div>
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Today ({currentAqi} AQI): {maskRecommendation}
          </p>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Mask Type</th>
                <th className="py-2.5 pr-4 font-medium">PM2.5 Filtration</th>
                <th className="py-2.5 pr-4 font-medium">Best For AQI</th>
                <th className="py-2.5 font-medium">Kids & Elderly Fit Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <td className="py-3 pr-4 font-semibold">N95 / KN95 / FFP2</td>
                <td className="py-3 pr-4 font-mono tabular-nums text-teal-700 dark:text-teal-300">≥ 94–95%</td>
                <td className="py-3 pr-4 font-mono tabular-nums">101+ (Essential &gt;150)</td>
                <td className="py-3 text-xs">
                  Use dedicated <strong>kids-size KN95/KF94</strong> for ages 4–12. Avoid exhalation valves if someone has a viral cough. For elders with COPD, choose breathable cup-style FFP2.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">3-Ply Surgical Mask</td>
                <td className="py-3 pr-4 font-mono tabular-nums text-amber-700 dark:text-amber-300">~40–60% (side gaps)</td>
                <td className="py-3 pr-4 font-mono tabular-nums">51–120 (Light dust)</td>
                <td className="py-3 text-xs">
                  Does not seal around cheeks against fine PM2.5 winter smog. Only useful briefly if an N95 is unavailable.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold">Cloth / Dupatta / Scarf</td>
                <td className="py-3 pr-4 font-mono tabular-nums text-rose-700 dark:text-rose-300">&lt; 15% for PM2.5</td>
                <td className="py-3 pr-4 font-mono tabular-nums">Coarse road dust only</td>
                <td className="py-3 text-xs">
                  Blocks visible soot/dust but lets microscopic PM2.5 pass right through. Pair with low-AQI walk timing instead.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">1. Pinch Nose Bridge</p>
            <p className="mt-1">Press the metal wire firmly along your nose so glasses do not fog.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">2. Seal Check</p>
            <p className="mt-1">Inhale sharply—the mask should pull slightly inward with zero cheek leaks.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">3. Never Wash N95s</p>
            <p className="mt-1">Water destroys the electrostatic filter layer; air-dry in paper bags for ~30–40 hrs reuse.</p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">4. Safe Under-2 Rule</p>
            <p className="mt-1">Never put tight masks on children under 2 years old; keep them indoors or use covered strollers.</p>
          </div>
        </div>
      </section>

      <MythLibrarySection />
    </div>
  );
};
