import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  answerMythWithGemini,
  askCleanBreathWithGemini,
  generateComplaintMessageWithGemini,
  generateDailyCardTextWithGemini,
  generateDailyPlanWithGemini,
  generateExposureInsightsWithGemini,
  generatePersonPlanWithGemini,
  generateSchoolNoticeWithGemini,
  generateWeeklyReportWithGemini,
  scanRoomPhotoWithGemini,
} from './server/gemini.ts';
import {
  addHotspotReport,
  createCommunityGroup,
  joinCommunityByCode,
  listCommunities,
  listHotspots,
  logCommunityChallenge,
} from './server/store.ts';
import { generateFallbackDailyPlan } from './src/lib/impact.ts';
import { generateFallbackPersonPlan } from './src/lib/passport.ts';
import { buildDynamicWeeklyReport } from './src/lib/defaults.ts';
import type {
  AirQualitySnapshot,
  CommunityGroup,
  DailyExposureSummary,
  HouseholdMember,
  HouseholdProfile,
  SymptomEntry,
} from './src/types/cleanbreath.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '8mb' }));

// Simple sliding-window rate limiter for civic hotspot submissions
const hotspotRateBuckets = new Map<string, number[]>();
function isRateLimited(ip: string, limit = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const prev = (hotspotRateBuckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (prev.length >= limit) {
    hotspotRateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  hotspotRateBuckets.set(ip, prev);
  return false;
}

function humanizeAiReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  const lower = raw.toLowerCase();
  if (lower.includes('not configured') || lower.includes('api key')) {
    return 'API key not configured';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return 'live AI quota reached';
  }
  if (lower.includes('timeout') || lower.includes('network') || lower.includes('fetch')) {
    return 'network busy';
  }
  return 'live AI advisor busy';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasGeminiKey: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
  });
});

const DailyPlanReqSchema = z.object({
  profile: z.record(z.string(), z.unknown()),
  aqi: z.record(z.string(), z.unknown()),
});

app.post('/api/ai/daily-plan', async (req, res) => {
  const parsed = DailyPlanReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile or AQI payload' });
    return;
  }

  const profile = parsed.data.profile as unknown as HouseholdProfile;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;

  try {
    const plan = await generateDailyPlanWithGemini(profile, aqi);
    res.json({ plan, fallbackUsed: false });
  } catch (err) {
    const fallbackPlan = generateFallbackDailyPlan(profile, aqi);
    const reason = humanizeAiReason(err);
    res.json({
      plan: fallbackPlan,
      fallbackUsed: true,
      notice: `Showing offline rule-based plan (${reason}).`,
    });
  }
});

const PersonPlanReqSchema = z.object({
  member: z.record(z.string(), z.unknown()),
  profile: z.record(z.string(), z.unknown()),
  aqi: z.record(z.string(), z.unknown()),
});

app.post('/api/ai/person-plan', async (req, res) => {
  const parsed = PersonPlanReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid person plan payload' });
    return;
  }
  const member = parsed.data.member as unknown as HouseholdMember;
  const profile = parsed.data.profile as unknown as HouseholdProfile;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;

  try {
    const plan = await generatePersonPlanWithGemini(member, profile, aqi);
    res.json({ plan, fallbackUsed: false });
  } catch (err) {
    const fallbackPlan = generateFallbackPersonPlan(member, profile, aqi);
    const reason = humanizeAiReason(err);
    res.json({
      plan: fallbackPlan,
      fallbackUsed: true,
      notice: `Showing rule-based plan for ${member.name} (${reason}).`,
    });
  }
});

const ChatReqSchema = z.object({
  profile: z.record(z.string(), z.unknown()),
  aqi: z.record(z.string(), z.unknown()),
  question: z.string().min(2).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string(),
      })
    )
    .default([]),
});

app.post('/api/ai/chat', async (req, res) => {
  const parsed = ChatReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question (2–600 characters).' });
    return;
  }

  const profile = parsed.data.profile as unknown as HouseholdProfile;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;

  try {
    const reply = await askCleanBreathWithGemini(
      profile,
      aqi,
      parsed.data.question,
      parsed.data.history
    );
    res.json({ reply });
  } catch (err) {
    res.status(503).json({
      error: `Live AI assistant temporarily unavailable (${humanizeAiReason(err)}). Please retry shortly.`,
      code: 'GEMINI_UNAVAILABLE',
    });
  }
});

