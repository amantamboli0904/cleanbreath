import type { HotspotCategory } from '../../src/types/cleanbreath.ts';

export const COMPLAINT_MESSAGE_PROMPT_VERSION = 'complaint_message.v1';

export function buildComplaintMessagePrompt(input: {
  category: HotspotCategory;
  city: string;
  areaLabel: string;
  reportedAt: string;
  description: string;
}): string {
  return JSON.stringify({
    promptVersion: COMPLAINT_MESSAGE_PROMPT_VERSION,
    report: input,
    instructions:
      'Draft a polite, factual municipal pollution complaint message (for Sameer/CPCB/municipal helpline) with location, time, and smoke type. Never include personal phone/email details and never promise that authorities will act.',
  });
}
