// Prompt builders. Kept separate so they're trivially unit-testable.
// PII RULE: never include email, userId, names, IPs, or any free-text user
// content. The history we send is date + exercise NAMES ONLY.
import type { RecommendInput, WorkoutHistoryItem } from './types';

// ─── System prompt ────────────────────────────────────────────────────────────

export const SYSTEM_PROMPT =
  'You are a strength-and-conditioning coach. Output ONLY a JSON object matching the provided schema. No prose. No markdown. No commentary.';

// ─── Schema description included in user message ──────────────────────────────

const SCHEMA_DESCRIPTION = `JSON schema (strict):
{
  "title": string (1-200 chars),
  "blocks": [
    {
      "exerciseSlug": string,        // MUST match a slug from the user's exercise library
      "exerciseName": string,
      "sets": integer (1-10),
      "reps": integer (1-50),
      "restSeconds": integer (0-600),
      "notes": string (optional, <=500 chars)
    }
  ] (3-10 items)
}`;

// ─── Public builders ──────────────────────────────────────────────────────────

export function buildUserPrompt(
  input: RecommendInput,
  history: WorkoutHistoryItem[],
): string {
  const historyLines = history.length === 0
    ? '(no prior workouts)'
    : history
        .map((h) => `- ${h.date}: ${h.exerciseNames.join(', ')}`)
        .join('\n');

  return [
    `Goal: ${input.goal}`,
    `Focus muscles: ${input.focus.join(', ')}`,
    `Available equipment: ${input.equipment.join(', ') || '(none specified)'}`,
    `Target duration: ${input.durationMinutes} minutes`,
    '',
    'Recent workouts (most recent first):',
    historyLines,
    '',
    SCHEMA_DESCRIPTION,
    '',
    'Pick 4-7 exercises whose primary muscle is in the focus list and that match the available equipment. Use a sets/reps protocol appropriate for the goal. Output the JSON object only.',
  ].join('\n');
}

export function buildMessages(input: RecommendInput, history: WorkoutHistoryItem[]) {
  return [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    { role: 'user' as const, content: buildUserPrompt(input, history) },
  ];
}
