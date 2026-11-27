"use client";

import { MotionConfig } from "framer-motion";
import { useState } from "react";
import { CompassIcon, HomeIcon } from "./Icons";
import { DiscoverTab } from "./discover/DiscoverTab";

type Tab = "home" | "discover";

const TABS: { id: Tab; label: string; Icon: typeof HomeIcon }[] = [
  { id: "home", label: "Home", Icon: HomeIcon },
  { id: "discover", label: "Discover", Icon: CompassIcon },
];

export function AppShell() {
  const [tab, setTab] = useState<Tab>("discover");

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-bg sm:shadow-[0_0_0_1px_var(--line),0_20px_60px_-20px_rgb(0_0_0/0.25)]">
        <main className="relative min-h-0 flex-1">
          {/* Home is intentionally left blank; it stands in for Coy's existing app. */}
          {tab === "home" && <section aria-label="Home" className="h-full" />}
          {/* Discover stays mounted so the deck and its state survive tab switches. */}
          <div className={tab === "discover" ? "h-full" : "hidden"}>
            <DiscoverTab active={tab === "discover"} />
          </div>
        </main>

        <nav
          aria-label="Primary"
          className="flex shrink-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        >
          {TABS.map(({ id, label, Icon }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={on ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
                  on ? "text-rose" : "text-muted hover:text-ink"
                }`}
              >
                <Icon width={22} height={22} strokeWidth={on ? 2.4 : 2} />
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </MotionConfig>
  );
}
