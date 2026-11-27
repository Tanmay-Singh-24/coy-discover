"use client";

import { motion } from "framer-motion";
import type { Match } from "@/lib/api";
import { ArrowLeftIcon, HeartIcon, LockIcon } from "../Icons";

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

interface Props {
  matches: Match[] | null;
  error: boolean;
  onBack: () => void;
  onRetry: () => void;
}

export function MatchesView({ matches, error, onBack, onRetry }: Props) {
  return (
    <motion.section
      aria-label="Matches"
      className="absolute inset-0 z-20 flex flex-col bg-bg"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
    >
      <header className="flex h-14 shrink-0 items-center gap-2 px-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Discover"
          className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-black/5"
        >
          <ArrowLeftIcon />
        </button>
        <h1 className="text-xl font-extrabold">Matches</h1>
        {matches && matches.length > 0 && (
          <span className="ml-1 rounded-full bg-rose/10 px-2 py-0.5 text-xs font-bold text-rose">{matches.length}</span>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {error ? (
          <div className="mt-16 text-center">
            <p className="text-muted">Couldn&rsquo;t load your matches.</p>
            <button type="button" onClick={onRetry} className="mt-3 font-bold text-rose">
              Try again
            </button>
          </div>
        ) : matches === null ? (
          <ul className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-[84px] animate-pulse rounded-2xl bg-surface" />
            ))}
          </ul>
        ) : matches.length === 0 ? (
          <div className="mx-auto mt-20 max-w-[280px] text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-rose/10 text-rose">
              <HeartIcon width={30} height={30} />
            </div>
            <h2 className="mt-4 text-lg font-bold">No matches yet</h2>
            <p className="mt-1 text-sm text-muted">
              When someone you liked likes you back, they&rsquo;ll show up here.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {matches.map(({ profile, matchedAt }, i) => (
              <motion.li
                key={profile.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.04 }}
                className="flex items-center gap-3.5 rounded-2xl bg-surface p-3 shadow-[0_1px_0_var(--line)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
                <img src={profile.photo} alt="" className="h-[60px] w-[60px] shrink-0 rounded-full object-cover object-top" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-bold">
                      {profile.name}, <span className="font-medium">{profile.age}</span>
                    </p>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(matchedAt)}</span>
                  </div>
                  <p className="truncate text-sm text-muted">
                    {profile.college} · {profile.city}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">{profile.interests.join(" · ")}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        )}

        <p className="mx-auto mt-8 flex max-w-[300px] items-start gap-2 text-xs text-muted">
          <LockIcon width={14} height={14} className="mt-px shrink-0" />
          Only mutual likes appear here. Coy never shows who liked you unless you liked them too.
        </p>
      </div>
    </motion.section>
  );
}
