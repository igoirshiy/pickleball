"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  LogOut,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  addDaysToDate,
  formatHour12,
  formatHourRange,
  formatLongDate,
  formatPeso,
  getManilaDefaultDate,
} from "@/lib/time";
import type {
  Court,
  EquipmentItem,
  PrivateBookingRecord,
  SessionItem,
  SessionRegistration,
  VenueSettings,
} from "@/lib/types";
import BookingDetailDrawer from "./BookingDetailDrawer";
import { AddBookingModal, AddSessionModal, BlockTimeModal } from "./StaffModals";

type StaffTab = "CALENDAR" | "SESSIONS" | "SETTINGS" | "REPORTS";

interface StaffBlock {
  id: number;
  court_id: number;
  court_name: string;
  block_date: string;
  start_hour: number;
  end_hour: number;
  reason: string;
}

interface StaffSession extends SessionItem {
  registrations: SessionRegistration[];
}

interface DashboardPayload {
  date: string;
  venue: VenueSettings;
  courts: Court[];
  equipment: EquipmentItem[];
  dayBookings: PrivateBookingRecord[];
  pendingBookings: PrivateBookingRecord[];
  blocks: StaffBlock[];
  sessions: StaffSession[];
  reports: {
    statusCounts: Record<string, number>;
    confirmedCourtHours: number;
    confirmedPrivateQuotedValue: number;
    paymentsReceived: number;
    outstandingBalance: number;
    rentalSalesTotal: number;
    daySessionAttendance: number;
    hoursByCourt: { court_name: string; hours: number }[];
  };
}

