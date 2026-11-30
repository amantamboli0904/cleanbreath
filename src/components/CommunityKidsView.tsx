import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import communityCleanAirImg from '../assets/images/community_clean_air_1795676339151.jpg';
import airHeroBadgeImg from '../assets/images/air_hero_badge_1795676337547.jpg';
import type {
  AirQualitySnapshot,
  CommunityGroup,
  HouseholdProfile,
  ImpactSummary,
  KidsMission,
  SchoolNotice,
} from '../types/cleanbreath.ts';
import { HotspotMapPanel } from './HotspotMapPanel.tsx';

interface CommunityKidsViewProps {
  profile: HouseholdProfile;
  aqi: AirQualitySnapshot | null;
  impact: ImpactSummary;
  kidsMode: boolean;
  onToggleKidsMode: () => void;
  missions: KidsMission[];
  onToggleMission: (id: string) => void;
}

export const CommunityKidsView: React.FC<CommunityKidsViewProps> = ({
  profile,
  aqi,
  impact,
  kidsMode,
  onToggleKidsMode,
  missions,
  onToggleMission,
}) => {
  const [communities, setCommunities] = useState<CommunityGroup[]>([]);
  const [activeCode, setActiveCode] = useState('');
  const [customNoticeOrg, setCustomNoticeOrg] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'RWA' | 'School' | 'Office'>('RWA');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [completedChallenges, setCompletedChallenges] = useState<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  // School & RWA Clean Air Report Card state
  const [schoolNotice, setSchoolNotice] = useState<SchoolNotice | null>(null);
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [noticeLang, setNoticeLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    fetch('/api/communities')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.communities) && data.communities.length > 0) {
          setCommunities(data.communities);
          setActiveCode(data.communities[0].code);
        }
      })
      .catch(() => {
        setStatusMsg('Community sync unavailable while offline.');
      });
  }, []);

  const activeGroup =
    communities.find((c) => c.code === activeCode) ?? communities[0] ?? null;

  const handleGenerateSchoolNotice = async () => {
    if (!aqi) return;
    const noticeTarget: CommunityGroup = activeGroup ?? {
      code: 'LOCAL',
      name: customNoticeOrg.trim() || `${profile.city} Community`,
      type: 'School',
      city: profile.city,
      atRiskMembersCount: Math.max(1, profile.kids + profile.elderly),
      totalCo2SavedKg: 0,
      totalCleanAirHours: 0,
      challenges: [],
      leaderboard: [],
    };

    setNoticeLoading(true);
    try {
      const res = await fetch('/api/ai/school-notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          group: noticeTarget,
          aqi,
          atRiskCount: noticeTarget.atRiskMembersCount ?? 1,
        }),
      });
      const data = await res.json();
      if (data?.notice) {
        setSchoolNotice(data.notice as SchoolNotice);
      }
    } catch {
      const val = aqi.current.aqi;
      setSchoolNotice({
        title: `${noticeTarget.name} — Clean Air Advisory`,
        outdoorGamesAllowed: val < 150,
        assemblyRecommendation:
          val >= 150 ? 'Move assembly indoors to closed rooms.' : 'Normal outdoor assembly safe.',
        maskAdvice:
          val >= 150 ? 'Fitted N95/KN95 masks recommended for arrival & dismissal.' : 'Masks optional.',
        noticeEnglish: `${noticeTarget.name} (${aqi.city}) — Live AQI is ${val}. ${
          val < 150 ? 'Outdoor games allowed.' : 'Outdoor games paused today; indoor activities only.'
        } Open windows during ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`,
        noticeHindi: `${noticeTarget.name} (${aqi.city}) — आज का AQI ${val} है। ${
          val < 150 ? 'बाहरी खेल जारी रह सकते हैं।' : 'बाहरी खेल बंद रखें और कक्षा के अंदर गतिविधियाँ करें।'
        }`,
        noticeMarathi: `${noticeTarget.name} (${aqi.city}) — आजचा AQI ${val} आहे. ${
          val < 150 ? 'मैदानी खेळ सुरू राहू शकतात.' : 'मैदानी खेळ बंद ठेवून वर्गात उपक्रम घ्या.'
        }`,
        confidence: aqi.confidence,
      });
    } finally {
      setNoticeLoading(false);
    }
  };

  const activeNoticeText = schoolNotice
    ? noticeLang === 'hi'
      ? schoolNotice.noticeHindi
      : noticeLang === 'mr'
        ? schoolNotice.noticeMarathi
        : schoolNotice.noticeEnglish
    : '';

  const handleCopyNotice = async () => {
    if (!activeNoticeText) return;
    try {
      await navigator.clipboard.writeText(`${schoolNotice?.title}\n\n${activeNoticeText}`);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setStatusMsg(null);
    try {
      const res = await fetch('/api/communities/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: joinCodeInput.trim(),
          householdName: profile.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'Could not join community.');
        return;
      }
      setCommunities((prev) => {
        const filtered = prev.filter((c) => c.code !== data.community.code);
        return [data.community, ...filtered];
      });
      setActiveCode(data.community.code);
      setJoinCodeInput('');
      setStatusMsg(`Joined ${data.community.name} (${data.community.code}).`);
    } catch {
      setStatusMsg('Network error joining community.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 3) return;
    setStatusMsg(null);
    try {
      const res = await fetch('/api/communities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          type: newType,
          city: profile.city,
          creatorName: profile.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'Could not create group.');
        return;
      }
      setCommunities((prev) => [data.community, ...prev]);
      setActiveCode(data.community.code);
      setNewName('');
      setStatusMsg(`Created ${data.community.name} — share code ${data.community.code} with neighbors!`);
    } catch {
      setStatusMsg('Network error creating community.');
    }
  };

  const handleChallengeCheckin = async (challengeId: string) => {
    if (!activeGroup || completedChallenges.includes(challengeId)) return;
    setCompletedChallenges((prev) => [...prev, challengeId]);
    try {
      const res = await fetch(`/api/communities/${encodeURIComponent(activeGroup.code)}/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          householdName: profile.name,
        }),
      });
      const data = await res.json();
      if (res.ok && data.community) {
        setCommunities((prev) =>
          prev.map((c) => (c.code === data.community.code ? data.community : c))
        );
        setStatusMsg('Challenge logged! Collective impact & leaderboard updated.');
      }
    } catch {
      setStatusMsg('Logged locally; will sync when online.');
    }
  };

  const generateShareCard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 900;
    canvas.height = 500;

    const grad = ctx.createLinearGradient(0, 0, 900, 500);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#0D9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 500);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(42, 42, 816, 416);

    ctx.fillStyle = '#CCFBF1';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('CLEANBREATH HOUSEHOLD IMPACT', 76, 102);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 44px sans-serif';
    ctx.fillText(`${profile.name} · ${profile.city}`, 76, 162);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(
      activeGroup
        ? `Community: ${activeGroup.name} (${activeGroup.code})`
        : 'Taking daily clean-air action together',
      76,
      206
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 54px monospace';
    ctx.fillText(`${impact.breathScore}/100`, 76, 310);
    ctx.fillText(`${impact.monthlyCo2SavedKg} kg`, 340, 310);
    ctx.fillText(`~${impact.pm25ExposureReducedPct}%`, 630, 310);

    ctx.fillStyle = '#99F6E4';
    ctx.font = '500 20px sans-serif';
    ctx.fillText('Breath Score', 76, 346);
    ctx.fillText('CO2 Saved / mo', 340, 346);
    ctx.fillText('PM2.5 Avoided', 630, 346);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 19px sans-serif';
    ctx.fillText(
      activeGroup
        ? `= Planting ${impact.treeEquivalentMonthly} trees/month · Join code ${activeGroup.code}`
        : `= Planting ${impact.treeEquivalentMonthly} trees/month · CleanBreath Household Plan`,
      76,
      415
    );

    setCardPreviewUrl(canvas.toDataURL('image/png'));
  };

  const handleDownloadCard = () => {
    if (!cardPreviewUrl) generateShareCard();
    setTimeout(() => {
      const url = canvasRef.current?.toDataURL('image/png');
      if (!url) return;
      const a = document.createElement('a');
      a.href = url;
      a.download = `cleanbreath-impact-${profile.city.toLowerCase().replace(/\s+/g, '-')}.png`;
      a.click();
    }, 60);
  };

  const totalKidsPoints = missions
    .filter((m) => m.completed)
    .reduce((acc, m) => acc + m.points, 0);

  const shareSummaryText = `${profile.name} (${profile.city}) CleanBreath Score: ${impact.breathScore}/100 · ~${impact.pm25ExposureReducedPct}% PM2.5 exposure reduced · ${impact.monthlyCo2SavedKg} kg CO2 saved this month!${
    activeGroup ? ` Join ${activeGroup.name} with code ${activeGroup.code}.` : ''
  }`;

  return (
    <div className="space-y-6">
      {/* Community Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch rounded-lg border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900 no-print">
        <div className="lg:col-span-6 p-6 flex flex-col justify-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Community Mode · Schools, RWAs & Offices
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Cleaner air scales faster together
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Join your housing society, school, or office with a code to publish printable clean-air advisories, report burning hotspots, and track collective CO2 savings.
          </p>

          <form onSubmit={handleJoin} className="mt-5 flex flex-wrap gap-2">
            <label htmlFor="join-code-input" className="sr-only">
              Community join code
            </label>
            <input
              id="join-code-input"
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder="Enter community join code..."
              className="flex-1 min-w-[200px] rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[42px]"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 min-h-[42px]"
            >
              Join Group
            </button>
          </form>

          {statusMsg && (
            <p className="mt-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
              {statusMsg}
            </p>
          )}
        </div>

        <div className="lg:col-span-6 bg-slate-100 dark:bg-slate-800">
          <img
            src={communityCleanAirImg}
            alt="Tree-lined neighborhood street with families walking and cycling together"
            referrerPolicy="no-referrer"
            className="h-56 lg:h-full w-full object-cover"
          />
        </div>
      </section>

      {/* School & RWA Clean Air Report Card (1-Click Notice + Print) */}
      <section
        aria-labelledby="school-report-card-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4 print-notice-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h2
                id="school-report-card-heading"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                School & RWA Clean Air Report Card
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              One-click printable & WhatsApp-ready advisory for {activeGroup?.name ?? (customNoticeOrg.trim() || `${profile.city} Community`)} ({aqi?.city ?? profile.city} · AQI {aqi?.current.aqi ?? '--'}).
            </p>
            {!activeGroup && (
              <div className="mt-2.5">
                <label htmlFor="custom-org-name" className="sr-only">
                  School or Society Name
                </label>
                <input
                  id="custom-org-name"
                  type="text"
                  value={customNoticeOrg}
                  onChange={(e) => setCustomNoticeOrg(e.target.value)}
                  placeholder="Optional: Enter your school or society name..."
                  className="w-full sm:w-80 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[34px]"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleGenerateSchoolNotice}
            disabled={noticeLoading || !aqi}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 disabled:opacity-50 min-h-[38px] no-print"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            {noticeLoading ? 'Generating Notice...' : 'Generate 1-Click Report Card'}
          </button>
        </div>

        {schoolNotice && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {schoolNotice.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Confidence: {schoolNotice.confidence} · Live {aqi?.city} reading
                </p>
              </div>

              <div className="flex items-center gap-1 no-print">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिन्दी' },
                    { id: 'mr', label: 'मराठी' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setNoticeLang(l.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium min-h-[32px] ${
                      noticeLang === l.id
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-slate-500 dark:text-slate-400">Outdoor Games / PE</p>
                <p
                  className={`mt-1 font-bold text-sm ${
                    schoolNotice.outdoorGamesAllowed
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {schoolNotice.outdoorGamesAllowed ? 'Yes — Light Play Okay' : 'No — Move Indoors'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-slate-500 dark:text-slate-400">Morning Assembly</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {schoolNotice.assemblyRecommendation}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-slate-500 dark:text-slate-400">Mask Guidance</p>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {schoolNotice.maskAdvice}
                </p>
              </div>
            </div>

            <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
              {activeNoticeText}
            </p>

            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={handleCopyNotice}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 min-h-[38px]"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedNotice ? 'Copied Notice' : 'Copy Notice'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${schoolNotice.title}\n\n${activeNoticeText}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[38px]"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Share to Parent/RWA WhatsApp
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 min-h-[38px]"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Notice
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Burning Hotspot Map + Reporting + Complaint Generator */}
      <HotspotMapPanel profile={profile} />

      {/* Kids Mode ("Air Hero") Section */}
      <section
        aria-labelledby="kids-hero-heading"
        className={`rounded-lg border p-5 transition-colors no-print ${
          kidsMode
            ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-600 dark:bg-emerald-950/30'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={airHeroBadgeImg}
              alt="CleanBreath Air Hero mascot wearing a mask and leaf cape"
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Kids Mode · Air Hero Academy
              </p>
              <h2
                id="kids-hero-heading"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                Today’s Air Hero Missions ({totalKidsPoints} XP earned)
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleKidsMode}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 min-h-[36px]"
          >
            {kidsMode ? 'Highlight Active' : 'Switch to Kids Focus'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {missions.map((mission) => (
            <div
              key={mission.id}
              className={`rounded-lg border p-4 flex flex-col justify-between ${
                mission.completed
                  ? 'border-emerald-500/60 bg-white dark:bg-slate-900'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <div>
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Badge: {mission.badgeName} · +{mission.points} XP
                </p>
                <h3 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {mission.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {mission.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleMission(mission.id)}
                aria-pressed={mission.completed}
                className={`mt-4 w-full inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold min-h-[36px] ${
                  mission.completed
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {mission.completed ? (
                  <>
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    Badge Unlocked
                  </>
                ) : (
                  'Complete Mission'
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Active Community Switcher, Challenges, Leaderboard & Create Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 no-print">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {activeGroup ? `${activeGroup.name} (${activeGroup.code})` : 'Your Community Group'}
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {communities.slice(0, 4).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setActiveCode(c.code)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-mono font-medium min-h-[30px] ${
                      c.code === activeGroup?.code
                        ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:bg-amber-950/60 dark:text-amber-200'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            </div>

            {!activeGroup && (
              <p className="mt-4 rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No community group joined yet. Enter an invite code above or create a group for your housing society, school, or office below.
              </p>
            )}

            {activeGroup && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-4 border-y border-slate-100 py-4 dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Collective CO2 Saved</p>
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {activeGroup.totalCo2SavedKg} kg
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Clean-Air Hours</p>
                    <p className="font-mono text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
                      {activeGroup.totalCleanAirHours.toLocaleString()} hrs
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Active Neighborhood Challenges
                  </h3>
                  {activeGroup.challenges.map((ch) => {
                    const done = completedChallenges.includes(ch.id);
                    return (
                      <div
                        key={ch.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {ch.title}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            {ch.description}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 mt-1">
                            {ch.participantsCount} households joined · +{ch.points} pts
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleChallengeCheckin(ch.id)}
                          disabled={done}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] ${
                            done
                              ? 'bg-teal-600 text-white'
                              : 'border border-teal-600 text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {done ? 'Logged' : 'Log Action'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Create a New Community */}
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-3"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Start a Community for Your Society, School, or Office
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Vasant Vihar Block C"
                aria-label="New community name"
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[42px]"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as 'RWA' | 'School' | 'Office')}
                aria-label="Community type"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white min-h-[42px]"
              >
                <option value="RWA">RWA / Society</option>
                <option value="School">School</option>
                <option value="Office">Office</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Create & Get Join Code
            </button>
          </form>
        </div>

        {/* Right Column: Leaderboard + Shareable Impact Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Neighborhood Leaderboard
              </h2>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {!activeGroup || activeGroup.leaderboard.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                  Join or create a community group to track collective neighborhood savings and points.
                </p>
              ) : (
                activeGroup.leaderboard.map((member, idx) => (
                  <div key={member.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-slate-400 w-5">
                        #{idx + 1}
                      </span>
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{member.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {member.co2SavedKg} kg CO2 · {member.cleanAirHours} hrs
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-teal-700 dark:text-teal-300">
                      {member.points} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Shareable WhatsApp Weekly Card
                </h2>
              </div>
            </div>

            <canvas ref={canvasRef} className="hidden" />
            {cardPreviewUrl && (
              <img
                src={cardPreviewUrl}
                alt="Shareable CleanBreath household impact summary card"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700"
              />
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={generateShareCard}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                Preview Card
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareSummaryText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[40px]"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                WhatsApp Share
              </a>
              <button
                type="button"
                onClick={handleDownloadCard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 min-h-[40px]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download PNG
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
