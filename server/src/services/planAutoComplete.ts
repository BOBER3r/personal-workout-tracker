// Pure auto-complete decision — NO Prisma client, only typed inputs.
// Determines whether a plan should be deactivated after a workout completion.
//
// MATH:
//   totalSessions = durationWeeks * planDayCount
//   shouldDeactivate = completedSessions >= totalSessions (and totalSessions > 0)
//
// DEFENSIVE: planDayCount === 0 → totalSessions === 0 → shouldDeactivate === false
//   (avoids deactivating plans with no days configured, an impossible schema state
//   but guarded here for safety).

// ─── Types ────────────────────────────────────────────────────────────────────

export type AutoCompleteInput = {
  durationWeeks: number;
  planDayCount: number;
  completedSessions: number; // count INCLUDING the just-completed workout
};

export type AutoCompleteResult = {
  totalSessions: number;
  shouldDeactivate: boolean;
};

// ─── Public function ──────────────────────────────────────────────────────────

/**
 * Decide whether a plan should be deactivated after a workout is completed.
 *
 * @param input.durationWeeks   Total plan length in weeks (e.g. 2)
 * @param input.planDayCount    Number of days in the repeating cycle (e.g. 3)
 * @param input.completedSessions  Count of completed sessions INCLUDING the one just completed
 * @returns shouldDeactivate=true when completedSessions >= durationWeeks * planDayCount
 */
export function shouldDeactivatePlan(input: AutoCompleteInput): AutoCompleteResult {
  const { durationWeeks, planDayCount, completedSessions } = input;

  const totalSessions = durationWeeks * planDayCount;

  // Using >= keeps the function idempotent if a stray completion sneaks past the threshold.
  // The route handler guards against re-flipping (plan.isActive check), so this is
  // defense-in-depth only.
  const shouldDeactivate = totalSessions > 0 && completedSessions >= totalSessions;

  return { totalSessions, shouldDeactivate };
}
