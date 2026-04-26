import { describe, it, expect } from 'vitest';
import { computeProgress } from './planProgress';

describe('computeProgress', () => {
  // Case 1: fresh plan — 0 completed, durationWeeks=3, planDayCount=3
  it('returns day=0, week=1, total=9 for a fresh plan (0 completed)', () => {
    const result = computeProgress({ completedSessions: 0, durationWeeks: 3, planDayCount: 3 });
    expect(result.completedSessions).toBe(0);
    expect(result.totalSessions).toBe(9);
    expect(result.currentDayIndex).toBe(0);
    expect(result.currentWeek).toBe(1);
  });

  // Case 2: exactly one cycle done — 3 of 9 completed
  it('returns day=0, week=2, total=9 when exactly planDayCount sessions done', () => {
    const result = computeProgress({ completedSessions: 3, durationWeeks: 3, planDayCount: 3 });
    expect(result.completedSessions).toBe(3);
    expect(result.totalSessions).toBe(9);
    expect(result.currentDayIndex).toBe(0);
    expect(result.currentWeek).toBe(2);
  });

  // Case 3: full plan done — 9 of 9, week clamped to durationWeeks=3
  it('returns day=0, week=3 (clamped) when full plan completed (9 sessions)', () => {
    const result = computeProgress({ completedSessions: 9, durationWeeks: 3, planDayCount: 3 });
    expect(result.completedSessions).toBe(9);
    expect(result.totalSessions).toBe(9);
    expect(result.currentDayIndex).toBe(0);
    expect(result.currentWeek).toBe(3);
  });

  // Case 4: over-cycle — 10 sessions on a 9-session plan
  it('returns day=1, week=3 (clamped) when user goes beyond totalSessions', () => {
    const result = computeProgress({ completedSessions: 10, durationWeeks: 3, planDayCount: 3 });
    expect(result.completedSessions).toBe(10);
    expect(result.totalSessions).toBe(9);
    expect(result.currentDayIndex).toBe(1);
    expect(result.currentWeek).toBe(3);
  });

  // Case 5: defensive — planDayCount=0 must not divide by zero
  it('returns day=0, week=1, total=0 when planDayCount is 0 (defensive)', () => {
    const result = computeProgress({ completedSessions: 0, durationWeeks: 3, planDayCount: 0 });
    expect(result.completedSessions).toBe(0);
    expect(result.totalSessions).toBe(0);
    expect(result.currentDayIndex).toBe(0);
    expect(result.currentWeek).toBe(1);
  });
});
