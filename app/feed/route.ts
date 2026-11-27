import { getDb } from "@/lib/db";
import { getFeed } from "@/lib/discover";
import { errorResponse, json } from "@/lib/http";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

/** GET /feed?limit=n — profiles the current user has not swiped on yet. */
export function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("limit");
  let limit: number | undefined;
  if (raw !== null) {
    limit = Number(raw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return errorResponse("INVALID_LIMIT", "limit must be an integer from 1 to 100", 400);
    }
  }
  return json({ profiles: getFeed(getDb(), currentUserId(), limit) });
}
