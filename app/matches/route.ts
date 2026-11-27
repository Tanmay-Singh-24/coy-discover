import { getDb } from "@/lib/db";
import { getMatches } from "@/lib/discover";
import { json } from "@/lib/http";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

/** GET /matches — mutual matches only, newest first. */
export function GET() {
  return json({ matches: getMatches(getDb(), currentUserId()) });
}