app.post('/api/ai/myth-answer', async (req, res) => {
  const parsed = z.object({ question: z.string().min(2).max(300) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid myth question.' });
    return;
  }
  try {
    const result = await answerMythWithGemini(parsed.data.question);
    res.json({ result });
  } catch (err) {
    res.status(503).json({
      error: `Myth checker temporarily unavailable (${humanizeAiReason(err)}).`,
    });
  }
});

app.post('/api/ai/exposure-insights', async (req, res) => {
  const parsed = z
    .object({
      profile: z.record(z.string(), z.unknown()),
      aqi: z.record(z.string(), z.unknown()),
      summary: z.record(z.string(), z.unknown()),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exposure summary payload' });
    return;
  }
  const profile = parsed.data.profile as unknown as HouseholdProfile;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;
  const summary = parsed.data.summary as unknown as DailyExposureSummary;

  try {
    const insights = await generateExposureInsightsWithGemini(profile, aqi, summary);
    res.json({ insights, fallbackUsed: false });
  } catch {
    res.json({
      insights: {
        headline: `Estimated ${summary.exposureAvoidedPct}% exposure avoided today in ${aqi.city}`,
        biggestDriverSummary: summary.biggestContributorSummary,
        whatWouldChangeTip: summary.whatWouldHaveChanged,
        confidence: summary.confidence,
        assumptionsUsed: [
          'Indoor closed windows ≈ 0.50× outdoor PM2.5; purifier ≈ 0.25×; N95 ≈ 0.20×.',
        ],
      },
      fallbackUsed: true,
    });
  }
});

app.post('/api/ai/school-notice', async (req, res) => {
  const parsed = z
    .object({
      group: z.record(z.string(), z.unknown()),
      aqi: z.record(z.string(), z.unknown()),
      atRiskCount: z.number().min(0).max(5000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid school/RWA notice payload' });
    return;
  }
  const group = parsed.data.group as unknown as CommunityGroup;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;
  const atRiskCount = parsed.data.atRiskCount;
  const val = aqi.current.aqi;
  const outdoorGamesAllowed = val < 150;

  try {
    const notice = await generateSchoolNoticeWithGemini(group, aqi, atRiskCount);
    res.json({ notice, fallbackUsed: false });
  } catch {
    res.json({
      notice: {
        title: `${group.name} — Daily Clean Air Advisory`,
        outdoorGamesAllowed,
        assemblyRecommendation:
          val >= 200
            ? 'Hold morning assembly indoors in closed classrooms.'
            : val >= 150
              ? 'Keep assembly brief (<10 min) or indoors for sensitive groups.'
              : 'Normal outdoor assembly permitted.',
        maskAdvice:
          val >= 150
            ? 'N95/KN95 masks recommended for outdoor arrival/dismissal, especially for children with asthma.'
            : 'Masks optional for routine campus movement.',
        noticeEnglish: `${group.name} (${aqi.city}) — Today's AQI is ${val} (${aqi.current.dominantPollutant} dominant). ${
          outdoorGamesAllowed ? 'Light outdoor games allowed.' : 'Outdoor sports paused; move PE indoors.'
        } ${atRiskCount} at-risk members noted. Best ventilation window: ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`,
        noticeHindi: `${group.name} (${aqi.city}) — आज का AQI ${val} है। ${
          outdoorGamesAllowed ? 'हल्के बाहरी खेल जारी रह सकते हैं।' : 'बाहरी खेल स्थगित हैं; कृपया कक्षा के अंदर गतिविधियाँ रखें।'
        } खिड़कियाँ केवल ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour} के बीच खोलें और संवेदनशील बच्चों के लिए N95 मास्क उपयोग करें।`,
        noticeMarathi: `${group.name} (${aqi.city}) — आजचा AQI ${val} आहे. ${
          outdoorGamesAllowed ? 'मैदानी खेळ परवानगी आहे.' : 'मैदानी खेळ बंद ठेवून वर्गात उपक्रम घ्यावेत.'
        } खिडक्या फक्त ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour} दरम्यान उघडा आणि संवेदनशील सदस्यांसाठी N95 मास्क वापरा.`,
        confidence: aqi.confidence,
      },
      fallbackUsed: true,
    });
  }
});

app.post('/api/ai/daily-card-text', async (req, res) => {
  const parsed = DailyPlanReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid daily card payload' });
    return;
  }
  const profile = parsed.data.profile as unknown as HouseholdProfile;
  const aqi = parsed.data.aqi as unknown as AirQualitySnapshot;

  try {
    const card = await generateDailyCardTextWithGemini(profile, aqi);
    res.json({ card, fallbackUsed: false });
  } catch {
    const val = aqi.current.aqi;
    const msg = `AQI ${val} in ${aqi.city} (${aqi.current.dominantPollutant} high). ${
      val >= 150 ? 'N95 masks for kids & elders.' : 'Light outings okay.'
    } Open windows ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}.`;
    res.json({
      card: {
        headline: `${aqi.city} Air Check · AQI ${val}`,
        kidsEldersAdvice:
          val >= 150
            ? 'Keep kids & elders indoors outside midday; use fitted N95 outdoors.'
            : 'Short outdoor walks safe; keep sensitive members hydrated.',
        bestWindowLine: `Best outdoor & window time: ${aqi.bestWindow.startHour}–${aqi.bestWindow.endHour}`,
        whatsappForwardText: msg,
      },
      fallbackUsed: true,
    });
  }
});

const PhotoScanReqSchema = z.object({
  profile: z.record(z.string(), z.unknown()),
  imageBase64: z.string().min(40),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

app.post('/api/ai/photo-scan', async (req, res) => {
  const parsed = PhotoScanReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP photo.' });
    return;
  }

  try {
    const result = await scanRoomPhotoWithGemini(
      parsed.data.profile as unknown as HouseholdProfile,
      parsed.data.imageBase64,
      parsed.data.mimeType
    );
    res.json({ result });
  } catch (err) {
    res.status(503).json({
      error: `Photo scan temporarily unavailable (${humanizeAiReason(err)}).`,
      code: 'GEMINI_UNAVAILABLE',
    });
  }
});

const WeeklyReportReqSchema = z.object({
  profile: z.record(z.string(), z.unknown()),
  history: z.array(z.record(z.string(), z.unknown())),
  breathScore: z.number().min(0).max(100),
  pm25ReductionPct: z.number().min(0).max(100),
});

app.post('/api/ai/weekly-report', async (req, res) => {
  const parsed = WeeklyReportReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid weekly report payload' });
    return;
  }

  try {
    const report = await generateWeeklyReportWithGemini(
      parsed.data.profile as unknown as HouseholdProfile,
      parsed.data.history as unknown as SymptomEntry[],
      parsed.data.breathScore,
      parsed.data.pm25ReductionPct
    );
    res.json({ report, fallbackUsed: false });
  } catch (err) {
    const reason = humanizeAiReason(err);
    const report = buildDynamicWeeklyReport(
      parsed.data.profile as unknown as HouseholdProfile,
      parsed.data.history as unknown as SymptomEntry[],
      parsed.data.breathScore,
      parsed.data.pm25ReductionPct
    );
    res.json({
      report,
      fallbackUsed: true,
      notice: `Showing rule-based summary (${reason}).`,
    });
  }
});

// Community Mode API routes
app.get('/api/communities', (_req, res) => {
  res.json({ communities: listCommunities() });
});

const JoinSchema = z.object({
  code: z.string().min(2).max(20),
  householdName: z.string().min(1).max(60),
});

app.post('/api/communities/join', (req, res) => {
  const parsed = JoinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid join code or household name' });
    return;
  }
  const group = joinCommunityByCode(parsed.data.code, parsed.data.householdName);
  if (!group) {
    res.status(404).json({ error: 'Community code not found. Check the code or start a new group below.' });
    return;
  }
  res.json({ community: group });
});

const CreateCommunitySchema = z.object({
  name: z.string().min(3).max(60),
  type: z.enum(['RWA', 'School', 'Office']),
  city: z.string().min(2).max(40),
  creatorName: z.string().min(1).max(48),
});

app.post('/api/communities', (req, res) => {
  const parsed = CreateCommunitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid community name, type, and city.' });
    return;
  }
  const group = createCommunityGroup(parsed.data);
  res.status(201).json({ community: group });
});

const ChallengeCheckinSchema = z.object({
  challengeId: z.string().min(1),
  householdName: z.string().min(1).max(60),
});

app.post('/api/communities/:code/challenge', (req, res) => {
  const parsed = ChallengeCheckinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid challenge payload' });
    return;
  }
  const group = logCommunityChallenge(
    req.params.code,
    parsed.data.challengeId,
    parsed.data.householdName
  );
  if (!group) {
    res.status(404).json({ error: 'Community or challenge not found' });
    return;
  }
  res.json({ community: group });
});

