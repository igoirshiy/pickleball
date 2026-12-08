"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Search } from "lucide-react";
import type { VenueSettings } from "@/lib/types";
import CourtBookingTab from "./CourtBookingTab";
import SessionsTab from "./SessionsTab";
import BookingStatusLookup from "./BookingStatusLookup";

type PlayerTab = "COURT" | "OPEN_PLAY" | "COACHING";

export default function PlayerPortal({
  venue,
  initialTab = "COURT",
  initialLookup = false,
}: {
  venue: VenueSettings;
  initialTab?: PlayerTab;
  initialLookup?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PlayerTab>(initialTab);
  const [showLookup, setShowLookup] = useState(initialLookup);
  const [lastRef, setLastRef] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function syncUrl(nextTab: PlayerTab, nextLookup: boolean) {
    const params = new URLSearchParams();
    if (nextTab !== "COURT") params.set("tab", nextTab);
    if (nextLookup) params.set("lookup", "1");
    const qs = params.toString();
    router.replace(qs ? `/book?${qs}` : "/book", { scroll: false });
  }

  function handleTabChange(tab: PlayerTab) {
    setActiveTab(tab);
    syncUrl(tab, showLookup);
  }

  function handleToggleLookup() {
    const next = !showLookup;
    setShowLookup(next);
    syncUrl(activeTab, next);
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#F7F7F2]">
        <div className="h-64 bg-[#133223]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F7F7F2]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#C4F249] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#133223]"
      >
        Skip to main content
      </a>

      {/* Top Navbar */}
      <header className="bg-[#133223] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3 rounded-xl hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
          >
            <div
              translate="no"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C4F249] text-sm font-extrabold text-[#133223]"
            >
              {venue.initials}
            </div>
            <div className="min-w-0">
              <p
                translate="no"
                className="truncate text-sm font-bold leading-tight sm:text-base"
              >
                {venue.name}
              </p>
              <p className="hidden truncate text-xs text-emerald-200/80 sm:block">
                {venue.location}
              </p>
            </div>
          </Link>

          <Link
            href="/staff"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
          >
            <Lock aria-hidden="true" className="h-3.5 w-3.5 text-[#C4F249]" />
            Staff Portal
          </Link>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-b from-[#133223] to-[#163B28] pb-14 pt-6 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-bold tracking-widest text-[#C4F249] uppercase">
            RESERVE YOUR COURT
          </p>
          <h1 className="mt-2 text-balance text-2xl font-extrabold tracking-tight sm:text-4xl">
            Book a court or join Open Play
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-emerald-100/90 sm:text-base">
            Choose your date and time for private play, or book a spot in a group
            session at your skill level.
          </p>
          <p className="mt-3 text-xs text-emerald-200/80">
            {venue.booking_instructions} · {venue.contact_link}
          </p>
        </div>
      </section>

      {/* Floating Pill Tab Bar */}
      <div className="mx-auto -mt-7 w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-md sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Booking modes" className="flex flex-wrap gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "COURT"}
              onClick={() => handleTabChange("COURT")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                activeTab === "COURT"
                  ? "bg-[#133223] text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              Book a court
            </button>

            {venue.show_open_play && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "OPEN_PLAY"}
                onClick={() => handleTabChange("OPEN_PLAY")}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                  activeTab === "OPEN_PLAY"
                    ? "bg-[#133223] text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                Open Play
              </button>
            )}

            {venue.show_coaching && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "COACHING"}
                onClick={() => handleTabChange("COACHING")}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                  activeTab === "COACHING"
                    ? "bg-[#133223] text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                Coaching
              </button>
            )}
          </div>

          <button
            type="button"
            aria-expanded={showLookup}
            onClick={handleToggleLookup}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-[#F7F7F2] px-4 py-2 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <Search aria-hidden="true" className="h-4 w-4 text-emerald-800" />
            Check booking status
          </button>
        </div>
      </div>

      {/* Optional Inline Status Lookup */}
      {showLookup && (
        <BookingStatusLookup
          initialReference={lastRef}
          onClose={() => {
            setShowLookup(false);
            syncUrl(activeTab, false);
          }}
        />
      )}

      {/* Main Tab Content */}
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === "COURT" && (
          <CourtBookingTab
            onBookingCreated={(ref) => {
              setLastRef(ref);
            }}
          />
        )}
        {activeTab === "OPEN_PLAY" && <SessionsTab mode="OPEN_PLAY" />}
        {activeTab === "COACHING" && <SessionsTab mode="COACHING" />}
      </main>

      {/* Footer */}
      <footer className="mt-10 bg-[#133223] py-6 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs sm:flex-row sm:items-center sm:px-6">
          <span translate="no" className="font-semibold">
            {venue.name}
          </span>
          <span className="text-emerald-200/80">
            Cebu local time (UTC+8) · {venue.location}
          </span>
        </div>
      </footer>
    </div>
  );
}
