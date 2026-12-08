"use client";

import { useEffect, useState } from "react";
import { Calendar, Users, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { formatHourRange, formatLongDate, formatPeso } from "@/lib/time";
import type { SessionItem } from "@/lib/types";

export default function SessionsTab({
  mode,
}: {
  mode: "OPEN_PLAY" | "COACHING";
}) {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<string>("");
  const [skillFilter, setSkillFilter] = useState<string>("All");
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);

  // Inline registration form state
  const [playerName, setPlayerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    sessionId: number;
    reference: string;
    status: string;
    quoted_fee: number;
  } | null>(null);

  async function loadSessions() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ type: mode });
      if (dateFilter) params.set("date", dateFilter);
      if (mode === "OPEN_PLAY" && skillFilter !== "All") {
        params.set("skill", skillFilter);
      }
      const res = await fetch(`/api/sessions?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load sessions");
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load sessions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, dateFilter, skillFilter]);

  async function handleRegister(e: React.FormEvent, sessionId: number) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: playerName,
          mobile_number: mobileNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Could not submit registration.");
        return;
      }
      setConfirmation({
        sessionId,
        reference: data.reference,
        status: data.status,
        quoted_fee: data.quoted_fee,
      });
      setPlayerName("");
      setMobileNumber("");
      setActiveSessionId(null);
      await loadSessions();
    } catch {
      setSubmitError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  const isOpenPlay = mode === "OPEN_PLAY";

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
              {isOpenPlay ? "COME SOLO, PLAY TOGETHER" : "LEARN AND IMPROVE"}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-gray-900">
              {isOpenPlay ? "Open Play" : "Coaching"}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {isOpenPlay
                ? "Reserve one spot at your skill level. Join the waitlist if a session is full."
                : "Join a small-group clinic or book a 1-on-1 private lesson with our club coaches."}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="session-date-filter"
                className="mb-1 block text-xs font-semibold tracking-wider text-gray-500 uppercase"
              >
                Session Date
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="session-date-filter"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter("")}
                    className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
                  >
                    All dates
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {isOpenPlay && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
            {["All", "Beginner", "Intermediate", "Advanced"].map((level) => {
              const active = skillFilter === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSkillFilter(level)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    active
                      ? "bg-[#133223] text-white"
                      : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {level === "All" ? "All levels" : level}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Loading / Error / Empty */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
            />
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && sessions.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-gray-900">
            No {isOpenPlay ? "Open Play" : "Coaching"} sessions found
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Try clearing the date or skill level filter to see upcoming sessions.
          </p>
        </div>
      )}

      {/* Session Cards */}
      {!loading && !error && sessions.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {sessions.map((session) => {
            const isFull = session.spots_remaining === 0;
            const isExpanded = activeSessionId === session.id;
            const justConfirmed =
              confirmation && confirmation.sessionId === session.id;

            return (
              <div
                key={session.id}
                className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                      {session.type === "OPEN_PLAY"
                        ? "OPEN PLAY"
                        : session.type === "CLINIC"
                        ? "BEGINNER CLINIC"
                        : "PRIVATE LESSON"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isFull
                          ? "bg-gray-100 text-gray-700"
                          : "bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {isFull
                        ? "0 spots remaining · Full"
                        : `${session.spots_remaining} ${
                            session.spots_remaining === 1 ? "spot" : "spots"
                          } remaining`}
                    </span>
                  </div>

                  <h3 className="mt-2 text-lg font-bold text-gray-900">
                    {session.title}
                  </h3>

                  <div className="mt-2 space-y-1 text-sm text-gray-600">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-emerald-800" />
                      <span>{formatLongDate(session.session_date)}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-emerald-800" />
                      <span>
                        {formatHourRange(session.start_hour, session.end_hour)} ·{" "}
                        {session.court_name}
                      </span>
                    </p>
                    {session.coach_name && (
                      <p className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-emerald-800" />
                        <span>{session.coach_name}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                      {session.skill_level === "All"
                        ? "All levels"
                        : session.skill_level}
                    </span>
                    <span className="rounded-lg bg-[#C4F249]/30 px-2.5 py-1 text-xs font-bold text-[#133223]">
                      {formatPeso(session.fee)} per person
                    </span>
                  </div>

                  {session.description && (
                    <p className="mt-3 rounded-xl bg-[#F7F7F2] p-3 text-xs leading-relaxed text-gray-600">
                      {session.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4">
                  {justConfirmed && (
                    <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        <span>
                          {confirmation.status === "WAITLISTED"
                            ? "Added to Waitlist"
                            : "Request Submitted (Pending)"}
                        </span>
                      </div>
                      <p className="mt-1">
                        Reference: <strong>{confirmation.reference}</strong> ·{" "}
                        {formatPeso(confirmation.quoted_fee)}
                      </p>
                      <p className="mt-0.5 text-emerald-800">
                        Use &ldquo;Check booking status&rdquo; above to track updates.
                      </p>
                    </div>
                  )}

                  {!isExpanded ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSessionId(session.id);
                        setSubmitError(null);
                      }}
                      className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
                        isFull
                          ? "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
                          : "bg-[#133223] text-white hover:bg-[#1a4530]"
                      }`}
                    >
                      {isFull
                        ? "Join waitlist"
                        : session.type === "PRIVATE_LESSON"
                        ? "Request lesson"
                        : "Request a spot"}
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => handleRegister(e, session.id)}
                      className="space-y-2.5"
                    >
                      <div>
                        <label
                          htmlFor={`sess-name-${session.id}`}
                          className="mb-1 block text-xs font-medium text-gray-700"
                        >
                          Player name
                        </label>
                        <input
                          id={`sess-name-${session.id}`}
                          name="player_name"
                          type="text"
                          autoComplete="name"
                          required
                          value={playerName}
                          onChange={(e) => setPlayerName(e.target.value)}
                          placeholder="Juan Dela Cruz…"
                          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus-visible:border-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800/20"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`sess-mobile-${session.id}`}
                          className="mb-1 block text-xs font-medium text-gray-700"
                        >
                          Mobile number
                        </label>
                        <input
                          id={`sess-mobile-${session.id}`}
                          name="mobile_number"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          required
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          placeholder="09171234567…"
                          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus-visible:border-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800/20"
                        />
                      </div>
                      {submitError && (
                        <p role="alert" aria-live="polite" className="text-xs font-medium text-rose-700">
                          {submitError}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveSessionId(null)}
                          className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="flex-2 rounded-xl bg-[#133223] px-4 py-2 text-xs font-semibold tabular-nums text-white hover:bg-[#1a4530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60"
                        >
                          {submitting
                            ? "Submitting…"
                            : isFull
                            ? "Join waitlist"
                            : `Request spot · ${formatPeso(session.fee)}`}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
