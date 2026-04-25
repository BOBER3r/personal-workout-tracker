/**
 * Prisma returns Decimal columns (weight, rpe) as Prisma.Decimal objects,
 * which do NOT JSON-serialize as plain numbers — they serialize as objects.
 * We must convert to JS numbers before sending responses.
 *
 * Number(decimalInstance) is safe for workout weights up to 9999.99 kg,
 * which are well within JS float precision.
 */

import type { Set as PrismaSet, WorkoutExercise, Exercise, Workout } from '@prisma/client';

type SetWithDecimalAsNumber = Omit<PrismaSet, 'weight' | 'rpe'> & {
  weight: number;
  rpe: number | null;
};

type WorkoutExerciseWithSets = WorkoutExercise & {
  exercise: Exercise;
  sets: PrismaSet[];
};

type WorkoutWithExercises = Workout & {
  exercises: WorkoutExerciseWithSets[];
};

export function toApiSet(set: PrismaSet): SetWithDecimalAsNumber {
  return {
    ...set,
    weight: Number(set.weight),
    rpe: set.rpe == null ? null : Number(set.rpe),
  };
}

export function toApiWorkoutExercise(we: WorkoutExerciseWithSets) {
  return {
    ...we,
    sets: we.sets.map(toApiSet),
  };
}

export function toApiWorkout(workout: WorkoutWithExercises) {
  return {
    ...workout,
    exercises: workout.exercises.map(toApiWorkoutExercise),
  };
}
