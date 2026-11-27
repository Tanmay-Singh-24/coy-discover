"use client";

import { motion } from "framer-motion";
import { useEffect } from "react";
import type { PublicProfile } from "@/lib/api";
import { HeartIcon } from "../Icons";

interface Props {
  profile: PublicProfile;
  onClose: () => void;
  onViewMatches: () => void;
}

const FLOATERS = [8, 22, 38, 55, 68, 82, 92];

export function MatchOverlay({ profile, onClose, onViewMatches }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-title"
      className="bg-brand fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[480px] -translate-x-1/2 flex-col items-center justify-center overflow-hidden px-8 text-center text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      {FLOATERS.map((left, i) => (
        <motion.span
          key={left}
          className="pointer-events-none absolute bottom-0 text-white/30"
          style={{ left: `${left}%` }}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: -700, opacity: [0, 1, 0] }}
          transition={{ duration: 3.2 + (i % 3) * 0.6, delay: i * 0.25, repeat: Infinity, ease: "easeOut" }}
        >
          <HeartIcon filled width={18 + (i % 3) * 8} height={18 + (i % 3) * 8} stroke="none" />
        </motion.span>
      ))}

      <motion.h2
        id="match-title"
        className="text-[42px] font-extrabold italic leading-none tracking-tight"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
      >
        It&rsquo;s a match!
      </motion.h2>
      <p className="mt-3 text-base text-white/90">You and {profile.name} like each other.</p>

      <div className="relative mt-10 flex items-center">
        <motion.div
          className="grid h-28 w-28 -rotate-6 place-items-center rounded-full border-4 border-white bg-white/25 text-2xl font-extrabold shadow-xl"
          initial={{ x: -80, opacity: 0 }}
          animate={{ x: 12, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.2 }}
        >
          You
        </motion.div>
        <motion.div
          className="h-28 w-28 rotate-6 overflow-hidden rounded-full border-4 border-white bg-white shadow-xl"
          initial={{ x: 80, opacity: 0 }}
          animate={{ x: -12, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.2 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
          <img src={profile.photo} alt={profile.name} className="h-full w-full object-cover object-top" />
        </motion.div>
        <motion.div
          className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-rose shadow-lg"
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.3, 1] }}
          transition={{ delay: 0.5, duration: 0.45 }}
        >
          <HeartIcon filled width={22} height={22} stroke="none" />
        </motion.div>
      </div>

      <div className="mt-12 flex w-full max-w-xs flex-col gap-3">
        <button
          type="button"
          autoFocus
          onClick={onViewMatches}
          className="rounded-full bg-white py-3.5 font-bold text-rose shadow-lg transition active:scale-[0.98]"
        >
          See your matches
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border-2 border-white/80 py-3 font-bold text-white transition hover:bg-white/10 active:scale-[0.98]"
        >
          Keep swiping
        </button>
      </div>
    </motion.div>
  );
}
