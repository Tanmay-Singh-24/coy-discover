import { getDb } from "@/lib/db";
import { recordSwipe } from "@/lib/discover";
import { errorResponse, json, swipeErrorResponse } from "@/lib/http";
import { currentUserId } from "@/lib/session";

/**
 * POST /swipe  { "profileId": "p03", "direction": "like" | "pass" }
 * -> { "match": false }  or  { "match": true, "matchedAt": "..." }
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Body must be JSON", 400);
  }
  const { profileId, direction } = (body ?? {}) as Record<string, unknown>;

  try {
    return json(recordSwipe(getDb(), currentUserId(), profileId, direction));
  } catch (err) {
    return swipeErrorResponse(err);
  }
}
