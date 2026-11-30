import { GoogleGenAI, Type } from '@google/genai';
import type { z } from 'zod';
import {
  ChatReplySchema,
  ComplaintMessageSchema,
  DailyCardTextSchema,
  DailyPlanSchema,
  ExposureInsightsSchema,
  MythAnswerSchema,
  PhotoScanResultSchema,
  SchoolNoticeSchema,
  WeeklyReportSchema,
  type AirQualitySnapshot,
  type ChatReply,
  type CommunityGroup,
  type ComplaintMessage,
  type DailyCardText,
  type DailyExposureSummary,
  type DailyPlan,
  type HotspotCategory,
  type HouseholdMember,
  type HouseholdProfile,
  type MythAnswerResult,
  type PhotoScanResult,
  type SchoolNotice,
  type SymptomEntry,
  type WeeklyReport,
} from '../src/types/cleanbreath.ts';
import {
  DAILY_PLAN_PROMPT_VERSION,
  buildDailyPlanSystemInstruction,
  buildDailyPlanUserPrompt,
} from '../prompts/v1/dailyPlan.ts';
import {
  PERSON_PLAN_PROMPT_VERSION,
  buildPersonPlanSystemInstruction,
  buildPersonPlanUserPrompt,
} from '../prompts/v1/person_plan.v1.ts';
import { buildExposureInsightsPrompt } from '../prompts/v1/exposure_insights.v1.ts';
import { buildSchoolNoticePrompt } from '../prompts/v1/school_notice.v1.ts';
import { buildComplaintMessagePrompt } from '../prompts/v1/complaint_message.v1.ts';
import { buildMythAnswerPrompt } from '../prompts/v1/myth_answer.v1.ts';
import { buildDailyCardTextPrompt } from '../prompts/v1/daily_card_text.v1.ts';
import { buildChatSystemInstruction } from '../prompts/v1/chatAssistant.ts';
import { buildPhotoScanPrompt } from '../prompts/v1/photoScan.ts';
import { buildWeeklyReportPrompt } from '../prompts/v1/weeklyReport.ts';
import { MYTH_LIBRARY, findMatchingMyth } from '../src/lib/myths.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 8) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateValidatedJson<T>(
  ai: GoogleGenAI,
  schema: z.ZodType<T>,
  params: {
    systemInstruction?: string;
    contents: unknown;
    responseSchema: Record<string, unknown>;
  }
): Promise<T> {
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const retryNote =
        attempt === 1
          ? '\n\nIMPORTANT: Your previous output failed schema validation. Return strictly valid JSON matching every required field and enum.'
          : '';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config: {
          systemInstruction: params.systemInstruction
            ? `${params.systemInstruction}${retryNote}`
            : undefined,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      return schema.parse(parsed);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Failed to validate structured AI JSON');
}

const DAILY_PLAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    promptVersion: { type: Type.STRING },
    generatedAt: { type: Type.STRING },
    source: { type: Type.STRING, enum: ['gemini'] },
    targetMemberName: { type: Type.STRING },
    headline: { type: Type.STRING },
    summaryFor3Seconds: { type: Type.STRING },
    equityModeApplied: { type: Type.BOOLEAN },
    confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
    disclaimer: { type: Type.STRING },
    actions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          section: {
            type: Type.STRING,
            enum: ['morning', 'commute', 'school_work', 'evening', 'night'],
          },
          title: { type: Type.STRING },
          action: { type: Type.STRING },
          whyItHelps: { type: Type.STRING },
          costTier: { type: Type.STRING, enum: ['free', 'low', 'medium'] },
          effortLevel: { type: Type.STRING, enum: ['easy', 'moderate', 'involved'] },
          estimatedImpact: { type: Type.STRING },
          pm25ReductionPct: { type: Type.NUMBER },
          co2SavedKg: { type: Type.NUMBER },
          moneySavedLocal: { type: Type.NUMBER },
          dataUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
          confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          assumptions: { type: Type.STRING },
          culturallyRelevantNote: { type: Type.STRING },
        },
        required: [
          'id',
          'section',
          'title',
          'action',
          'whyItHelps',
          'costTier',
          'effortLevel',
          'estimatedImpact',
          'pm25ReductionPct',
          'co2SavedKg',
          'moneySavedLocal',
          'dataUsed',
          'confidence',
        ],
      },
    },
  },
  required: [
    'promptVersion',
    'generatedAt',
    'source',
    'headline',
    'summaryFor3Seconds',
    'equityModeApplied',
    'confidence',
    'disclaimer',
    'actions',
  ],
};

