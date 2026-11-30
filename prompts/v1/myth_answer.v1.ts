import type { MythEntry } from '../../src/types/cleanbreath.ts';

export const MYTH_ANSWER_PROMPT_VERSION = 'myth_answer.v1';

export function buildMythAnswerPrompt(question: string, library: MythEntry[]): string {
  return JSON.stringify({
    promptVersion: MYTH_ANSWER_PROMPT_VERSION,
    question,
    verifiedLibrary: library.map((m) => ({
      id: m.id,
      belief: m.belief,
      verdict: m.verdict,
      explanation: m.explanation,
      sourceLabel: m.sourceLabel,
      sourceUrl: m.sourceUrl,
    })),
    instructions:
      'Answer strictly from verifiedLibrary if the belief matches one of those items. If the question is NOT covered in verifiedLibrary, set verdict to "Not Sure" and state honestly that it is not covered in CleanBreath verified myth checks rather than guessing.',
  });
}
