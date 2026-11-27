import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { feedRank, getFeed, getMatches, recordSwipe, SwipeError } from "@/lib/discover";
import { ME, SEED_PROFILES } from "@/lib/seed-data";

const me = ME.id;
const likers = SEED_PROFILES.filter((p) => p.likedYou).map((p) => p.id);
const passers = SEED_PROFILES.filter((p) => p.passedYou).map((p) => p.id);
const neutral = SEED_PROFILES.filter((p) => !p.likedYou && !p.passedYou).map((p) => p.id);

let db: Db;
beforeEach(() => {
  db = openDb(":memory:");
});

function swipeError(fn: () => unknown) {
  try {
    fn();
  } catch (err) {
    if (err instanceof SwipeError) return err.code;
    throw err;
  }
  throw new Error("expected a SwipeError");
}

describe("seed data", () => {
  it("has at least 30 complete profiles", () => {
    const feed = getFeed(db, me);
    expect(feed.length).toBeGreaterThanOrEqual(30);
    for (const p of feed) {
      expect(p.name).toBeTruthy();
      expect(p.age).toBeGreaterThanOrEqual(18);
      expect(p.photo).toMatch(/^\/avatars\/p\d+\.svg$/);
      expect(p.bio).toBeTruthy();
      expect(p.college || p.city).toBeTruthy();
      expect(p.interests.length).toBeGreaterThan(0);
    }
  });

  it("includes profiles that already liked the user, so a demo can produce matches", () => {
    expect(likers.length).toBeGreaterThanOrEqual(5);
  });

  it("starts with no matches", () => {
    expect(getMatches(db, me)).toEqual([]);
  });
});

describe("feed", () => {
  it("never contains the user themself", () => {
    expect(getFeed(db, me).map((p) => p.id)).not.toContain(me);
  });

  it("drops a profile once it is liked or passed, and it never returns", () => {
    const [a, b] = getFeed(db, me);
    recordSwipe(db, me, a.id, "like");
    recordSwipe(db, me, b.id, "pass");
    const ids = getFeed(db, me).map((p) => p.id);
    expect(ids).not.toContain(a.id);
    expect(ids).not.toContain(b.id);
    expect(ids).toHaveLength(SEED_PROFILES.length - 2);
  });

  it("is empty once every profile has been swiped", () => {
    for (const p of getFeed(db, me)) recordSwipe(db, me, p.id, "pass");
    expect(getFeed(db, me)).toEqual([]);
  });

  it("honours limit", () => {
    expect(getFeed(db, me, 5)).toHaveLength(5);
  });

  it("is in the same order on every call", () => {
    expect(getFeed(db, me)).toEqual(getFeed(db, me));
  });
});

describe("matching", () => {
  it("matches when the user likes someone who already liked them", () => {
    const res = recordSwipe(db, me, likers[0], "like");
    expect(res.match).toBe(true);
    expect(getMatches(db, me).map((m) => m.profile.id)).toEqual([likers[0]]);
  });

  it("does not match a one-sided like from the user", () => {
    expect(recordSwipe(db, me, neutral[0], "like")).toEqual({ match: false });
    expect(getMatches(db, me)).toEqual([]);
  });

  it("matches in either order: the other person can like back later", () => {
    recordSwipe(db, me, neutral[0], "like");
    const res = recordSwipe(db, neutral[0], me, "like");
    expect(res.match).toBe(true);
    expect(getMatches(db, me).map((m) => m.profile.id)).toEqual([neutral[0]]);
    expect(getMatches(db, neutral[0]).map((m) => m.profile.id)).toEqual([me]);
  });

  it("does not match when the other person passed on the user", () => {
    expect(recordSwipe(db, me, passers[0], "like")).toEqual({ match: false });
    expect(getMatches(db, me)).toEqual([]);
  });

  it("does not match when the user passes on someone who liked them", () => {
    expect(recordSwipe(db, me, likers[0], "pass")).toEqual({ match: false });
    expect(getMatches(db, me)).toEqual([]);
  });

  it("lists matches newest first", () => {
    let t = Date.parse("2026-11-28T10:00:00Z");
    const clock = () => new Date((t += 60_000));
    recordSwipe(db, me, likers[0], "like", clock);
    recordSwipe(db, me, likers[1], "like", clock);
    expect(getMatches(db, me).map((m) => m.profile.id)).toEqual([likers[1], likers[0]]);
  });
});

