// Pure plan-progress computation — NO Prisma client, only typed inputs.
// Computes the user's position within a repeating plan cycle.
//
// MATH (integer arithmetic — no Decimal):
//   totalSessions   = durationWeeks * planDayCount
//   currentDayIndex = planDayCount === 0 ? 0 : completedSessions % planDayCount
//   currentWeek     = planDayCount === 0
//                       ? 1
//                       : Math.min(
//                           Math.max(1, durationWeeks),
//                           Math.floor(completedSessions / planDayCount) + 1,
//                         )
//
// CLAMPING: currentWeek is clamped to durationWeeks so the UI never shows
// "Week 13 of 12" when a user continues past the plan's end.
//
// DEFENSIVE: planDayCount === 0 is impossible per the schema (days.length >= 1)
// but the function handles it without dividing by zero.

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProgressInput = {
  durationWeeks: number;
  planDayCount: number;
  completedSessions: number;
};

export type ProgressResult = {
  completedSessions: number;
  totalSessions: number;
  currentDayIndex: number;
  currentWeek: number;
};

// ─── Public function ──────────────────────────────────────────────────────────

/**
 * Compute the user's current position in a plan.
 *
 * @param input.durationWeeks  Total plan length in weeks (e.g. 8)
 * @param input.planDayCount   Number of days in the repeating cycle (e.g. 3)
 * @param input.completedSessions  How many workouts the user has completed in this plan
 * @returns Four-field progress snapshot — safe to serialize directly as JSON.
 */
export function computeProgress(input: ProgressInput): ProgressResult {
  const { durationWeeks, planDayCount, completedSessions } = input;

  const totalSessions = durationWeeks * planDayCount;

  if (planDayCount === 0) {
    return {
      completedSessions,
      totalSessions: 0,
      currentDayIndex: 0,
      currentWeek: 1,
    };
  }

  const currentDayIndex = completedSessions % planDayCount;
  const currentWeek = Math.min(
    Math.max(1, durationWeeks),
    Math.floor(completedSessions / planDayCount) + 1,
  );

  return {
    completedSessions,
    totalSessions,
    currentDayIndex,
    currentWeek,
  };
}
