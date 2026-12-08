import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  GraduationCap,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  Users,
} from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { formatHour12, formatPeso } from "@/lib/time";
import type { Court, VenueSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_VENUE: VenueSettings = {
  id: 1,
  name: "Mactan Pickleball Club",
  initials: "MPC",
  location: "Lapu-Lapu City, Cebu",
  contact_link: "m.me/mactanpickleballclub",
  booking_instructions: "Submit your request and the venue will confirm your schedule.",
  show_open_play: true,
  show_coaching: true,
};

export default async function LandingPage() {
  let venue = FALLBACK_VENUE;
  let courts: Court[] = [];

  try {
    const supabase = getSupabaseAdmin();
    const [venueRes, courtsRes] = await Promise.all([
      supabase.from("venue_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("courts").select("*").order("sort_order", { ascending: true }),
    ]);
    if (venueRes.data) venue = venueRes.data;
    if (courtsRes.data) courts = courtsRes.data;
  } catch {
    // Graceful fallback if DB is not yet initialized
  }

  const lowestRate =
    courts.length > 0
      ? Math.min(...courts.map((c) => c.weekday_rate))
      : 350;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F7F7F2] text-gray-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#C4F249] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#133223]"
      >
        Skip to main content
      </a>

      {/* Top Navbar */}
      <header className="bg-[#133223] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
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

          <nav aria-label="Primary" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/book?lookup=1"
              className="hidden items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249] sm:inline-flex"
            >
              <Search aria-hidden="true" className="h-3.5 w-3.5 text-[#C4F249]" />
              Check Status
            </Link>
            <Link
              href="/staff"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
            >
              <Lock aria-hidden="true" className="h-3.5 w-3.5 text-[#C4F249]" />
              Staff Portal
            </Link>
            <Link
              href="/book"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C4F249] px-4 py-1.5 text-xs font-bold text-[#133223] transition-colors hover:bg-[#b5e638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Book a Court
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-[#133223] to-[#163B28] pb-20 pt-10 text-white sm:pb-24 sm:pt-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <span className="inline-block rounded-full bg-[#C4F249]/15 px-3 py-1 text-xs font-bold tracking-widest text-[#C4F249] uppercase">
                LAPU-LAPU CITY · CEBU (UTC+8)
              </span>
              <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-tight">
                Reserve your pickleball court or join Open Play in seconds.
              </h1>
              <p className="mt-4 text-base text-emerald-100/90 sm:text-lg">
                {venue.name} offers {courts.length || 4} dedicated courts, social Open Play
                sessions by skill level, and coaching clinics—all bookable right from your phone.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C4F249] px-6 py-3.5 text-sm font-bold text-[#133223] shadow-sm transition-colors hover:bg-[#b5e638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Book a Private Court
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                {venue.show_open_play && (
                  <Link
                    href="/book?tab=OPEN_PLAY"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
                  >
                    Join Open Play
                  </Link>
                )}
                <Link
                  href="/book?lookup=1"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3.5 text-sm font-semibold text-emerald-100 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4F249]"
                >
                  <Search aria-hidden="true" className="h-4 w-4" />
                  Check Booking Status
                </Link>
              </div>
            </div>

            {/* Quick Stats Strip */}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-emerald-200/80">Dedicated Courts</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-white">
                  {courts.length || 4} Courts
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-emerald-200/80">Rates Starting At</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#C4F249]">
                  {formatPeso(lowestRate)}/hr
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-emerald-200/80">Operating Hours</p>
                <p className="mt-1 text-xl font-extrabold text-white">24/7 Access</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-emerald-200/80">Gear Rentals</p>
                <p className="mt-1 text-xl font-extrabold text-white">
                  Paddles &amp; Balls
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Ways to Play */}
        <section className="mx-auto -mt-10 w-full max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-md">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#133223]">
                  <CalendarCheck aria-hidden="true" className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-gray-900">
                  Private Court Booking
                </h2>
                <p className="mt-2 text-sm text-gray-600">
                  Pick one or multiple courts across overnight, morning, afternoon, or
                  evening slots. Add rental paddles, balls, or a ball machine under one
                  reference.
                </p>
              </div>
              <Link
                href="/book"
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg text-sm font-bold text-[#133223] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Reserve a Court <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-md">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#133223]">
                  <Users aria-hidden="true" className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-gray-900">
                  Open Play Sessions
                </h2>
                <p className="mt-2 text-sm text-gray-600">
                  Come solo and play rotating games at your skill level—Beginner,
                  Intermediate, or Advanced. Join the waitlist if a session is full.
                </p>
              </div>
              <Link
                href="/book?tab=OPEN_PLAY"
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg text-sm font-bold text-[#133223] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Browse Open Play <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-md">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#133223]">
                  <GraduationCap aria-hidden="true" className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-gray-900">
                  Coaching &amp; Clinics
                </h2>
                <p className="mt-2 text-sm text-gray-600">
                  Level up with our Beginner Clinics or book a 1-on-1 Private Lesson
                  tailored to your footwork, dinking, and strategy.
                </p>
              </div>
              <Link
                href="/book?tab=COACHING"
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg text-sm font-bold text-[#133223] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                View Coaching <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Live Court Rates & Venue Info */}
        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm lg:col-span-7">
              <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                COURT PRICING
              </p>
              <h2 className="mt-1 text-xl font-bold text-gray-900">
                Hourly Court Rates (₱)
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Live rates from club settings · Cebu local time (UTC+8)
              </p>

              <div className="mt-4 overflow-x-auto">
                {courts.length === 0 ? (
                  <p className="rounded-xl bg-[#F7F7F2] p-4 text-sm text-gray-600">
                    Court pricing is being loaded from club settings. Click &ldquo;Start Booking Now&rdquo; to view live availability.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-xs font-bold text-gray-500 uppercase">
                        <th className="py-2.5">Court</th>
                        <th className="py-2.5">Hours</th>
                        <th className="py-2.5">Weekday</th>
                        <th className="py-2.5">Weekend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {courts.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 font-semibold text-gray-900">{c.name}</td>
                          <td className="py-3 text-xs text-gray-600">
                            {c.mode === "CLOSED"
                              ? "Closed"
                              : c.mode === "24_HOURS"
                              ? "24 Hours"
                              : `${formatHour12(c.open_hour)}–${formatHour12(
                                  c.close_hour
                                )}`}
                          </td>
                          <td className="py-3 font-medium tabular-nums">
                            {formatPeso(c.weekday_rate)}/hr
                          </td>
                          <td className="py-3 font-medium tabular-nums">
                            {formatPeso(c.weekend_rate)}/hr
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-sm lg:col-span-5">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                  VENUE DETAILS
                </p>
                <h2 className="mt-1 text-xl font-bold text-gray-900">
                  {venue.name}
                </h2>
                <div className="mt-4 space-y-3 text-sm text-gray-600">
                  <p className="flex items-start gap-2.5">
                    <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
                    <span>{venue.location}</span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
                    <span>{venue.booking_instructions}</span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <MessageCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
                    <span>{venue.contact_link}</span>
                  </p>
                </div>
              </div>

              <Link
                href="/book"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#133223] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1a4530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Start Booking Now
                <ArrowRight aria-hidden="true" className="h-4 w-4 text-[#C4F249]" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-auto bg-[#133223] py-6 text-white">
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
