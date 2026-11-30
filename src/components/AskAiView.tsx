import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Mic,
  MicOff,
  Send,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AirQualitySnapshot,
  ChatReply,
  HouseholdProfile,
  PhotoScanResult,
} from '../types/cleanbreath.ts';

interface AskAiViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  structured?: ChatReply;
}

const SUGGESTED_CHIPS = [
  'Can my 5-year-old play outside today?',
  'Does eating jaggery clean PM2.5 out of lungs?',
  'Is my air purifier worth running right now?',
  'Which mask works best for my elderly parent?',
];

export const AskAiView: React.FC<AskAiViewProps> = ({ profile, aqi }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi ${profile.name} — ask me anything about today's air in ${profile.city} (currently AQI ${aqi?.current.aqi ?? 'loading'}), masks, windows, or indoor protection. Note: I provide air-quality guidance, not medical diagnosis.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  // Multimodal Photo Scan state
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<PhotoScanResult | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || !aqi || chatLoading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          aqi,
          question: q,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || 'Unable to reach AI advisor right now.');
        setChatLoading(false);
        return;
      }

      const reply = data.reply as ChatReply;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.answer,
          structured: reply,
        },
      ]);
    } catch {
      setChatError('Network error — please check your connection or retry.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setChatError('Voice dictation is unavailable in this browser; please type your question.');
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang =
      profile.language === 'hi' ? 'hi-IN' : profile.language === 'mr' ? 'mr-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = profile.language === 'hi' ? 'hi-IN' : profile.language === 'mr' ? 'mr-IN' : 'en-IN';
    window.speechSynthesis.speak(u);
  };

  const runPhotoScan = async (dataUrl: string, mimeType: 'image/jpeg' | 'image/png' | 'image/webp') => {
    setScanPreview(dataUrl);
    setScanError(null);
    setScanResult(null);
    setScanLoading(true);

    try {
      const res = await fetch('/api/ai/photo-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          imageBase64: dataUrl,
          mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error || 'Photo scan failed.');
        return;
      }
      setScanResult(data.result as PhotoScanResult);
    } catch {
      setScanError('Network error uploading photo for scan.');
    } finally {
      setScanLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
    const mimeType = validTypes.includes(file.type as (typeof validTypes)[number])
      ? (file.type as 'image/jpeg' | 'image/png' | 'image/webp')
      : 'image/jpeg';

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        runPhotoScan(reader.result, mimeType);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Ask CleanBreath Chat */}
      <section aria-labelledby="ask-chat-heading" className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex flex-col overflow-hidden">
        <div aria-hidden="true" className="h-[3px] -mx-5 -mt-5 mb-4 bg-amber-500" />
        <div className="border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <h2 id="ask-chat-heading" className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Ask CleanBreath
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Grounded in {profile.city} AQI ({aqi?.current.aqi ?? '...'}) and your household profile. Never provides medical diagnosis.
          </p>
        </div>

        {/* Suggested question chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendQuestion(chip)}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-amber-50 hover:border-amber-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition-colors text-left min-h-[34px]"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Chat transcript */}
        <div className="mt-5 space-y-4 max-h-[460px] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg p-4 text-sm ${
                msg.role === 'user'
                  ? 'ml-8 bg-[#262F36] text-white'
                  : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="leading-relaxed">{msg.text}</p>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    aria-label="Read answer aloud"
                    onClick={() => speakText(msg.text)}
                    className="p-1.5 text-slate-400 hover:text-teal-600 shrink-0"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {msg.structured && (
                <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                  {msg.structured.keySteps.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-200">
                      {msg.structured.keySteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}

                  {msg.structured.shouldConsultDoctor && (
                    <p className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Please consult a qualified doctor or pediatrician promptly for ongoing symptoms.
                    </p>
                  )}

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Confidence: <strong className="text-slate-700 dark:text-slate-200">{msg.structured.confidence ?? 'Medium'}</strong> · {msg.structured.safetyDisclaimer} · Grounded in: {msg.structured.dataGrounded.join(', ')}
                  </p>
                </div>
              )}
            </div>
          ))}

          {chatLoading && (
            <div className="mr-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
              Checking today’s AQI data and crafting calm advice...
            </div>
          )}
        </div>

        {chatError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {chatError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <label htmlFor="ask-input" className="sr-only">
            Ask a question about air quality
          </label>
          <input
            id="ask-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about outdoor play, masks, purifiers, or windows..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[44px]"
          />
          <button
            type="button"
            onClick={handleVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            className={`rounded-xl border p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center ${
              listening
                ? 'border-rose-500 bg-rose-50 text-rose-600'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button
            type="submit"
            disabled={chatLoading || !input.trim()}
            aria-label="Send question"
            className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 disabled:opacity-50 min-h-[42px] flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </section>

      {/* Right: Multimodal Room/Kitchen Photo Scan */}
      <section aria-labelledby="photo-scan-heading" className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4 overflow-hidden">
        <div aria-hidden="true" className="h-[3px] -mx-5 -mt-5 mb-2 bg-emerald-500" />
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h2 id="photo-scan-heading" className="font-display text-base font-bold text-slate-900 dark:text-white">
            Room & Kitchen Photo Scan
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Upload a photo of your bedroom, window, or kitchen stove. Gemini Vision spots ventilation gaps or smoke traps and gives 3 practical improvements.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 min-h-[38px]"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Upload Room Photo
          </button>
        </div>

        {scanPreview && (
          <img
            src={scanPreview}
            alt="Uploaded room preview for air quality analysis"
            className="w-full max-h-48 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
          />
        )}

        {scanLoading && (
          <p className="text-xs text-slate-500 animate-pulse">
            Inspecting ventilation, window seals, and smoke sources...
          </p>
        )}

        {scanError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {scanError}
          </div>
        )}

        {!scanPreview && !scanLoading && !scanResult && (
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">
              What CleanBreath Vision checks:
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Window frame gaps & draft sealing opportunities</li>
              <li>Kitchen stove exhaust, smoke buildup & pot-lid usage</li>
              <li>Purifier/fan placement away from curtains & dust traps</li>
            </ul>
          </div>
        )}

        {scanResult && (
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                3 Specific Room Improvements
              </span>
              <span className="font-mono uppercase text-teal-700 dark:text-teal-300">
                Risk: {scanResult.riskLevel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {scanResult.roomAssessment}
            </p>
            <div className="space-y-2.5">
              {scanResult.improvements.map((imp, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {idx + 1}. {imp.title}
                    </p>
                    <span className="text-teal-700 dark:text-teal-300 font-medium">
                      Cost: {imp.costTier}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">{imp.action}</p>
                  <p className="mt-1 text-slate-500 dark:text-slate-400">{imp.whyItHelps}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
