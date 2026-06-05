import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const CODES = [
  { code: "CAREER-ALPHA-001", label: "Beta User 1" },
  { code: "CAREER-ALPHA-002", label: "Beta User 2" },
  { code: "CAREER-ALPHA-003", label: "Beta User 3" },
  { code: "CAREER-ALPHA-004", label: "Beta User 4" },
  { code: "CAREER-ALPHA-005", label: "Beta User 5" },
  { code: "CAREER-BETA-001", label: "Beta User 6" },
  { code: "CAREER-BETA-002", label: "Beta User 7" },
  { code: "CAREER-BETA-003", label: "Beta User 8" },
  { code: "ADMIN-MASTER-001", label: "Primary Admin" },
  { code: "ADMIN-MASTER-002", label: "Secondary Admin" },
];

async function main() {
  console.log("Seeding access codes...");

  for (const entry of CODES) {
    await db.accessCode.upsert({
      where: { code: entry.code },
      update: {},
      create: {
        code: entry.code,
        label: entry.label,
        status: "AVAILABLE",
      },
    });
  }

  console.log(`Seeded ${CODES.length} access codes.`);
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
