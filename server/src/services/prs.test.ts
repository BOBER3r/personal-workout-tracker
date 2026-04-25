import { describe, it, expect } from 'vitest';
import {
  computeExerciseSeries,
  computeSetPRFlags,
  epleyE1RM,
  type SetWithContext,
} from './prs';

// ─── Test helpers ──────────────────────────────────────────────────────────────

function makeSet(opts: {
  id: string;
  exerciseId: string;
  workoutId: string;
  date: string;
  weOrder: number;
  setOrder: number;
  reps: number;
  weight: number;
}): SetWithContext {
  return {
    id: opts.id,
    order: opts.setOrder,
    reps: opts.reps,
    weight: opts.weight,
    workoutExercise: {
      exerciseId: opts.exerciseId,
      order: opts.weOrder,
      workout: { id: opts.workoutId, date: new Date(opts.date) },
    },
  };
}

// ─── epleyE1RM ────────────────────────────────────────────────────────────────

describe('epleyE1RM', () => {
  it('returns 0 when reps is 0', () => {
    expect(epleyE1RM(100, 0)).toBe(0);
  });

  it('100 × 5 → 100 * (1 + 5/30) ≈ 116.666…', () => {
    expect(epleyE1RM(100, 5)).toBeCloseTo(100 * (1 + 5 / 30), 5);
  });

  it('80 × 10 → 80 * (1 + 10/30)', () => {
    expect(epleyE1RM(80, 10)).toBeCloseTo(80 * (1 + 10 / 30), 5);
  });
});

// ─── computeSetPRFlags ────────────────────────────────────────────────────────

describe('computeSetPRFlags', () => {
  it('first-ever set is BOTH a weight PR and a reps PR', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
    ];
    const result = computeSetPRFlags(sets);
    expect(result[0].isPRWeight).toBe(true);
    expect(result[0].isPRReps).toBe(true);
  });

  it('surpassing weight is a weight PR but NOT necessarily a reps PR (different reps)', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 80 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-21T10:00:00Z', weOrder: 1, setOrder: 1, reps: 3, weight: 85 }),
    ];
    const result = computeSetPRFlags(sets);
    // First set: PR for both (first ever)
    expect(result[0].isPRWeight).toBe(true);
    expect(result[0].isPRReps).toBe(true);
    // Second set: weight PR (85 > 80), but NOT a reps PR at 85 (first time at 85 → reps PR actually)
    expect(result[1].isPRWeight).toBe(true);
    // reps at 85kg: no prior history at 85 → 3 > -Inf → true
    expect(result[1].isPRReps).toBe(true);
  });

  it('equal weight + more reps = reps PR (not weight PR)', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 80 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-21T10:00:00Z', weOrder: 1, setOrder: 1, reps: 6, weight: 80 }),
    ];
    const result = computeSetPRFlags(sets);
    expect(result[1].isPRWeight).toBe(false);  // 80 not > 80
    expect(result[1].isPRReps).toBe(true);     // 6 > 5 at 80kg
  });

  it('lower weight + lower reps at that weight = no PR', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-21T10:00:00Z', weOrder: 1, setOrder: 1, reps: 10, weight: 75 }),
    ];
    const result = computeSetPRFlags(sets);
    expect(result[1].isPRWeight).toBe(false); // 75 < 100
    // reps at 75kg: first time → 10 > -Inf → is a reps PR at that weight
    expect(result[1].isPRReps).toBe(true);
  });

  it('duplicate set (same weight, same reps) — only the first is a PR', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-21T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
    ];
    const result = computeSetPRFlags(sets);
    // First: both PRs (first ever)
    expect(result[0].isPRWeight).toBe(true);
    expect(result[0].isPRReps).toBe(true);
    // Second: NOT PRs (100 not > 100, 5 not > 5 at 100)
    expect(result[1].isPRWeight).toBe(false);
    expect(result[1].isPRReps).toBe(false);
  });

  it('per-exercise isolation — different exercises track independently', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
      makeSet({ id: 's2', exerciseId: 'e2', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 2, setOrder: 1, reps: 5, weight: 60 }),
    ];
    const result = computeSetPRFlags(sets);
    // Both are first-ever for their respective exercises
    expect(result[0].isPRWeight).toBe(true);
    expect(result[1].isPRWeight).toBe(true);
  });

  it('correctly handles the scenario: 80×5, 80×6 (reps PR), 85×3 (weight PR), 75×10 (no weight PR)', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 80 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 2, reps: 6, weight: 80 }),
      makeSet({ id: 's3', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-21T10:00:00Z', weOrder: 1, setOrder: 1, reps: 3, weight: 85 }),
      makeSet({ id: 's4', exerciseId: 'e1', workoutId: 'w3', date: '2026-04-22T10:00:00Z', weOrder: 1, setOrder: 1, reps: 10, weight: 75 }),
    ];
    const result = computeSetPRFlags(sets);
    // s1: first ever → both PRs
    expect(result[0].isPRWeight).toBe(true);
    expect(result[0].isPRReps).toBe(true);
    // s2: 80 not > 80 → no weight PR; 6 > 5 at 80 → reps PR
    expect(result[1].isPRWeight).toBe(false);
    expect(result[1].isPRReps).toBe(true);
    // s3: 85 > 80 → weight PR; first at 85 → reps PR at that weight
    expect(result[2].isPRWeight).toBe(true);
    expect(result[2].isPRReps).toBe(true);
    // s4: 75 < 85 → no weight PR; first at 75 → reps PR at that weight
    expect(result[3].isPRWeight).toBe(false);
    expect(result[3].isPRReps).toBe(true);
  });
});

