// Thin OpenRouter wrapper. Throws OpenRouterError on any failure so the
// orchestrator can catch and fall back uniformly.
import { workoutSchema, OpenRouterError, type WorkoutSuggestion } from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const TIMEOUT_MS = 20_000;
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

// ─── Types ────────────────────────────────────────────────────────────────────

type ChatMessage = { role: 'system' | 'user'; content: string };

export type OpenRouterCallResult = {
  workout: WorkoutSuggestion;
  model: string;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Strip ```json ... ``` fences if present (some models wrap JSON despite response_format).
function stripCodeFences(s: string): string {
  const trimmed = s.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function callOpenRouter(messages: ChatMessage[]): Promise<OpenRouterCallResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  // Caller (orchestrator) should already have checked, but defense-in-depth:
  if (!apiKey) throw new OpenRouterError('OPENROUTER_API_KEY is not set');

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

  const body = {
    model,
    messages,
    response_format: { type: 'json_object' as const },
    temperature: 0.4,
  };

  let res: Response;
  try {
    res = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.OPENROUTER_REFERER || 'http://localhost:4000',
        'X-Title': 'Personal Workout Tracker',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS), // Node 20+
    });
  } catch (e) {
    throw new OpenRouterError('OpenRouter request failed', e);
  }

  if (!res.ok) {
    throw new OpenRouterError(`OpenRouter HTTP ${res.status}`);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch (e) {
    throw new OpenRouterError('OpenRouter returned non-JSON envelope', e);
  }

  const content =
    (json as { choices?: Array<{ message?: { content?: string } }> }).choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new OpenRouterError('OpenRouter envelope missing choices[0].message.content');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripCodeFences(content));
  } catch (e) {
    throw new OpenRouterError('OpenRouter content is not valid JSON', e);
  }

  const result = workoutSchema.safeParse(parsed);
  if (!result.success) {
    throw new OpenRouterError(`OpenRouter output failed schema validation: ${result.error.issues[0]?.message ?? 'unknown'}`);
  }

  return { workout: result.data, model };
}
