"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Direction, type Match, type PublicProfile } from "@/lib/api";
import { HeartIcon, LockIcon, RefreshIcon, XIcon } from "../Icons";
import { MatchesView } from "./MatchesView";
import { MatchOverlay } from "./MatchOverlay";
import { SwipeCard } from "./SwipeCard";

const VISIBLE_CARDS = 3;

type Status = "loading" | "ready" | "error";
interface Toast {
  id: number;
  text: string;
  tone: "like" | "pass" | "error";
}

export function DiscoverTab({ active }: { active: boolean }) {
  const [status, setStatus] = useState<Status>("loading");
  const [deck, setDeck] = useState<PublicProfile[]>([]);
  const [exitDir, setExitDir] = useState<Direction>("pass");
  const [matchCount, setMatchCount] = useState(0);
  const [justMatched, setJustMatched] = useState<PublicProfile | null>(null);
  const [showMatches, setShowMatches] = useState(false);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [matchesError, setMatchesError] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [feed, m] = await Promise.all([api.feed(), api.matches()]);
      setDeck(feed);
      setMatchCount(m.length);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    // Initial fetch on mount; setState happens after the awaited requests.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const flash = useCallback((text: string, tone: Toast["tone"]) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const swipe = useCallback(
    (dir: Direction) => {
      const top = deck[0];
      if (!top) return;

      // Optimistic: the card leaves immediately, the request follows.
      setExitDir(dir);
      setDeck((d) => d.filter((p) => p.id !== top.id));
      // Haptic tick on phones. Chrome logs an error if vibrate runs before any user gesture.
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(dir === "like" ? 12 : 6);
      if (dir === "pass") flash(`Passed on ${top.name}`, "pass");

      api.swipe(top.id, dir).then(
        (res) => {
          if (res.match) {
            setToast(null);
            setJustMatched(top);
            setMatchCount((c) => c + 1);
            setMatches(null);
          } else if (dir === "like") {
            flash(`You liked ${top.name}. If it’s mutual, you’ll both know.`, "like");
          }
        },
        (err) => {
          // 409: the server already has this swipe, so the card should stay gone.
          if (err instanceof ApiError && err.status === 409) return;
          setDeck((d) => [top, ...d.filter((p) => p.id !== top.id)]);
          flash("Couldn’t save that swipe. Try again.", "error");
        },
      );
    },
    [deck, flash],
  );

  const openMatches = useCallback(async () => {
    setJustMatched(null);
    setShowMatches(true);
    setMatchesError(false);
    try {
      const m = await api.matches();
      setMatches(m);
      setMatchCount(m.length);
    } catch {
      setMatchesError(true);
    }
  }, []);

  const resetDemo = useCallback(async () => {
    await api.reset();
    setMatches(null);
    await load();
  }, [load]);

  // Arrow keys on desktop.
  useEffect(() => {
    if (!active || justMatched || showMatches || status !== "ready") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowRight") swipe("like");
      if (e.key === "ArrowLeft") swipe("pass");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, justMatched, showMatches, status, swipe]);

  const empty = status === "ready" && deck.length === 0;

  return (
    <section aria-label="Discover" className="relative flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        <h1 className="text-[26px] font-extrabold tracking-tight">
          <span className="text-brand">Discover</span>
        </h1>
        <button
          type="button"
          onClick={openMatches}
          className="relative flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-sm font-bold shadow-[0_1px_0_var(--line)] transition hover:shadow-md active:scale-95"
        >
          <HeartIcon width={18} height={18} className="text-rose" filled={matchCount > 0} />
          Matches
          {matchCount > 0 && (
            <motion.span
              key={matchCount}
              initial={{ scale: 0.4 }}
              animate={{ scale: 1 }}
              className="bg-brand ml-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] text-white"
            >
              {matchCount}
            </motion.span>
          )}
        </button>
      </header>

      <div className="relative mx-4 min-h-0 flex-1">
        {status === "loading" && <div className="absolute inset-0 animate-pulse rounded-[28px] bg-surface" />}

        {status === "error" && (
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-muted">Couldn&rsquo;t load profiles.</p>
              <button type="button" onClick={load} className="mt-3 font-bold text-rose">
                Try again
              </button>
            </div>
          </div>
        )}

        {status === "ready" && (
          <AnimatePresence custom={exitDir}>
            {deck
              .slice(0, VISIBLE_CARDS)
              .map((p, i) => <SwipeCard key={p.id} profile={p} depth={i} onSwipe={swipe} />)
              .reverse()}
          </AnimatePresence>
        )}

        {empty && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25 }}
            className="absolute inset-0 flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-line px-8 text-center"
          >
            <div className="bg-brand grid h-16 w-16 place-items-center rounded-full text-white shadow-lg">
              <HeartIcon width={30} height={30} filled stroke="none" />
            </div>
            <h2 className="mt-5 text-xl font-extrabold">You&rsquo;re all caught up</h2>
            <p className="mt-1.5 text-sm text-muted">
              You&rsquo;ve seen everyone for now. New people show up here as they join.
            </p>
            <button
              type="button"
              onClick={openMatches}
              className="bg-brand mt-6 rounded-full px-6 py-3 font-bold text-white shadow-lg active:scale-95"
            >
              See your matches
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
            >
              <RefreshIcon width={13} height={13} /> Reset demo data
            </button>
          </motion.div>
        )}
      </div>

      <div className="relative flex h-[104px] shrink-0 items-center justify-center gap-8">
        <AnimatePresence mode="wait">
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
              className={`pointer-events-none absolute -top-2 left-1/2 z-30 w-max max-w-[90%] -translate-x-1/2 rounded-full px-3.5 py-1.5 text-center text-xs font-semibold shadow-lg ${
                toast.tone === "error" ? "bg-rose text-white" : "bg-ink text-white"
              }`}
            >
              {toast.tone === "like" && <LockIcon width={12} height={12} className="mr-1 inline -mt-0.5" />}
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>

        {deck.length > 0 && (
          <p className="pointer-events-none absolute bottom-1.5 hidden text-[11px] font-medium text-muted [@media(hover:hover)]:block">
            Drag the card, or use ← and → keys
          </p>
        )}
        <ActionButton label="Pass" disabled={!deck.length} onClick={() => swipe("pass")}>
          <XIcon width={30} height={30} strokeWidth={2.6} className="text-rose" />
        </ActionButton>
        <ActionButton label="Like" disabled={!deck.length} onClick={() => swipe("like")} primary>
          <HeartIcon width={30} height={30} filled stroke="none" />
        </ActionButton>
      </div>

      <AnimatePresence>
        {showMatches && (
          <MatchesView
            matches={matches}
            error={matchesError}
            onBack={() => setShowMatches(false)}
            onRetry={openMatches}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {justMatched && (
          <MatchOverlay profile={justMatched} onClose={() => setJustMatched(null)} onViewMatches={openMatches} />
        )}
      </AnimatePresence>
    </section>
  );
}

function ActionButton({
  label,
  primary,
  disabled,
  onClick,
  children,
}: {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={`${label} (${primary ? "→" : "←"})`}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { scale: 1.06 }}
      whileTap={disabled ? undefined : { scale: 0.88 }}
      className={`grid h-16 w-16 place-items-center rounded-full shadow-[0_10px_24px_-10px_rgb(31_26_36/0.45)] transition-opacity disabled:opacity-40 ${
        primary ? "bg-brand text-white" : "bg-surface"
      }`}
    >
      {children}
    </motion.button>
  );
}
