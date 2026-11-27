import { getDb, inTransaction, seed } from "@/lib/db";
import { errorResponse, json } from "@/lib/http";

/**
 * POST /reset — demo helper that restores the seed data, so a reviewer can
 * run through the deck again. Disabled when DISABLE_RESET=1.
 */
export function POST() {
  if (process.env.DISABLE_RESET === "1") return errorResponse("DISABLED", "Reset is disabled", 403);
  const db = getDb();
  inTransaction(db, () => seed(db));
  return json({ ok: true });
}
