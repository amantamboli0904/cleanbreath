import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2, X } from 'lucide-react';
import { getAqiCategory, getDisplayAqi } from '../lib/aqi.ts';
import type {
  AirQualitySnapshot,
  DailyCardText,
  HouseholdProfile,
} from '../types/cleanbreath.ts';

interface DailyAirCardModalProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot;
  onClose: () => void;
}

export const DailyAirCardModal: React.FC<DailyAirCardModalProps> = ({
  profile,
  aqi,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cardText, setCardText] = useState<DailyCardText | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const display = getDisplayAqi(aqi, profile.aqiScalePreference);
  const category = getAqiCategory(display.value, true, display.scale);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/daily-card-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, aqi }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.card) {
          setCardText(data.card as DailyCardText);
        }
      })
      .catch(() => {
        if (!active) return;
        setCardText({
          headline: `${aqi.city} Air Check · AQI ${display.value}`,
          kidsEldersAdvice: category.sensitiveGuidance,
          bestWindowLine: `Best outdoor window: ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}`,
          whatsappForwardText: `CleanBreath ${aqi.city}: AQI ${display.value} (${category.label}). ${category.sensitiveGuidance} Open windows ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profile, aqi, display.value, category.label, category.sensitiveGuidance]);

  useEffect(() => {
    if (!cardText || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 900;
    canvas.height = 520;

    const grad = ctx.createLinearGradient(0, 0, 900, 520);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#115E59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 520);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(40, 40, 820, 440);

    ctx.fillStyle = '#99F6E4';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(`CLEANBREATH MORNING CARD · ${aqi.city.toUpperCase()}`, 72, 95);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 88px monospace';
    ctx.fillText(`${display.value}`, 72, 198);

    ctx.fillStyle = category.colorHex;
    ctx.font = '700 32px sans-serif';
    ctx.fillText(`${category.label} (${display.scaleLabel})`, 280, 172);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 21px sans-serif';
    ctx.fillText(
      `Dominant: ${aqi.current.dominantPollutant} · PM2.5 ${aqi.current.pm25} µg/m³`,
      280,
      208
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(cardText.bestWindowLine, 72, 286);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 21px sans-serif';
    const advice = cardText.kidsEldersAdvice.slice(0, 88);
    ctx.fillText(advice, 72, 338);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 18px sans-serif';
    ctx.fillText(
      `Confidence: ${aqi.confidence} (Modelled Open-Meteo data, not medical advice)`,
      72,
      430
    );

    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [cardText, aqi, display.value, display.scaleLabel, category.label, category.colorHex]);

  const handleCopyText = async () => {
    if (!cardText) return;
    try {
      await navigator.clipboard.writeText(cardText.whatsappForwardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!cardText || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: cardText.headline,
        text: cardText.whatsappForwardText,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `cleanbreath-${aqi.city.toLowerCase().replace(/\s+/g, '-')}-daily-card.png`;
    a.click();
  };

  const whatsappHref = cardText
    ? `https://wa.me/?text=${encodeURIComponent(cardText.whatsappForwardText)}`
    : '#';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-card-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2
            id="daily-card-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            WhatsApp Daily Air Card
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily share card"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        {loading || !previewUrl ? (
          <div className="h-56 w-full rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : (
          <img
            src={previewUrl}
            alt="Generated Daily Air Card for WhatsApp family sharing"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700"
          />
        )}

        {cardText && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              Plain-text family WhatsApp message:
            </p>
            <p className="leading-relaxed">{cardText.whatsappForwardText}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            {copied ? 'Copied text' : 'Copy Text'}
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[40px]"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            WhatsApp Forward
          </a>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              Share Sheet
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Save Image
          </button>
        </div>
      </div>
    </div>
  );
};
