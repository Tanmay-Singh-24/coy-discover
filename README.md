# Coy Discover

A swipe-based **Discover** tab for Coy, built as a standalone Next.js app. The tab bar has a blank **Home** tab (standing in for Coy's existing app) and the **Discover** tab, where you swipe through profiles, get an "It's a match!" screen when a like is mutual, and see a list of your matches.

Coy's promise is that nobody finds out you like them unless they like you back. Most of the design choices below follow from that.

Part A of the assignment (notes from using Coy, and two suggested features) is in [docs/PART_A.md](docs/PART_A.md).

## Run it

Requires **Node 22.13+** (the app uses Node's built-in `node:sqlite`, so there are no native modules to compile).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 34 backend tests
```

The SQLite database is created and seeded at `data/coy.db` on first request. To start over, use **Reset demo data** on the empty state, call `POST /reset`, or delete the `data/` folder.

**Demo tip:** 10 of the 32 seeded profiles have already liked you, spread through the deck. Like a few profiles and a match will come up within the first several cards.

## Features

- **Swipe deck**: one card at a time, with the next two peeking out underneath. Drag right to like and left to pass (touch or mouse), or use the buttons. On desktop the ← and → keys work too. LIKE and PASS stamps fade in as you drag; a short drag snaps back, and a long drag or a quick flick commits.
- **Feedback**: every swipe animates the card off screen and shows a toast. A like that doesn't match says *"If it's mutual, you'll both know"*, so the user is reminded that their like stays private. On phones each swipe also gives a light haptic tick.
- **It's a match!**: a full-screen moment shown only when the like is mutual, with links to keep swiping or see your matches.
- **Matches view**: mutual matches only, newest first, with a count badge on the Discover header.
- **Empty state**: shown once you've seen everyone, with a shortcut to your matches.
- **Persistence**: swipes and matches live in SQLite, so they survive reloads and server restarts. Swipes are optimistic: the card leaves at once, and if the request fails it comes back with an error toast.

## API

All responses are JSON with `Cache-Control: no-store`. There's no auth: every route acts as the single logged-in user, through one `currentUserId()` function (`lib/session.ts`), which is where a real session lookup would go.

| Method | Path | Body / query | Response |
|---|---|---|---|
| `GET` | `/feed` | `?limit=1..100` (optional) | `{ profiles: Profile[] }`: profiles you haven't swiped on |
| `POST` | `/swipe` | `{ profileId, direction: "like" \| "pass" }` | `{ match: false }` or `{ match: true, matchedAt }` |
| `GET` | `/matches` | | `{ matches: { profile, matchedAt }[] }`, newest first |
| `POST` | `/reset` | | `{ ok: true }`: demo helper that reseeds (set `DISABLE_RESET=1` to turn it off) |

`Profile` is `{ id, name, age, photo, bio, college, city, interests[] }`.

Errors look like `{ error: { code, message } }`:

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_JSON`, `INVALID_DIRECTION`, `INVALID_PROFILE`, `INVALID_LIMIT` | malformed input, or swiping on yourself |
| 404 | `NOT_FOUND` | no such profile |
| 409 | `ALREADY_SWIPED` | you've already swiped on this profile |

```bash
curl localhost:3000/feed?limit=1
curl -X POST localhost:3000/swipe -H 'content-type: application/json' \
     -d '{"profileId":"p03","direction":"like"}'
curl localhost:3000/matches
```

## Privacy: how the API keeps inbound likes secret

Matching only works if the server knows who liked you. The job is to make sure none of that leaks before it's mutual, including through side channels. These are the cases I designed for, and each one has a test in `test/discover.test.ts`:

1. **Feed order is not a tell.** Many dating apps move people who already liked you to the front of the deck. On Coy that would make the first few cards a giveaway. The feed is ordered by a stable hash of `(viewer id, profile id)` and ignores swipes entirely. A test removes every inbound like and checks that the order doesn't change.
2. **Feed payloads carry public fields only.** Queries name their columns (no `SELECT *`), so a private column added later can't slip through. A test checks the exact set of keys, and another checks the raw JSON contains no like or pass data.
3. **A swipe response carries one bit.** A pass always returns `{ match: false }`, whether or not they liked you. A like that doesn't match returns the same `{ match: false }` whether they ignored you or passed on you. Tests compare those responses for equality.
4. **No re-swiping.** A repeat swipe gets a `409` instead of overwriting the first one. Otherwise you could pass on someone and later flip it to a like after the fact. The error is identical whether or not they liked you.
5. **Matches are mutual in both orders.** If you like someone first and they like you back later, the match is created at their swipe. One-sided likes, in either direction, never show up in `/matches`.
6. **No caching.** `no-store` on every response, so a shared device or proxy can't serve someone else's feed.
7. **Placeholder photos aren't real people.** The avatars are generated illustrations (DiceBear "notionists", CC0) committed to `public/avatars/`. No stock photos of real faces sit in a dating context, and nothing loads from a third-party image host.

## Architecture

```
app/
  page.tsx               tab shell (client)
  feed/route.ts          GET  /feed
  swipe/route.ts         POST /swipe
  matches/route.ts       GET  /matches
  reset/route.ts         POST /reset
lib/
  discover.ts            getFeed / recordSwipe / getMatches: all the rules live here
  db.ts                  SQLite connection, schema, seeding, transactions
  seed-data.ts           32 mock profiles (+ which ones already liked you)
  http.ts, session.ts    JSON helpers, error → status mapping, current user
  api.ts                 typed browser client
components/
  AppShell.tsx           tab bar (Home | Discover)
  discover/              DiscoverTab, SwipeCard, MatchOverlay, MatchesView
test/
  discover.test.ts       domain rules, privacy, persistence
  api.test.ts            route handlers: status codes, payloads, headers
```

**Data model.** `users`; `swipes(swiper_id, target_id, direction)` with a primary key on the pair, so "never shown again" is enforced by the database and not just the UI; and `matches(user_a, user_b)` stored once per pair (`user_a < user_b`). Seeded inbound likes are ordinary rows in `swipes`, so the matching code has no demo-only path. `recordSwipe` runs in a single `BEGIN IMMEDIATE` transaction: validate, insert the swipe, check for a reciprocal like, insert the match.

**Why the route handlers are thin.** The rules live in `lib/discover.ts` as plain functions over a database handle. Tests run them against an in-memory SQLite database in milliseconds, and the routes only parse input and map errors to status codes.

**Stack.** Next.js 16 (App Router, route handlers), React 19, Tailwind CSS 4, Framer Motion for drag and animation, `node:sqlite`, Vitest.

## Trade-offs and next steps

- **Single process.** A file-backed SQLite database fits the brief. Serverless hosts like Vercel don't keep a writable disk, so deploying there would mean swapping `lib/db.ts` for Postgres (e.g. Neon). The `swipes`/`matches` schema carries over as-is.
- **No undo.** "Never show a swiped profile again" and undo pull against each other. Undoing a *pass* is harmless. Undoing a *like* would let someone like, see whether it matched, and take it back, which is a way to test who liked you. If I added undo I'd allow it for passes only.
- **Fixed feed size.** With 32 profiles the whole feed comes back at once. At real scale `/feed` would page with a cursor (the stable hash ordering already makes that easy), and the client would prefetch when the deck gets low.
- **Things a real version needs:** rate limiting on `/swipe`; blocking and reporting; filtering by age, distance and preferences; and match notifications that don't reveal timing (e.g. not firing the instant someone swipes).