export default function StaffDashboard({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [date, setDate] = useState<string>(() => addDaysToDate(getManilaDefaultDate(), 1));
  const [activeTab, setActiveTab] = useState<StaffTab>("CALENDAR");
  const [calendarMode, setCalendarMode] = useState<"GRID" | "AGENDA">("GRID");
  const [showPendingBanner, setShowPendingBanner] = useState(true);

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [selectedBooking, setSelectedBooking] = useState<PrivateBookingRecord | null>(null);
  const [showAddBooking, setShowAddBooking] = useState(false);
  const [showBlockTime, setShowBlockTime] = useState(false);
  const [showAddSession, setShowAddSession] = useState(false);

  // Settings local drafts
  const [venueDraft, setVenueDraft] = useState<VenueSettings | null>(null);
  const [courtsDraft, setCourtsDraft] = useState<Court[]>([]);
  const [equipDraft, setEquipDraft] = useState<EquipmentItem[]>([]);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/staff/dashboard?date=${date}`);
      if (res.status === 401) {
        router.push("/staff/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load dashboard");
      setData(json);
      setVenueDraft(json.venue);
      setCourtsDraft(json.courts);
      setEquipDraft(json.equipment);

      // Keep open drawer in sync if refreshed
      if (selectedBooking) {
        const refreshed =
          json.dayBookings.find((b: PrivateBookingRecord) => b.id === selectedBooking.id) ??
          json.pendingBookings.find((b: PrivateBookingRecord) => b.id === selectedBooking.id) ??
          null;
        setSelectedBooking(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/staff/login");
    router.refresh();
  }

  async function handleRegistrationAction(regId: number, action: string) {
    const res = await fetch(`/api/staff/sessions/registrations/${regId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error ?? "Action failed");
      return;
    }
    await loadDashboard();
  }

  async function handleDeleteBlock(blockId: number) {
    const res = await fetch(`/api/staff/blocks?id=${blockId}`, { method: "DELETE" });
    if (res.ok) await loadDashboard();
  }

  async function saveVenueSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!venueDraft) return;
    setSettingsMsg(null);
    const res = await fetch("/api/staff/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "VENUE", ...venueDraft }),
    });
    if (res.ok) {
      setSettingsMsg("Venue profile saved.");
      await loadDashboard();
    }
  }

  async function saveCourt(court: Court) {
    setSettingsMsg(null);
    const res = await fetch("/api/staff/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "COURT", ...court }),
    });
    if (res.ok) {
      setSettingsMsg(`${court.name} settings saved.`);
      await loadDashboard();
    }
  }

  async function saveEquipment(item: EquipmentItem) {
    setSettingsMsg(null);
    const res = await fetch("/api/staff/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "EQUIPMENT", ...item }),
    });
    if (res.ok) {
      setSettingsMsg(`${item.name} updated.`);
      await loadDashboard();
    }
  }

  // Helper for Grid cell lookup
  function getGridCell(courtId: number, hour: number) {
    if (!data) return null;
    const booking = data.dayBookings.find(
      (b) =>
        (b.status === "CONFIRMED" || b.status === "PENDING") &&
        b.slots.some((s) => s.court_id === courtId && s.slot_hour === hour)
    );
    if (booking) return { kind: "BOOKING" as const, booking };

    const session = data.sessions.find(
      (s) =>
        s.session_date === date &&
        s.court_id === courtId &&
        hour >= s.start_hour &&
        hour < s.end_hour
    );
    if (session) return { kind: "SESSION" as const, session };

    const block = data.blocks.find(
      (blk) =>
        blk.court_id === courtId && hour >= blk.start_hour && hour < blk.end_hour
    );
    if (block) return { kind: "BLOCK" as const, block };

    return null;
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#F7F7F2]">
        <div className="h-56 bg-[#133223]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F2]">
      {/* Top Navbar */}
      <header className="bg-[#133223] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C4F249] text-sm font-extrabold text-[#133223]">
              {data?.venue.initials ?? "MPC"}
            </div>
            <div>
              <p className="text-sm font-bold leading-tight sm:text-base">
                {data?.venue.name ?? "Mactan Pickleball Club"}
              </p>
              <p className="hidden text-xs text-emerald-200/80 sm:block">
                Signed in as {userEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Player View
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Staff Hero */}
      <section className="bg-gradient-to-b from-[#133223] to-[#163B28] pb-14 pt-6 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#C4F249] uppercase">
              STAFF WORKSPACE
            </p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              Club operations
            </h1>
            <p className="mt-1 text-sm text-emerald-100/90">
              Manage bookings, court availability, and daily performance.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowBlockTime(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
            >
              <ShieldAlert className="h-4 w-4" />
              Block time
            </button>
            <button
              type="button"
              onClick={() => setShowAddBooking(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4F249] px-4 py-2 text-sm font-bold text-[#133223] hover:bg-[#b5e638]"
            >
              <Plus className="h-4 w-4" />
              Add booking
            </button>
          </div>
        </div>
      </section>

      {/* Floating Tab Bar */}
      <div className="mx-auto -mt-7 w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-gray-200 bg-white p-2 shadow-md">
          {(
            [
              ["CALENDAR", "Calendar"],
              ["SESSIONS", "Sessions"],
              ["SETTINGS", "Court settings"],
              ["REPORTS", "Reports"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === key
                  ? "bg-[#133223] text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {loading && !data && (
          <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
        )}
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {/* CALENDAR TAB */}
        {data && activeTab === "CALENDAR" && (
          <div className="space-y-5">
            {/* Controls Bar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-emerald-800" />
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {formatLongDate(date)}
                  </p>
                  <p className="text-xs text-gray-500">Cebu local time (UTC+8)</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-gray-200 bg-[#F7F7F2] p-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMode("AGENDA")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      calendarMode === "AGENDA"
                        ? "bg-[#133223] text-white"
                        : "text-gray-700"
                    }`}
                  >
                    Agenda
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMode("GRID")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      calendarMode === "GRID"
                        ? "bg-[#133223] text-white"
                        : "text-gray-700"
                    }`}
                  >
                    Grid
                  </button>
                </div>

                {calendarMode === "GRID" && (
                  <select
                    aria-label="Jump to hour"
                    defaultValue="8"
                    onChange={(e) => {
                      const el = document.getElementById(`grid-hour-${e.target.value}`);
                      el?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700"
                  >
                    <option value="0">Jump to 12:00 AM</option>
                    <option value="6">Jump to 6:00 AM</option>
                    <option value="8">Jump to 8:00 AM</option>
                    <option value="12">Jump to 12:00 PM</option>
                    <option value="17">Jump to 5:00 PM</option>
                    <option value="20">Jump to 8:00 PM</option>
                  </select>
                )}

                <input
                  type="date"
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            {/* Pending Requests Banner */}
            {data.pendingBookings.length > 0 && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
                <button
                  type="button"
                  onClick={() => setShowPendingBanner((v) => !v)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <span className="text-sm font-bold text-amber-950">
                    {data.pendingBookings.length} Pending request
                    {data.pendingBookings.length === 1 ? "" : "s"} awaiting review
                  </span>
                  {showPendingBanner ? (
                    <ChevronUp className="h-4 w-4 text-amber-900" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-amber-900" />
                  )}
                </button>

                {showPendingBanner && (
                  <div className="mt-3 space-y-2">
                    {data.pendingBookings.map((pb) => (
                      <div
                        key={pb.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-4 py-3"
                      >
                        <div className="text-xs sm:text-sm">
                          <span className="font-bold text-gray-900">
                            {pb.reference} · {pb.player_name}
                          </span>
                          <p className="text-xs text-gray-600">
                            {pb.booking_date} · {pb.slots.length} court-hour(s) ·{" "}
                            {formatPeso(pb.total_amount)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(pb)}
                          className="rounded-xl bg-[#133223] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1a4530]"
                        >
                          Open request
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* GRID VIEW */}
            {calendarMode === "GRID" && (
              <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-[720px] w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 bg-[#F7F7F2]">
                      <th className="w-24 px-3 py-3 font-bold text-gray-600">Time</th>
                      {data.courts.map((c) => (
                        <th key={c.id} className="px-3 py-3 font-bold text-gray-900">
                          {c.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 24 }, (_, hour) => (
                      <tr key={hour} id={`grid-hour-${hour}`} className="border-b border-gray-100">
                        <td className="px-3 py-2 font-medium text-gray-500">
                          {formatHour12(hour)}
                        </td>
                        {data.courts.map((c) => {
                          const cell = getGridCell(c.id, hour);
                          if (!cell) {
                            const isClosed =
                              c.mode === "CLOSED" ||
                              (c.mode === "CUSTOM" &&
                                (hour < c.open_hour || hour >= c.close_hour));
                            return (
                              <td
                                key={c.id}
                                className={`px-2 py-1.5 ${
                                  isClosed ? "bg-gray-50 text-gray-400 italic" : "text-gray-400"
                                }`}
                              >
                                {isClosed ? "Closed" : "Available"}
                              </td>
                            );
                          }
                          if (cell.kind === "BOOKING") {
                            const isPending = cell.booking.status === "PENDING";
                            return (
                              <td key={c.id} className="px-2 py-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedBooking(cell.booking)}
                                  className={`w-full rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                                    isPending
                                      ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                                      : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                                  }`}
                                >
                                  <span className="block text-[10px] uppercase">
                                    {cell.booking.status} · {cell.booking.reference}
                                  </span>
                                  <span className="block truncate">
                                    {cell.booking.player_name}
                                  </span>
                                </button>
                              </td>
                            );
                          }
                          if (cell.kind === "SESSION") {
                            return (
                              <td key={c.id} className="px-2 py-1.5">
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("SESSIONS")}
                                  className="w-full rounded-lg bg-blue-50 px-2.5 py-1.5 text-left font-semibold text-blue-900 hover:bg-blue-100"
                                >
                                  <span className="block text-[10px] uppercase">
                                    {cell.session.type.replace("_", " ")} ·{" "}
                                    {cell.session.active_count}/{cell.session.capacity}
                                  </span>
                                  <span className="block truncate">
                                    {cell.session.title}
                                  </span>
                                </button>
                              </td>
                            );
                          }
                          return (
                            <td key={c.id} className="px-2 py-1.5">
                              <div className="flex items-center justify-between rounded-lg bg-gray-200 px-2.5 py-1.5 text-gray-700">
                                <span className="truncate font-semibold">
                                  BLOCKED · {cell.block.reason}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBlock(cell.block.id)}
                                  title="Unblock"
                                  className="ml-1 text-gray-500 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* AGENDA VIEW */}
            {calendarMode === "AGENDA" && (
              <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-gray-900">
                  Schedule Agenda ({formatLongDate(date)})
                </h3>
                {data.dayBookings.length === 0 &&
                data.sessions.filter((s) => s.session_date === date).length === 0 &&
                data.blocks.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No bookings, sessions, or blocks scheduled for this date.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.dayBookings.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 p-3.5"
                      >
                        <div>
                          <span className="text-xs font-bold text-gray-500">
                            {b.reference} · {b.status}
                          </span>
                          <p className="text-sm font-bold text-gray-900">
                            {b.player_name} ({b.mobile_number})
                          </p>
                          <p className="text-xs text-gray-600">
                            {b.slots
                              .map((s) => `${s.court_name} ${formatHourRange(s.slot_hour)}`)
                              .join(", ")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(b)}
                          className="rounded-xl bg-[#133223] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Details
                        </button>
                      </div>
                    ))}
                    {data.blocks.map((blk) => (
                      <div
                        key={blk.id}
                        className="flex items-center justify-between rounded-xl bg-gray-100 p-3.5 text-sm"
                      >
                        <div>
                          <span className="font-bold">
                            BLOCKED · {blk.court_name}
                          </span>{" "}
                          · {formatHourRange(blk.start_hour, blk.end_hour)} ({blk.reason})
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(blk.id)}
                          className="text-xs font-semibold text-rose-700 hover:underline"
                        >
                          Remove block
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SESSIONS TAB */}
        {data && activeTab === "SESSIONS" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                  OPEN PLAY AND COACHING
                </p>
                <h2 className="text-xl font-bold text-gray-900">
                  Sessions & Participant Rosters
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSession(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#133223] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a4530]"
              >
                <Plus className="h-4 w-4 text-[#C4F249]" />
                Add session
              </button>
            </div>

            <div className="space-y-4">
              {data.sessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                      <span className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                        {s.type.replace("_", " ")} · {s.skill_level}
                        {s.coach_name ? ` · ${s.coach_name}` : ""}
                      </span>
                      <h3 className="mt-1 text-lg font-bold text-gray-900">
                        {s.title}
                      </h3>
                      <p className="text-xs text-gray-600">
                        {formatLongDate(s.session_date)} ·{" "}
                        {formatHourRange(s.start_hour, s.end_hour)} · {s.court_name} ·{" "}
                        {formatPeso(s.fee)}/person
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F7F7F2] px-3 py-2 text-xs font-semibold text-gray-800">
                      {s.active_count}/{s.capacity} reserved · {s.pending_count} pending ·{" "}
                      {s.confirmed_count} confirmed · {s.checked_in_count} checked in ·{" "}
                      {s.waitlisted_count} waitlisted
                    </div>
                  </div>

                  {/* Roster */}
                  <div className="mt-4">
                    {s.registrations.length === 0 ? (
                      <p className="text-xs text-gray-400">No registrations yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {s.registrations.map((r) => (
                          <div
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 bg-[#F7F7F2] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold text-gray-900">
                                {r.player_name}
                              </span>{" "}
                              <span className="text-gray-500">
                                ({r.reference} · {r.mobile_number})
                              </span>
                              <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-gray-800">
                                {r.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {r.status === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRegistrationAction(r.id, "CONFIRM")
                                    }
                                    className="rounded-lg bg-emerald-800 px-2.5 py-1 font-semibold text-white hover:bg-emerald-900"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRegistrationAction(r.id, "DECLINE")
                                    }
                                    className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700"
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                              {r.status === "CONFIRMED" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRegistrationAction(r.id, "CHECK_IN")
                                    }
                                    className="rounded-lg bg-[#133223] px-2.5 py-1 font-semibold text-white"
                                  >
                                    Check in
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRegistrationAction(r.id, "RELEASE_SPOT")
                                    }
                                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 font-semibold text-gray-700"
                                  >
                                    Free spot
                                  </button>
                                </>
                              )}
                              {r.status === "CHECKED_IN" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRegistrationAction(r.id, "RELEASE_SPOT")
                                  }
                                  className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 font-semibold text-gray-700"
                                >
                                  Free spot
                                </button>
                              )}
                              {r.status === "WAITLISTED" && (
                                <button
                                  type="button"
                                  disabled={s.spots_remaining === 0}
                                  onClick={() =>
                                    handleRegistrationAction(r.id, "PROMOTE")
                                  }
                                  className="rounded-lg bg-blue-700 px-2.5 py-1 font-semibold text-white hover:bg-blue-800 disabled:opacity-40"
                                >
                                  Promote
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COURT SETTINGS TAB */}
        {data && activeTab === "SETTINGS" && venueDraft && (
          <div className="space-y-6">
            {settingsMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                {settingsMsg}
              </div>
            )}

            {/* Venue Profile */}
            <form
              onSubmit={saveVenueSettings}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                PUBLIC APP IDENTITY
              </p>
              <h2 className="mt-1 text-lg font-bold text-gray-900">
                Venue profile
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Venue name
                  </label>
                  <input
                    type="text"
                    value={venueDraft.name}
                    onChange={(e) =>
                      setVenueDraft({ ...venueDraft, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Logo initials
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={venueDraft.initials}
                    onChange={(e) =>
                      setVenueDraft({ ...venueDraft, initials: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Location
                  </label>
                  <input
                    type="text"
                    value={venueDraft.location}
                    onChange={(e) =>
                      setVenueDraft({ ...venueDraft, location: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Contact / Messenger link
                  </label>
                  <input
                    type="text"
                    value={venueDraft.contact_link}
                    onChange={(e) =>
                      setVenueDraft({
                        ...venueDraft,
                        contact_link: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Booking instructions
                </label>
                <textarea
                  rows={2}
                  value={venueDraft.booking_instructions}
                  onChange={(e) =>
                    setVenueDraft({
                      ...venueDraft,
                      booking_instructions: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={venueDraft.show_open_play}
                      onChange={(e) =>
                        setVenueDraft({
                          ...venueDraft,
                          show_open_play: e.target.checked,
                        })
                      }
                    />
                    Show Open Play
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={venueDraft.show_coaching}
                      onChange={(e) =>
                        setVenueDraft({
                          ...venueDraft,
                          show_coaching: e.target.checked,
                        })
                      }
                    />
                    Show Coaching
                  </label>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#133223] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1a4530]"
                >
                  Save venue profile
                </button>
              </div>
            </form>

            {/* Courts */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {courtsDraft.map((court, idx) => (
                <div
                  key={court.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-gray-900">
                      {court.name}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        court.mode === "CLOSED"
                          ? "bg-gray-200 text-gray-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {court.mode === "CLOSED" ? "CLOSED" : "OPEN"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      [
                        ["24_HOURS", "Open 24 hours"],
                        ["CUSTOM", "Custom hours"],
                        ["CLOSED", "Closed"],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          const next = [...courtsDraft];
                          next[idx] = { ...court, mode: m };
                          setCourtsDraft(next);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          court.mode === m
                            ? "bg-[#133223] text-white"
                            : "border border-gray-200 text-gray-700"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {court.mode === "CUSTOM" && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-gray-600">
                          Open hour (0–23)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={23}
                          value={court.open_hour}
                          onChange={(e) => {
                            const next = [...courtsDraft];
                            next[idx] = {
                              ...court,
                              open_hour: Number(e.target.value),
                            };
                            setCourtsDraft(next);
                          }}
                          className="w-full rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-gray-600">
                          Close hour (1–24)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={court.close_hour}
                          onChange={(e) => {
                            const next = [...courtsDraft];
                            next[idx] = {
                              ...court,
                              close_hour: Number(e.target.value),
                            };
                            setCourtsDraft(next);
                          }}
                          className="w-full rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-gray-600">
                        Weekday rate (₱)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={court.weekday_rate}
                        onChange={(e) => {
                          const next = [...courtsDraft];
                          next[idx] = {
                            ...court,
                            weekday_rate: Number(e.target.value),
                          };
                          setCourtsDraft(next);
                        }}
                        className="w-full rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-gray-600">
                        Weekend rate (₱)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={court.weekend_rate}
                        onChange={(e) => {
                          const next = [...courtsDraft];
                          next[idx] = {
                            ...court,
                            weekend_rate: Number(e.target.value),
                          };
                          setCourtsDraft(next);
                        }}
                        className="w-full rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => saveCourt(courtsDraft[idx])}
                    className="mt-4 w-full rounded-xl bg-[#133223] py-2 text-xs font-semibold text-white hover:bg-[#1a4530]"
                  >
                    Save {court.name}
                  </button>
                </div>
              ))}
            </div>

            {/* Equipment Inventory */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                SHARED INVENTORY
              </p>
              <h2 className="mt-1 text-lg font-bold text-gray-900">
                Equipment and extras
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {equipDraft.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-gray-200 p-4 text-sm"
                  >
                    <p className="font-bold text-gray-900">{item.name}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-500">Price (₱)</label>
                        <input
                          type="number"
                          min={0}
                          value={item.price}
                          onChange={(e) => {
                            const next = [...equipDraft];
                            next[idx] = { ...item, price: Number(e.target.value) };
                            setEquipDraft(next);
                          }}
                          className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500">Stock</label>
                        <input
                          type="number"
                          min={0}
                          value={item.stock}
                          onChange={(e) => {
                            const next = [...equipDraft];
                            next[idx] = { ...item, stock: Number(e.target.value) };
                            setEquipDraft(next);
                          }}
                          className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={item.is_active}
                          onChange={(e) => {
                            const next = [...equipDraft];
                            next[idx] = { ...item, is_active: e.target.checked };
                            setEquipDraft(next);
                          }}
                        />
                        Available to book
                      </label>
                      <button
                        type="button"
                        onClick={() => saveEquipment(equipDraft[idx])}
                        className="rounded-lg bg-[#133223] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* REPORTS TAB */}
        {data && activeTab === "REPORTS" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                  DAILY SNAPSHOT
                </p>
                <h2 className="text-xl font-bold text-gray-900">
                  Reports · {formatLongDate(date)}
                </h2>
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="rounded-xl border border-gray-300 px-3 py-1.5 text-sm"
              />
            </div>

            {/* 8 KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Pending requests</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-700">
                  {data.reports.statusCounts.PENDING ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Confirmed bookings</p>
                <p className="mt-1 text-2xl font-extrabold text-gray-900">
                  {data.reports.statusCounts.CONFIRMED ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-gray-400">
                  Declined: {data.reports.statusCounts.DECLINED ?? 0} · Cancelled:{" "}
                  {data.reports.statusCounts.CANCELLED ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Confirmed court-hours</p>
                <p className="mt-1 text-2xl font-extrabold text-gray-900">
                  {data.reports.confirmedCourtHours}
                </p>
              </div>
              <div className="rounded-2xl bg-[#133223] p-4 text-white shadow-sm">
                <p className="text-xs text-[#C4F249]">
                  Confirmed private bookings (Quoted value)
                </p>
                <p className="mt-1 text-2xl font-extrabold">
                  {formatPeso(data.reports.confirmedPrivateQuotedValue)}
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Payments received</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                  {formatPeso(data.reports.paymentsReceived)}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Outstanding balances</p>
                <p className="mt-1 text-2xl font-extrabold text-gray-900">
                  {formatPeso(data.reports.outstandingBalance)}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Rental & extras (quoted)</p>
                <p className="mt-1 text-2xl font-extrabold text-gray-900">
                  {formatPeso(data.reports.rentalSalesTotal)}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-500">Open-play / clinic attendance</p>
                <p className="mt-1 text-2xl font-extrabold text-gray-900">
                  {data.reports.daySessionAttendance}
                </p>
              </div>
            </div>

            {/* Hours by court */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-gray-900">
                Confirmed hours by court
              </h3>
              <div className="mt-4 space-y-3">
                {data.reports.hoursByCourt.map((row) => {
                  const pct = Math.min(100, (row.hours / 12) * 100);
                  return (
                    <div key={row.court_name}>
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{row.court_name}</span>
                        <span>{row.hours} hr(s)</span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-[#133223]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Daily Booking Records */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-gray-900">
                Daily booking records
              </h3>
              <p className="text-xs text-gray-500">Includes declined and cancelled</p>
              <div className="mt-3 space-y-2">
                {data.dayBookings.length === 0 ? (
                  <p className="text-sm text-gray-400">No private bookings on this date.</p>
                ) : (
                  data.dayBookings.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBooking(b)}
                      className="flex w-full items-center justify-between rounded-xl border border-gray-100 bg-[#F7F7F2] px-4 py-3 text-left text-sm hover:border-gray-300"
                    >
                      <span>
                        <strong>{b.reference}</strong> {b.player_name} ·{" "}
                        <span className="text-xs text-gray-600">{b.status}</span>
                      </span>
                      <span className="font-bold">
                        {formatPeso(b.total_amount)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <BookingDetailDrawer
        booking={selectedBooking}
        equipmentCatalog={data?.equipment ?? []}
        onClose={() => setSelectedBooking(null)}
        onUpdated={loadDashboard}
      />

      {showAddBooking && data && (
        <AddBookingModal
          courts={data.courts}
          defaultDate={date}
          onClose={() => setShowAddBooking(false)}
          onSaved={loadDashboard}
        />
      )}

      {showBlockTime && data && (
        <BlockTimeModal
          courts={data.courts}
          defaultDate={date}
          onClose={() => setShowBlockTime(false)}
          onSaved={loadDashboard}
        />
      )}

      {showAddSession && data && (
        <AddSessionModal
          courts={data.courts}
          defaultDate={date}
          onClose={() => setShowAddSession(false)}
          onSaved={loadDashboard}
        />
      )}
    </div>
  );
}