export async function generateDailyPlanWithGemini(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): Promise<DailyPlan> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const result = await generateValidatedJson(ai, DailyPlanSchema, {
    systemInstruction: buildDailyPlanSystemInstruction(profile.language),
    contents: buildDailyPlanUserPrompt(profile, aqi),
    responseSchema: DAILY_PLAN_RESPONSE_SCHEMA,
  });

  return {
    ...result,
    promptVersion: DAILY_PLAN_PROMPT_VERSION,
    generatedAt: new Date().toISOString(),
    source: 'gemini',
    equityModeApplied: profile.budgetLevel === 'low',
  };
}

export async function generatePersonPlanWithGemini(
  member: HouseholdMember,
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): Promise<DailyPlan> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const result = await generateValidatedJson(ai, DailyPlanSchema, {
    systemInstruction: buildPersonPlanSystemInstruction(profile.language),
    contents: buildPersonPlanUserPrompt(member, profile, aqi),
    responseSchema: DAILY_PLAN_RESPONSE_SCHEMA,
  });

  return {
    ...result,
    promptVersion: PERSON_PLAN_PROMPT_VERSION,
    generatedAt: new Date().toISOString(),
    source: 'gemini',
    targetMemberName: member.name,
    equityModeApplied: profile.budgetLevel === 'low',
  };
}

