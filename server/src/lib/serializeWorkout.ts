/**
 * Prisma returns Decimal columns (weight, rpe) as Prisma.Decimal objects,
 * which do NOT JSON-serialize as plain numbers — they serialize as objects.
 * We must convert to JS numbers before sending responses.
 *
 * Number(decimalInstance) is safe for workout weights up to 9999.99 kg,
 * which are well within JS float precision.
 */

import type { Set as PrismaSet, WorkoutExercise, Exercise, Workout } from '@prisma/client';

type ApiSet = Omit<PrismaSet, 'weight' | 'rpe'> & {
  weight: number;
  rpe: number | null;
  completed: boolean;
  isPRWeight?: boolean;
  isPRReps?: boolean;
};

type WorkoutExerciseWithSets = WorkoutExercise & {
  exercise: Exercise;
  sets: PrismaSet[];
};

type WorkoutWithExercises = Workout & {
  exercises: WorkoutExerciseWithSets[];
};

export function toApiSet(
  set: PrismaSet,
  flags?: { isPRWeight: boolean; isPRReps: boolean },
): ApiSet {
  return {
    ...set,
    weight: Number(set.weight),
    rpe: set.rpe == null ? null : Number(set.rpe),
    ...(flags ? { isPRWeight: flags.isPRWeight, isPRReps: flags.isPRReps } : {}),
  };
}

export function toApiWorkoutExercise(
  we: WorkoutExerciseWithSets,
  flagsBySetId?: Map<string, { isPRWeight: boolean; isPRReps: boolean }>,
) {
  return {
    ...we,
    sets: we.sets.map((s) => toApiSet(s, flagsBySetId?.get(s.id))),
  };
}

export function toApiWorkout(
  workout: WorkoutWithExercises,
  flagsBySetId?: Map<string, { isPRWeight: boolean; isPRReps: boolean }>,
) {
  return {
    ...workout,
    exercises: workout.exercises.map((we) => toApiWorkoutExercise(we, flagsBySetId)),
  };
}
