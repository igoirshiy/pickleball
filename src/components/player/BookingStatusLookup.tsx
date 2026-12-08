"use client";

import { useState } from "react";
import { Search, X, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { formatHourRange, formatLongDate, formatPeso } from "@/lib/time";

interface LookupResult {
  kind: "PRIVATE_BOOKING" | "SESSION_REGISTRATION";
  booking?: {
    reference: string;
    player_name: string;
    booking_date: string;
    status: string;
    court_subtotal: number;
    equipment_subtotal: number;
    total_amount: number;
    payment_received: number;
    slots: { court_name: string; slot_hour: number; hourly_rate: number }[];
    equipment: {
      equipment_name: string;
      quantity: number;
      line_total: number;
    }[];
  };
  registration?: {
    reference: string;
    player_name: string;
    status: string;
    quoted_fee: number;
    session: {
      title: string;
      type: string;
      session_date: string;
      start_hour: number;
      end_hour: number;
      skill_level: string;
      coach_name: string | null;
      court_name: string;
    } | null;
  };
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    CHECKED_IN: "bg-emerald-100 text-emerald-800 border-emerald-200",
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    WAITLISTED: "bg-blue-100 text-blue-800 border-blue-200",
    DECLINED: "bg-rose-100 text-rose-800 border-rose-200",
    CANCELLED: "bg-gray-100 text-gray-700 border-gray-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] ?? "bg-gray-100 text-gray-700 border-gray-200"
      }`}
    >
      {status === "CONFIRMED" || status === "CHECKED_IN" ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <Clock className="h-3.5 w-3.5" />
      )}
      {status.replace("_", " ")}
    </span>
  );
}

export default function BookingStatusLookup({
  initialReference = "",
  onClose,
}: {
  initialReference?: string;
  onClose: () => void;
}) {
  const [reference, setReference] = useState(initialReference);
  const [mobile, setMobile] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResult | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!reference.trim() || !mobile.trim()) {
      setError("Enter both your booking reference and mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/lookup?reference=${encodeURIComponent(
          reference.trim()
        )}&mobile=${encodeURIComponent(mobile.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No booking found matching that reference and mobile number.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error while checking status. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
              Booking Status Lookup
            </p>
            <p className="text-xs text-gray-500">
              Enter your booking reference and the mobile number used when submitting.
            </p>
          </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking status lookup"
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
        </div>

        <form
          onSubmit={handleLookup}
          className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-5">
            <label
              htmlFor="lookup-ref"
              className="mb-1 block text-xs font-medium text-gray-700"
            >
              Booking reference
            </label>
            <input
              id="lookup-ref"
              name="reference"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="MPC-1001…"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm uppercase focus-visible:border-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800/20"
            />
          </div>
          <div className="sm:col-span-5">
            <label
              htmlFor="lookup-mobile"
              className="mb-1 block text-xs font-medium text-gray-700"
            >
              Mobile number
            </label>
            <input
              id="lookup-mobile"
              name="mobile"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="09171234567…"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus-visible:border-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800/20"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#133223] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1a4530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
              {loading ? "Checking…" : "Check status"}
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result?.kind === "PRIVATE_BOOKING" && result.booking && (
          <div className="mt-4 rounded-xl border border-gray-200 bg-[#F7F7F2] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3">
              <div>
                <span className="text-xs font-semibold text-gray-500">
                  {result.booking.reference}
                </span>
                <h4 className="text-base font-bold text-gray-900">
                  {result.booking.player_name}
                </h4>
                <p className="text-xs text-gray-600">
                  {formatLongDate(result.booking.booking_date)} · Cebu local time (UTC+8)
                </p>
              </div>
              <StatusBadge status={result.booking.status} />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-gray-500">
                  Reserved slots
                </p>
                <ul className="space-y-1 text-sm text-gray-800">
                  {result.booking.slots.map((s, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>
                        {s.court_name} · {formatHourRange(s.slot_hour)}
                      </span>
                      <span className="font-medium">{formatPeso(s.hourly_rate)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-gray-500">
                  Quote summary (fixed at submission)
                </p>
                <div className="space-y-1 text-sm text-gray-800">
                  <div className="flex justify-between">
                    <span>Court charges</span>
                    <span>{formatPeso(result.booking.court_subtotal)}</span>
                  </div>
                  {result.booking.equipment.map((eq, idx) => (
                    <div key={idx} className="flex justify-between text-gray-600">
                      <span>
                        {eq.equipment_name} × {eq.quantity}
                      </span>
                      <span>{formatPeso(eq.line_total)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-gray-200 pt-1 font-bold text-gray-900">
                    <span>Grand total</span>
                    <span>{formatPeso(result.booking.total_amount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {result?.kind === "SESSION_REGISTRATION" && result.registration && (
          <div className="mt-4 rounded-xl border border-gray-200 bg-[#F7F7F2] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-gray-500">
                  {result.registration.reference}
                </span>
                <h4 className="text-base font-bold text-gray-900">
                  {result.registration.player_name} — {result.registration.session?.title}
                </h4>
                {result.registration.session && (
                  <p className="text-xs text-gray-600">
                    {formatLongDate(result.registration.session.session_date)} ·{" "}
                    {formatHourRange(
                      result.registration.session.start_hour,
                      result.registration.session.end_hour
                    )}{" "}
                    · {result.registration.session.court_name}
                    {result.registration.session.coach_name
                      ? ` · ${result.registration.session.coach_name}`
                      : ""}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-gray-900">
                  {formatPeso(result.registration.quoted_fee)}
                </span>
                <StatusBadge status={result.registration.status} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
