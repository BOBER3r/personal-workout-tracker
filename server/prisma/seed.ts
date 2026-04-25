import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import data from './data/exercises.json';

const prisma = new PrismaClient();

type SeedExercise = {
  slug: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  mechanic?: string | null;
  instructions?: string | null;
  mediaUrl?: string | null;
};

const exercises = (data as { __meta: unknown; exercises: SeedExercise[] }).exercises;

async function main() {
  await prisma.appMeta.upsert({
    where: { key: 'seeded_at' },
    update: { value: new Date().toISOString() },
    create: { key: 'seeded_at', value: new Date().toISOString() },
  });
  // eslint-disable-next-line no-console
  console.log('[seed] ok');

  let inserted = 0;
  let updated = 0;
  for (const ex of exercises) {
    const result = await prisma.exercise.upsert({
      where: { slug: ex.slug },
      update: {
        name: ex.name,
        primaryMuscle: ex.primaryMuscle,
        secondaryMuscles: ex.secondaryMuscles ?? [],
        equipment: ex.equipment,
        mechanic: ex.mechanic ?? null,
        instructions: ex.instructions ?? null,
        mediaUrl: ex.mediaUrl ?? null,
      },
      create: {
        slug: ex.slug,
        name: ex.name,
        primaryMuscle: ex.primaryMuscle,
        secondaryMuscles: ex.secondaryMuscles ?? [],
        equipment: ex.equipment,
        mechanic: ex.mechanic ?? null,
        instructions: ex.instructions ?? null,
        mediaUrl: ex.mediaUrl ?? null,
      },
      select: { createdAt: true },
    });
    if (Date.now() - result.createdAt.getTime() < 5000) inserted++;
    else updated++;
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] exercises: inserted=${inserted} updated=${updated} total=${exercises.length}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