export async function askCleanBreathWithGemini(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<ChatReply> {
  // Check verified Myth library first before calling Gemini
  const matchedMyth = findMatchingMyth(question);
  if (matchedMyth) {
    return {
      answer: `${matchedMyth.verdict}: ${matchedMyth.explanation}`,
      keySteps: [
        `Source: ${matchedMyth.sourceLabel}`,
        'Focus on fitted N95 filtration outdoors and sealed/filtered sleep air.',
      ],
      safetyDisclaimer: 'Verified against CleanBreath Myth or Fact library; not a medical diagnosis.',
      shouldConsultDoctor: false,
      confidence: 'High',
      dataGrounded: [`Myth library (${matchedMyth.id})`, `${aqi.city} AQI ${aqi.current.aqi}`],
    };
  }

  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      answer: { type: Type.STRING },
      keySteps: { type: Type.ARRAY, items: { type: Type.STRING } },
      safetyDisclaimer: { type: Type.STRING },
      shouldConsultDoctor: { type: Type.BOOLEAN },
      confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
      dataGrounded: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['answer', 'keySteps', 'safetyDisclaimer', 'shouldConsultDoctor', 'confidence', 'dataGrounded'],
  };

  const historyText = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'CleanBreath'}: ${m.text}`)
    .join('\n');

  const prompt = historyText
    ? `Recent conversation:\n${historyText}\n\nNew user question: ${question}`
    : `User question: ${question}`;

  return generateValidatedJson(ai, ChatReplySchema, {
    systemInstruction: buildChatSystemInstruction(profile, aqi),
    contents: prompt,
    responseSchema,
  });
}

export async function answerMythWithGemini(question: string): Promise<MythAnswerResult> {
  const local = findMatchingMyth(question);
  if (local) {
    return {
      verdict: local.verdict,
      explanation: local.explanation,
      sourceLabel: local.sourceLabel,
      sourceUrl: local.sourceUrl,
      confidence: 'High',
    };
  }

  const ai = getAiClient();
  if (!ai) {
    return {
      verdict: 'Not Sure',
      explanation:
        'This belief is not covered in CleanBreath’s verified 16-item myth library. Please check WHO or CPCB public guidance rather than relying on unverified home remedies.',
      sourceLabel: 'CleanBreath Myth Guardrail',
      confidence: 'Low',
    };
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      verdict: { type: Type.STRING, enum: ['Fact', 'Partially True', 'Myth', 'Not Sure'] },
      explanation: { type: Type.STRING },
      sourceLabel: { type: Type.STRING },
      sourceUrl: { type: Type.STRING },
      confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
    },
    required: ['verdict', 'explanation', 'sourceLabel', 'confidence'],
  };

  return generateValidatedJson(ai, MythAnswerSchema, {
    contents: buildMythAnswerPrompt(question, MYTH_LIBRARY),
    responseSchema,
  });
}

export async function generateExposureInsightsWithGemini(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot,
  summary: DailyExposureSummary
) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      headline: { type: Type.STRING },
      biggestDriverSummary: { type: Type.STRING },
      whatWouldChangeTip: { type: Type.STRING },
      confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
      assumptionsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['headline', 'biggestDriverSummary', 'whatWouldChangeTip', 'confidence', 'assumptionsUsed'],
  };

  return generateValidatedJson(ai, ExposureInsightsSchema, {
    contents: buildExposureInsightsPrompt(profile, aqi, summary),
    responseSchema,
  });
}

export async function generateSchoolNoticeWithGemini(
  group: CommunityGroup,
  aqi: AirQualitySnapshot,
  atRiskCount: number
): Promise<SchoolNotice> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      outdoorGamesAllowed: { type: Type.BOOLEAN },
      assemblyRecommendation: { type: Type.STRING },
      maskAdvice: { type: Type.STRING },
      noticeEnglish: { type: Type.STRING },
      noticeHindi: { type: Type.STRING },
      noticeMarathi: { type: Type.STRING },
      confidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
    },
    required: [
      'title',
      'outdoorGamesAllowed',
      'assemblyRecommendation',
      'maskAdvice',
      'noticeEnglish',
      'noticeHindi',
      'noticeMarathi',
      'confidence',
    ],
  };

  return generateValidatedJson(ai, SchoolNoticeSchema, {
    contents: buildSchoolNoticePrompt(group, aqi, atRiskCount),
    responseSchema,
  });
}

export async function generateComplaintMessageWithGemini(input: {
  category: HotspotCategory;
  city: string;
  areaLabel: string;
  reportedAt: string;
  description: string;
}): Promise<ComplaintMessage> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      subject: { type: Type.STRING },
      messageBody: { type: Type.STRING },
      suggestedHelpline: { type: Type.STRING },
      disclaimer: { type: Type.STRING },
    },
    required: ['subject', 'messageBody', 'suggestedHelpline', 'disclaimer'],
  };

  return generateValidatedJson(ai, ComplaintMessageSchema, {
    contents: buildComplaintMessagePrompt(input),
    responseSchema,
  });
}

export async function generateDailyCardTextWithGemini(
  profile: HouseholdProfile,
  aqi: AirQualitySnapshot
): Promise<DailyCardText> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      headline: { type: Type.STRING },
      kidsEldersAdvice: { type: Type.STRING },
      bestWindowLine: { type: Type.STRING },
      whatsappForwardText: { type: Type.STRING },
    },
    required: ['headline', 'kidsEldersAdvice', 'bestWindowLine', 'whatsappForwardText'],
  };

  return generateValidatedJson(ai, DailyCardTextSchema, {
    contents: buildDailyCardTextPrompt(profile, aqi),
    responseSchema,
  });
}

export async function scanRoomPhotoWithGemini(
  profile: HouseholdProfile,
  imageBase64: string,
  mimeType: string
): Promise<PhotoScanResult> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      roomAssessment: { type: Type.STRING },
      riskLevel: { type: Type.STRING, enum: ['low', 'moderate', 'high'] },
      improvements: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            action: { type: Type.STRING },
            costTier: { type: Type.STRING, enum: ['free', 'low', 'medium'] },
            whyItHelps: { type: Type.STRING },
          },
          required: ['title', 'action', 'costTier', 'whyItHelps'],
        },
      },
      note: { type: Type.STRING },
    },
    required: ['roomAssessment', 'riskLevel', 'improvements', 'note'],
  };

  const cleanBase64 = imageBase64.includes(',')
    ? imageBase64.split(',')[1]
    : imageBase64;

  return generateValidatedJson(ai, PhotoScanResultSchema, {
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        },
        {
          text: buildPhotoScanPrompt(profile),
        },
      ],
    },
    responseSchema,
  });
}

export async function generateWeeklyReportWithGemini(
  profile: HouseholdProfile,
  history: SymptomEntry[],
  breathScore: number,
  pm25ReductionPct: number
): Promise<WeeklyReport> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      bestDay: { type: Type.STRING },
      worstDay: { type: Type.STRING },
      estimatedExposureReductionPct: { type: Type.NUMBER },
      nextWeekGoal: { type: Type.STRING },
      disclaimer: { type: Type.STRING },
    },
    required: [
      'summary',
      'bestDay',
      'worstDay',
      'estimatedExposureReductionPct',
      'nextWeekGoal',
      'disclaimer',
    ],
  };

  return generateValidatedJson(ai, WeeklyReportSchema, {
    contents: buildWeeklyReportPrompt(profile, history, breathScore, pm25ReductionPct),
    responseSchema,
  });
}
