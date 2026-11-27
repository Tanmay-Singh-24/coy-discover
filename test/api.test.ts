import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/lib/db";
import { SEED_PROFILES } from "@/lib/seed-data";
import { GET as getFeed } from "@/app/feed/route";
import { GET as getMatches } from "@/app/matches/route";
import { POST as reset } from "@/app/reset/route";
import { POST as swipe } from "@/app/swipe/route";

process.env.COY_DB_PATH = ":memory:";

const liker = SEED_PROFILES.find((p) => p.likedYou)!.id;
const neutral = SEED_PROFILES.find((p) => !p.likedYou && !p.passedYou)!.id;

function post(body: unknown) {
  return swipe(
    new Request("http://test/swipe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => closeDb());
afterAll(() => closeDb());

describe("GET /feed", () => {
  it("returns unswiped profiles and is never cached", async () => {
    const res = getFeed(new Request("http://test/feed"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { profiles } = await res.json();
    expect(profiles).toHaveLength(SEED_PROFILES.length);
  });

  it("supports and validates ?limit", async () => {
    expect((await getFeed(new Request("http://test/feed?limit=3")).json()).profiles).toHaveLength(3);
    expect(getFeed(new Request("http://test/feed?limit=0")).status).toBe(400);
    expect(getFeed(new Request("http://test/feed?limit=abc")).status).toBe(400);
  });

  it("does not mention likes anywhere in the payload", async () => {
    const text = await getFeed(new Request("http://test/feed")).text();
    expect(text).not.toMatch(/liked|likes|passed|direction/i);
  });
});

describe("POST /swipe", () => {
  it("returns match:true when it completes a mutual like", async () => {
    const res = await post({ profileId: liker, direction: "like" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.match).toBe(true);
    expect(typeof body.matchedAt).toBe("string");
  });

  it("returns exactly { match: false } otherwise", async () => {
    expect(await (await post({ profileId: neutral, direction: "like" })).json()).toEqual({ match: false });
  });

  it("maps bad input to 4xx with an error code", async () => {
    const cases: [unknown, number, string][] = [
      ["{not json", 400, "INVALID_JSON"],
      [{ profileId: liker, direction: "superlike" }, 400, "INVALID_DIRECTION"],
      [{ direction: "like" }, 400, "INVALID_PROFILE"],
      [{ profileId: "me", direction: "like" }, 400, "INVALID_PROFILE"],
      [{ profileId: "p999", direction: "like" }, 404, "NOT_FOUND"],
    ];
    for (const [body, status, code] of cases) {
      const res = await post(body);
      expect(res.status, JSON.stringify(body)).toBe(status);
      expect((await res.json()).error.code).toBe(code);
    }
  });

  it("returns 409 on a repeat swipe", async () => {
    await post({ profileId: neutral, direction: "pass" });
    const res = await post({ profileId: neutral, direction: "like" });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("ALREADY_SWIPED");
  });
});

describe("GET /matches and persistence", () => {
  it("lists only mutual matches, and swiped profiles leave the feed", async () => {
    await post({ profileId: liker, direction: "like" });
    await post({ profileId: neutral, direction: "like" });

    const { matches } = await getMatches().json();
    expect(matches.map((m: { profile: { id: string } }) => m.profile.id)).toEqual([liker]);

    const { profiles } = await getFeed(new Request("http://test/feed")).json();
    const ids = profiles.map((p: { id: string }) => p.id);
    expect(ids).not.toContain(liker);
    expect(ids).not.toContain(neutral);
  });

  it("POST /reset restores the seed", async () => {
    await post({ profileId: liker, direction: "like" });
    expect((await reset().json()).ok).toBe(true);
    expect((await getMatches().json()).matches).toEqual([]);
    expect((await getFeed(new Request("http://test/feed")).json()).profiles).toHaveLength(SEED_PROFILES.length);
  });
});
