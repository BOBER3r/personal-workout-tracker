import { describe, it, expect } from 'vitest';
import { shouldDeactivatePlan } from './planAutoComplete';

describe('shouldDeactivatePlan', () => {
  // Core fixture: durationWeeks=2, planDayCount=3 → totalSessions=6

  it('returns shouldDeactivate=false and totalSessions=6 for the 5th completion (below threshold)', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 2, planDayCount: 3, completedSessions: 5 });
    expect(result.totalSessions).toBe(6);
    expect(result.shouldDeactivate).toBe(false);
  });

  it('returns shouldDeactivate=true and totalSessions=6 for the 6th completion (at threshold)', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 2, planDayCount: 3, completedSessions: 6 });
    expect(result.totalSessions).toBe(6);
    expect(result.shouldDeactivate).toBe(true);
  });

  it('returns shouldDeactivate=true for the 7th completion (past threshold — idempotent)', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 2, planDayCount: 3, completedSessions: 7 });
    expect(result.totalSessions).toBe(6);
    expect(result.shouldDeactivate).toBe(true);
  });

  it('returns shouldDeactivate=false when planDayCount is 0 (defensive — no divide-by-zero)', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 8, planDayCount: 0, completedSessions: 0 });
    expect(result.totalSessions).toBe(0);
    expect(result.shouldDeactivate).toBe(false);
  });

  it('returns shouldDeactivate=false when completedSessions is 0 (fresh plan)', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 4, planDayCount: 3, completedSessions: 0 });
    expect(result.totalSessions).toBe(12);
    expect(result.shouldDeactivate).toBe(false);
  });

  it('handles single-day plans correctly', () => {
    const result = shouldDeactivatePlan({ durationWeeks: 1, planDayCount: 1, completedSessions: 1 });
    expect(result.totalSessions).toBe(1);
    expect(result.shouldDeactivate).toBe(true);
  });
});
