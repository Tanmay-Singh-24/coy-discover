"use client";

import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import type { Direction, PublicProfile } from "@/lib/api";
import { CapIcon, PinIcon } from "../Icons";

const SWIPE_DISTANCE = 110; // px of drag that counts as a decision
const SWIPE_VELOCITY = 650; // px/s: a quick flick also counts

export const cardExit = {
  exit: (dir: Direction) => ({
    x: dir === "like" ? 560 : -560,
    opacity: 0,
    transition: { duration: 0.32, ease: [0.32, 0.72, 0, 1] as const },
  }),
};

interface Props {
  profile: PublicProfile;
  /** 0 = top of the stack. Only the top card can be dragged. */
  depth: number;
  onSwipe: (dir: Direction) => void;
}

export function SwipeCard({ profile, depth, onSwipe }: Props) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 0, 300], [-16, 0, 16]);
  const likeOpacity = useTransform(x, [24, SWIPE_DISTANCE], [0, 1]);
  const passOpacity = useTransform(x, [-SWIPE_DISTANCE, -24], [1, 0]);
  const isTop = depth === 0;

  function handleDragEnd(_: unknown, { offset, velocity }: PanInfo) {
    if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) onSwipe("like");
    else if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) onSwipe("pass");
  }

  return (
    <motion.article
      aria-label={`${profile.name}, ${profile.age}`}
      aria-hidden={!isTop}
      className="absolute inset-0 flex select-none flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_18px_40px_-18px_rgb(31_26_36/0.45)] will-change-transform"
      style={{ x, rotate, zIndex: 10 - depth, cursor: isTop ? "grab" : "default" }}
      // No opacity fade on enter: cards are opaque and stacked, so a fade
      // would briefly show the cards underneath through the top one.
      initial={{ scale: 0.86, y: 40 }}
      animate={{ scale: 1 - depth * 0.04, y: depth * 20 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      variants={cardExit}
      exit="exit"
      drag={isTop ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.85}
      whileDrag={{ cursor: "grabbing", scale: 1.02 }}
      onDragEnd={handleDragEnd}
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG, no optimisation needed */}
        <img
          src={profile.photo}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full object-cover object-top"
        />
        <motion.div
          style={{ opacity: likeOpacity }}
          className="absolute left-5 top-6 -rotate-12 rounded-xl border-4 border-mint bg-white/70 px-3 py-1 text-3xl font-extrabold tracking-wider text-mint"
        >
          LIKE
        </motion.div>
        <motion.div
          style={{ opacity: passOpacity }}
          className="absolute right-5 top-6 rotate-12 rounded-xl border-4 border-rose bg-white/70 px-3 py-1 text-3xl font-extrabold tracking-wider text-rose"
        >
          PASS
        </motion.div>
      </div>

      <div className="shrink-0 px-5 pb-5 pt-4">
        <h2 className="text-[26px] font-extrabold leading-tight">
          {profile.name} <span className="font-medium text-muted">{profile.age}</span>
        </h2>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <span className="inline-flex items-center gap-1">
            <CapIcon width={15} height={15} /> {profile.college}
          </span>
          <span className="inline-flex items-center gap-1">
            <PinIcon width={15} height={15} /> {profile.city}
          </span>
        </p>
        <p className="mt-2 text-[15px] leading-snug">{profile.bio}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {profile.interests.map((i) => (
            <li key={i} className="rounded-full bg-rose/10 px-2.5 py-1 text-xs font-semibold text-rose">
              {i}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}
