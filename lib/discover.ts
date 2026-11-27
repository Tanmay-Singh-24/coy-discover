import { inTransaction, type Db } from "./db";

export type Direction = "like" | "pass";

/** The only shape of another person that ever leaves the server. */
export interface PublicProfile {
  id: string;
  name: string;
  age: number;
  photo: string;
  bio: string;
  college: string;
  city: string;
  interests: string[];
}

export interface Match {
  profile: PublicProfile;
  matchedAt: string;
}

/**
 * The swipe result deliberately carries one bit. A like or pass that does
 * not complete a match must look exactly the same whether or not the other
 * person liked you; anything extra here would let the client tell them apart.
 */
export type SwipeResult = { match: false } | { match: true; matchedAt: string };

export type SwipeErrorCode = "INVALID_DIRECTION" | "INVALID_PROFILE" | "NOT_FOUND" | "ALREADY_SWIPED";

export class SwipeError extends Error {
  constructor(
    public code: SwipeErrorCode,
    message: string,
  ) {
    super(message);
  }
}

interface UserRow {
  id: string;
  name: string;
  age: number;
  photo: string;
  bio: string;
  college: string;
  city: string;
  interests: string;
}

// Explicit column list: adding a private column to `users` later can't
// silently leak through a SELECT *.
const PUBLIC_COLUMNS = "u.id, u.name, u.age, u.photo, u.bio, u.college, u.city, u.interests";

function toPublic(row: UserRow): PublicProfile {
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    photo: row.photo,
    bio: row.bio,
    college: row.college,
    city: row.city,
    interests: JSON.parse(row.interests) as string[],
  };
}

/**
 * Stable per-viewer ordering (FNV-1a over "viewer:profile").
 *
 * Feed order is the easiest place to leak likes by accident: many apps
 * push people who already liked you to the front. On Coy that would make
 * the first few cards a tell, so order depends only on the two ids and
 * never on anyone's swipes.
 */
export function feedRank(viewerId: string, profileId: string): number {
  let h = 0x811c9dc5;
  const s = `${viewerId}:${profileId}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function getFeed(db: Db, userId: string, limit?: number): PublicProfile[] {
  const rows = db
    .prepare(
      `SELECT ${PUBLIC_COLUMNS}
         FROM users u
        WHERE u.id <> ?
          AND NOT EXISTS (
                SELECT 1 FROM swipes s
                 WHERE s.swiper_id = ? AND s.target_id = u.id)`,
    )
    .all(userId, userId) as unknown as UserRow[];

  const ordered = rows
    .map(toPublic)
    .sort((a, b) => feedRank(userId, a.id) - feedRank(userId, b.id) || a.id.localeCompare(b.id));
  return limit === undefined ? ordered : ordered.slice(0, limit);
}

export function recordSwipe(
  db: Db,
  userId: string,
  targetId: unknown,
  direction: unknown,
  now: () => Date = () => new Date(),
): SwipeResult {
  if (direction !== "like" && direction !== "pass") {
    throw new SwipeError("INVALID_DIRECTION", 'direction must be "like" or "pass"');
  }
  if (typeof targetId !== "string" || targetId.length === 0 || targetId === userId) {
    throw new SwipeError("INVALID_PROFILE", "profileId must be another user's id");
  }

  return inTransaction(db, () => {
    const exists = db.prepare("SELECT 1 FROM users WHERE id = ?").get(targetId);
    if (!exists) throw new SwipeError("NOT_FOUND", "No such profile");

    // A second swipe is refused rather than overwriting the first. Otherwise
    // a pass could be flipped to a like later, after the fact.
    const already = db.prepare("SELECT 1 FROM swipes WHERE swiper_id = ? AND target_id = ?").get(userId, targetId);
    if (already) throw new SwipeError("ALREADY_SWIPED", "You have already swiped on this profile");

    const at = now().toISOString();
    db.prepare("INSERT INTO swipes (swiper_id, target_id, direction, created_at) VALUES (?, ?, ?, ?)").run(
      userId,
      targetId,
      direction,
      at,
    );

    if (direction === "pass") return { match: false };

    const likedBack = db
      .prepare("SELECT 1 FROM swipes WHERE swiper_id = ? AND target_id = ? AND direction = 'like'")
      .get(targetId, userId);
    if (!likedBack) return { match: false };

    const [a, b] = userId < targetId ? [userId, targetId] : [targetId, userId];
    db.prepare("INSERT OR IGNORE INTO matches (user_a, user_b, created_at) VALUES (?, ?, ?)").run(a, b, at);
    return { match: true, matchedAt: at };
  });
}

export function getMatches(db: Db, userId: string): Match[] {
  const rows = db
    .prepare(
      `SELECT ${PUBLIC_COLUMNS}, m.created_at AS matched_at
         FROM matches m
         JOIN users u ON u.id = CASE WHEN m.user_a = ? THEN m.user_b ELSE m.user_a END
        WHERE m.user_a = ? OR m.user_b = ?
        ORDER BY m.created_at DESC, u.id`,
    )
    .all(userId, userId, userId) as unknown as (UserRow & { matched_at: string })[];

  return rows.map((r) => ({ profile: toPublic(r), matchedAt: r.matched_at }));
}