// Burning Hotspot Reporting API routes
app.get('/api/hotspots', (_req, res) => {
  res.json({ hotspots: listHotspots() });
});

const CreateHotspotSchema = z.object({
  category: z.enum(['waste', 'leaf', 'crop']),
  city: z.string().min(2).max(50),
  areaLabel: z.string().min(2).max(100),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  description: z.string().min(4).max(300),
  photoDataUrl: z.string().max(2_000_000).optional(),
});

app.post('/api/hotspots', async (req, res) => {
  const ip = req.ip || 'local';
  if (isRateLimited(ip)) {
    res.status(429).json({
      error: 'Report limit reached (5 per 10 minutes) to prevent spam. Please wait shortly.',
    });
    return;
  }

  const parsed = CreateHotspotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide location, category, and a short description.' });
    return;
  }

  const report = addHotspotReport(parsed.data);

  let complaint = null;
  try {
    complaint = await generateComplaintMessageWithGemini({
      category: report.category,
      city: report.city,
      areaLabel: report.areaLabel,
      reportedAt: report.reportedAt,
      description: report.description,
    });
  } catch {
    complaint = {
      subject: `Open ${report.category} burning report near ${report.areaLabel}, ${report.city}`,
      messageBody: `Respected Municipal / Pollution Control Team, open ${report.category} burning was observed near ${report.areaLabel}, ${report.city} (${report.lat.toFixed(4)}, ${report.lon.toFixed(4)}) at ${new Date(report.reportedAt).toLocaleString()}. Note: ${report.description}. Requesting inspection when feasible.`,
      suggestedHelpline: 'CPCB Sameer App / Municipal 311 Helpline',
      disclaimer:
        'CleanBreath prepares this message for citizen reporting and cannot promise or track authority action.',
    };
  }

  res.status(201).json({ report, complaint });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CleanBreath server listening on http://localhost:${PORT}`);
  });
}

startServer();
