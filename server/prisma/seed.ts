import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.appMeta.upsert({
    where: { key: 'seeded_at' },
    update: { value: new Date().toISOString() },
    create: { key: 'seeded_at', value: new Date().toISOString() },
  });
  // eslint-disable-next-line no-console
  console.log('[seed] ok');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