describe("validation", () => {
  it("rejects a second swipe on the same profile, so a pass can't become a like", () => {
    recordSwipe(db, me, likers[0], "pass");
    expect(swipeError(() => recordSwipe(db, me, likers[0], "like"))).toBe("ALREADY_SWIPED");
    expect(getMatches(db, me)).toEqual([]);
  });

  it("rejects unknown profiles, self-swipes and bad directions", () => {
    expect(swipeError(() => recordSwipe(db, me, "nobody", "like"))).toBe("NOT_FOUND");
    expect(swipeError(() => recordSwipe(db, me, me, "like"))).toBe("INVALID_PROFILE");
    expect(swipeError(() => recordSwipe(db, me, 42, "like"))).toBe("INVALID_PROFILE");
    expect(swipeError(() => recordSwipe(db, me, likers[0], "superlike"))).toBe("INVALID_DIRECTION");
  });

  it("leaves no partial state behind after a rejected swipe", () => {
    swipeError(() => recordSwipe(db, me, "nobody", "like"));
    expect(getFeed(db, me)).toHaveLength(SEED_PROFILES.length);
  });
});

// The core promise: who liked you stays hidden unless it is mutual.
describe("privacy: inbound likes are never revealed", () => {
  it("feed profiles carry only public fields", () => {
    const keys = ["age", "bio", "city", "college", "id", "interests", "name", "photo"];
    for (const p of getFeed(db, me)) expect(Object.keys(p).sort()).toEqual(keys);
  });

  it("feed order does not depend on who liked the user", () => {
    const withLikes = getFeed(db, me).map((p) => p.id);
    db.exec(`DELETE FROM swipes WHERE target_id = '${me}'`);
    const withoutLikes = getFeed(db, me).map((p) => p.id);
    expect(withLikes).toEqual(withoutLikes);
  });

  it("feed order is a function of the two ids only", () => {
    const ids = getFeed(db, me).map((p) => p.id);
    const expected = [...ids].sort((a, b) => feedRank(me, a) - feedRank(me, b));
    expect(ids).toEqual(expected);
  });

  it("a pass returns the same response whether or not they liked the user", () => {
    expect(recordSwipe(db, me, likers[0], "pass")).toEqual(recordSwipe(db, me, neutral[0], "pass"));
  });

  it("a non-matching like returns the same response whether they ignored or passed on the user", () => {
    expect(recordSwipe(db, me, passers[0], "like")).toEqual(recordSwipe(db, me, neutral[0], "like"));
  });

  it("a repeat swipe fails the same way whether or not they liked the user", () => {
    recordSwipe(db, me, likers[0], "pass");
    recordSwipe(db, me, neutral[0], "pass");
    expect(swipeError(() => recordSwipe(db, me, likers[0], "like"))).toBe(
      swipeError(() => recordSwipe(db, me, neutral[0], "like")),
    );
  });

  it("matches never include one-sided likes in either direction", () => {
    recordSwipe(db, me, neutral[0], "like"); // outbound only
    // likers[] are inbound only until the user swipes on them
    expect(getMatches(db, me)).toEqual([]);
  });
});

describe("persistence", () => {
  it("swipes and matches survive closing and reopening the database", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coy-"));
    const file = path.join(dir, "coy.db");
    try {
      const first = openDb(file);
      recordSwipe(first, me, likers[0], "like");
      recordSwipe(first, me, neutral[0], "pass");
      first.close();

      const second = openDb(file);
      expect(getMatches(second, me).map((m) => m.profile.id)).toEqual([likers[0]]);
      const ids = getFeed(second, me).map((p) => p.id);
      expect(ids).not.toContain(likers[0]);
      expect(ids).not.toContain(neutral[0]);
      second.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
