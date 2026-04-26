-- AlterTable
ALTER TABLE "Workout" ADD COLUMN "planId" TEXT,
ADD COLUMN "planDayIndex" INTEGER,
ADD COLUMN "completedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "WorkoutExercise" ADD COLUMN "targetSets" INTEGER,
ADD COLUMN "targetReps" INTEGER,
ADD COLUMN "targetRestSeconds" INTEGER;

-- AlterTable
ALTER TABLE "Set" ADD COLUMN "completed" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Workout_userId_planId_completedAt_idx" ON "Workout"("userId", "planId", "completedAt");

-- AddForeignKey
ALTER TABLE "Workout" ADD CONSTRAINT "Workout_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "WorkoutPlan"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