// ─── computeExerciseSeries ────────────────────────────────────────────────────

describe('computeExerciseSeries', () => {
  it('returns [] for empty input', () => {
    expect(computeExerciseSeries([])).toEqual([]);
  });

  it('skips sets with reps === 0', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 0, weight: 100 }),
    ];
    expect(computeExerciseSeries(sets)).toEqual([]);
  });

  it('aggregates per day with maxWeight, maxReps, e1RM and sorts ascending', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-22T10:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 100 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-22T10:00:00Z', weOrder: 1, setOrder: 2, reps: 3, weight: 110 }),
      makeSet({ id: 's3', exerciseId: 'e1', workoutId: 'w2', date: '2026-04-20T10:00:00Z', weOrder: 1, setOrder: 1, reps: 8, weight: 80 }),
    ];
    const result = computeExerciseSeries(sets);
    expect(result).toHaveLength(2);
    // Sorted ascending by date
    expect(result[0].date).toBe('2026-04-20');
    expect(result[0].maxWeight).toBe(80);
    expect(result[0].maxReps).toBe(8);
    expect(result[0].e1RM).toBeCloseTo(epleyE1RM(80, 8), 5);

    expect(result[1].date).toBe('2026-04-22');
    expect(result[1].maxWeight).toBe(110); // max of 100, 110
    expect(result[1].maxReps).toBe(5);     // max of 5, 3
    expect(result[1].e1RM).toBeCloseTo(Math.max(epleyE1RM(100, 5), epleyE1RM(110, 3)), 5);
  });

  it('returns one point per unique UTC day', () => {
    const sets = [
      makeSet({ id: 's1', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T07:00:00Z', weOrder: 1, setOrder: 1, reps: 5, weight: 80 }),
      makeSet({ id: 's2', exerciseId: 'e1', workoutId: 'w1', date: '2026-04-20T20:00:00Z', weOrder: 1, setOrder: 2, reps: 6, weight: 80 }),
    ];
    const result = computeExerciseSeries(sets);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe('2026-04-20');
    expect(result[0].maxReps).toBe(6);
  });
});
