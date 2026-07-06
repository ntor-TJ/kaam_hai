/**
 * Seed reference data for the Kaam Hai Hyderabad launch (trades + localities).
 * Idempotent. Run: pnpm --filter @workspace/scripts run seed  (needs DATABASE_URL,
 * or DB_DRIVER=pglite + PGLITE_DIR for the embedded database).
 */
import { db, seedLocalities, seedReferenceData, seedTrades } from "@workspace/db";

async function main() {
  await seedReferenceData(db);
  console.log(
    `Seeded ${seedTrades.length} trades and ${seedLocalities.length} Hyderabad localities.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
