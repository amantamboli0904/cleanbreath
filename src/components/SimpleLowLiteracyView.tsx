import React, { useState } from 'react';
import { Clock, Home, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { getAqiCategory, getDisplayAqi } from '../lib/aqi.ts';
import type {
  AirQualitySnapshot,
  DailyPlan,
  HouseholdProfile,
} from '../types/cleanbreath.ts';

interface SimpleLowLiteracyViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
  plan: DailyPlan | null;
  onExitSimpleMode: () => void;
}

const SIMPLE_COPY = {
  en: {
    airToday: 'Air Today',
    maskOutside: 'Mask Outside',
    maskYes: 'Wear N95 Mask',
    maskOptional: 'Optional Mask',
    staySafe: 'Stay Safe',
    stayIndoors: 'Stay Indoors',
    openWindows: 'Open Windows',
    topAction: 'Main Action',
    listen: 'Listen Now',
    stop: 'Stop Audio',
    fullView: 'Full Dashboard',
  },
  hi: {
    airToday: 'आज की हवा',
    maskOutside: 'बाहर मास्क',
    maskYes: 'N95 मास्क पहनें',
    maskOptional: 'ज़रूरत पर मास्क',
    staySafe: 'सुरक्षा नियम',
    stayIndoors: 'अंदर रहें',
    openWindows: 'खिड़की खोलें',
    topAction: 'मुख्य काम',
    listen: 'आवाज़ सुनें',
    stop: 'रोकें',
    fullView: 'पूरा डैशबोर्ड',
  },
  mr: {
    airToday: 'आजची हवा',
    maskOutside: 'बाहेर मास्क',
    maskYes: 'N95 मास्क लावा',
    maskOptional: 'आवश्यकतेनुसार मास्क',
    staySafe: 'सुरक्षा सूचना',
    stayIndoors: 'घरात राहा',
    openWindows: 'खिडकी उघडा',
    topAction: 'मुख्य कृती',
    listen: 'ऐका',
    stop: 'थांबवा',
    fullView: 'संपूर्ण डॅशबोर्ड',
  },
};

export const SimpleLowLiteracyView: React.FC<SimpleLowLiteracyViewProps> = ({
  profile,
  aqi,
  plan,
  onExitSimpleMode,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const copy = SIMPLE_COPY[profile.language] ?? SIMPLE_COPY.en;

  const display = aqi
    ? getDisplayAqi(aqi, profile.aqiScalePreference)
    : { value: 190, scale: 'india_cpcb' as const, scaleLabel: 'India NAQI' };
  const category = getAqiCategory(display.value, true, display.scale);
  const topAction = plan?.actions[0];
  const maskRequired = display.value >= 120;

  const spokenScript = `${profile.city}. ${copy.airToday}: ${display.value}, ${category.label}. ${
    maskRequired ? copy.maskYes : copy.maskOptional
  }. ${copy.openWindows}: ${aqi?.bestWindow.startHour ?? '13:00'} to ${aqi?.bestWindow.endHour ?? '15:00'}. ${
    topAction ? `${copy.topAction}: ${topAction.action}` : ''
  }`;

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(spokenScript);
    u.lang =
      profile.language === 'hi'
        ? 'hi-IN'
        : profile.language === 'mr'
          ? 'mr-IN'
          : 'en-IN';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  return (
    <section
      aria-label="Simple low-literacy daily card"
      className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
            {aqi?.city ?? profile.city}
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {copy.airToday}: <span className="font-mono tabular-nums">{display.value}</span>
          </h1>
          <p className="text-base font-semibold mt-1" style={{ color: category.colorHex }}>
            {category.label}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleSpeak}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-base font-bold text-white hover:bg-teal-700 min-h-[52px]"
        >
          {speaking ? (
            <>
              <VolumeX className="w-6 h-6" aria-hidden="true" />
              {copy.stop}
            </>
          ) : (
            <>
              <Volume2 className="w-6 h-6" aria-hidden="true" />
              {copy.listen}
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950">
          <Shield
            className={`w-12 h-12 mx-auto ${
              maskRequired ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
            }`}
            aria-hidden="true"
          />
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.maskOutside}
          </p>
          <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            {maskRequired ? copy.maskYes : copy.maskOptional}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950">
          <Home className="w-12 h-12 mx-auto text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.staySafe}
          </p>
          <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            {display.value >= 150 ? copy.stayIndoors : category.shortLabel}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950">
          <Clock className="w-12 h-12 mx-auto text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.openWindows}
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {aqi?.bestWindow.startHour ?? '13:00'}–{aqi?.bestWindow.endHour ?? '15:00'}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 dark:border-teal-900 dark:bg-teal-950/30">
        <div className="flex items-center gap-2 text-teal-800 dark:text-teal-200">
          <Wind className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold">{copy.topAction}</p>
        </div>
        <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-white leading-snug">
          {topAction?.title ?? category.plainMeaning}
        </p>
        <p className="mt-1 text-base text-slate-700 dark:text-slate-200">
          {topAction?.action ?? category.sensitiveGuidance}
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onExitSimpleMode}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 min-h-[44px]"
        >
          {copy.fullView}
        </button>
      </div>
    </section>
  );
};
