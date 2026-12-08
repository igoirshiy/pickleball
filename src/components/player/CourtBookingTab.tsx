"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  addDaysToDate,
  formatHourCompact,
  formatHourRange,
  formatLongDate,
  formatPeso,
  formatShortDate,
  getManilaDefaultDate,
  TIME_GROUPS,
} from "@/lib/time";
import type { Court, EquipmentItem, SlotCell } from "@/lib/types";

interface SelectedSlot {
  court_id: number;
  court_name: string;
  hour: number;
  rate: number;
}

interface AvailabilityResponse {
  date: string;
  isWeekend: boolean;
  courts: Court[];
  equipment: EquipmentItem[];
  slots: Record<number, SlotCell[]>;
}

export default function CourtBookingTab({
  onBookingCreated,
}: {
  onBookingCreated?: (ref: string) => void;
}) {
  const [date, setDate] = useState<string>(() => addDaysToDate(getManilaDefaultDate(), 1));
  const [pendingDateChange, setPendingDateChange] = useState<string | null>(null);

  const [data, setData] = useState<AvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeCourtId, setActiveCourtId] = useState<number>(1);
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlot[]>([]);

  // Equipment state
  const [qtyByEquipId, setQtyByEquipId] = useState<Record<number, number>>({});
  const [hourRefsByEquipId, setHourRefsByEquipId] = useState<
    Record<number, { court_id: number; slot_hour: number }[]>
  >({});

  // Form & submission state
  const [playerName, setPlayerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [priceChangedQuote, setPriceChangedQuote] = useState<{
    courtSubtotal: number;
    equipSubtotal: number;
    total: number;
    message: string;
  } | null>(null);
  const [successBooking, setSuccessBooking] = useState<{
    reference: string;
    total_amount: number;
  } | null>(null);

  async function fetchAvailability(targetDate: string) {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/availability?date=${targetDate}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load availability");
      setData(json);
      if (json.courts?.length && !json.courts.some((c: Court) => c.id === activeCourtId)) {
        setActiveCourtId(json.courts[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load court availability.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAvailability(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  function handleDateInput(newDate: string) {
    if (!newDate || newDate === date) return;
    if (selectedSlots.length > 0) {
      setPendingDateChange(newDate);
    } else {
      setDate(newDate);
      setSuccessBooking(null);
    }
  }

  function confirmDateChange() {
    if (!pendingDateChange) return;
    setSelectedSlots([]);
    setQtyByEquipId({});
    setHourRefsByEquipId({});
    setPriceChangedQuote(null);
    setSubmitError(null);
    setDate(pendingDateChange);
    setPendingDateChange(null);
  }

  function getCourtRate(court: Court): number {
    return data?.isWeekend ? court.weekend_rate : court.weekday_rate;
  }

  function toggleSlot(court: Court, hour: number) {
    setSuccessBooking(null);
    setPriceChangedQuote(null);
    setSubmitError(null);
    const exists = selectedSlots.some(
      (s) => s.court_id === court.id && s.hour === hour
    );
    if (exists) {
      setSelectedSlots((prev) =>
        prev.filter((s) => !(s.court_id === court.id && s.hour === hour))
      );
      // Also remove any per-hour equipment attached to this slot
      setHourRefsByEquipId((prev) => {
        const next: typeof prev = {};
        for (const [eqId, refs] of Object.entries(prev)) {
          next[Number(eqId)] = refs.filter(
            (r) => !(r.court_id === court.id && r.slot_hour === hour)
          );
        }
        return next;
      });
    } else {
      setSelectedSlots((prev) =>
        [
          ...prev,
          {
            court_id: court.id,
            court_name: court.name,
            hour,
            rate: getCourtRate(court),
          },
        ].sort((a, b) => a.court_id - b.court_id || a.hour - b.hour)
      );
    }
  }

  function applyBeginnerBundle() {
    if (!data) return;
    const paddle = data.equipment.find((e) =>
      e.name.toLowerCase().includes("paddle")
    );
    const ballPack = data.equipment.find((e) =>
      e.name.toLowerCase().includes("ball pack")
    );
    const trainingKit = data.equipment.find((e) =>
      e.name.toLowerCase().includes("training kit")
    );

    if (paddle && (paddle.remaining_stock ?? paddle.stock) > 0) {
      setQtyByEquipId((prev) => ({
        ...prev,
        [paddle.id]: Math.max(1, prev[paddle.id] ?? 0),
      }));
    }
    if (ballPack && (ballPack.remaining_stock ?? ballPack.stock) > 0) {
      setQtyByEquipId((prev) => ({
        ...prev,
        [ballPack.id]: Math.max(1, prev[ballPack.id] ?? 0),
      }));
    }
    if (trainingKit && selectedSlots.length > 0 && trainingKit.stock > 0) {
      const first = selectedSlots[0];
      setHourRefsByEquipId((prev) => {
        const existing = prev[trainingKit.id] ?? [];
        const hasFirst = existing.some(
          (r) => r.court_id === first.court_id && r.slot_hour === first.hour
        );
        if (hasFirst) return prev;
        return {
          ...prev,
          [trainingKit.id]: [
            ...existing,
            { court_id: first.court_id, slot_hour: first.hour },
          ],
        };
      });
    }
  }

  const activeCourt = useMemo(
    () => data?.courts.find((c) => c.id === activeCourtId) ?? data?.courts[0] ?? null,
    [data, activeCourtId]
  );

  const groupedByCourt = useMemo(() => {
    const map = new Map<number, { courtName: string; slots: SelectedSlot[]; subtotal: number }>();
    for (const s of selectedSlots) {
      const entry = map.get(s.court_id) ?? {
        courtName: s.court_name,
        slots: [],
        subtotal: 0,
      };
      entry.slots.push(s);
      entry.subtotal += s.rate;
      map.set(s.court_id, entry);
    }
    return Array.from(map.entries());
  }, [selectedSlots]);

  const courtSubtotal = useMemo(
    () => selectedSlots.reduce((acc, s) => acc + s.rate, 0),
    [selectedSlots]
  );

  const equipmentSubtotal = useMemo(() => {
    if (!data) return 0;
    let sum = 0;
    for (const item of data.equipment) {
      if (item.pricing_type === "PER_HOUR") {
        const refs = hourRefsByEquipId[item.id] ?? [];
        sum += refs.length * item.price;
      } else {
        const q = qtyByEquipId[item.id] ?? 0;
        sum += q * item.price;
      }
    }
    return sum;
  }, [data, qtyByEquipId, hourRefsByEquipId]);

  const grandTotal = courtSubtotal + equipmentSubtotal;

  async function submitBooking(ignoreExpectedTotal = false) {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const equipmentPayload = (data?.equipment ?? [])
        .map((item) => {
          if (item.pricing_type === "PER_HOUR") {
            const refs = hourRefsByEquipId[item.id] ?? [];
            return refs.length > 0
              ? { equipment_id: item.id, quantity: refs.length, slot_refs: refs }
              : null;
          }
          const qty = qtyByEquipId[item.id] ?? 0;
          return qty > 0
            ? { equipment_id: item.id, quantity: qty, slot_refs: [] }
            : null;
        })
        .filter(Boolean);

      const expected = ignoreExpectedTotal
        ? priceChangedQuote?.total ?? null
        : grandTotal;

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: playerName,
          mobile_number: mobileNumber,
          booking_date: date,
          slots: selectedSlots.map((s) => ({
            court_id: s.court_id,
            slot_hour: s.hour,
          })),
          equipment: equipmentPayload,
          expected_total: expected,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        if (json.code === "PRICE_CHANGED") {
          setPriceChangedQuote({
            courtSubtotal: json.updated_court_subtotal,
            equipSubtotal: json.updated_equipment_subtotal,
            total: json.updated_total,
            message: json.error,
          });
          await fetchAvailability(date);
          return;
        }
        setSubmitError(json.error ?? "Unable to save booking.");
        await fetchAvailability(date);
        return;
      }

      setSuccessBooking({
        reference: json.reference,
        total_amount: json.total_amount,
      });
      setSelectedSlots([]);
      setQtyByEquipId({});
      setHourRefsByEquipId({});
      setPriceChangedQuote(null);
      setPlayerName("");
      setMobileNumber("");
      await fetchAvailability(date);
      onBookingCreated?.(json.reference);
    } catch {
      setSubmitError("Network error while submitting booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top row: Step 1 (Date) + Step 2 (Court selector) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Step 1 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#133223] text-xs font-bold text-[#C4F249]">
              1
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900">Choose a date</h2>
              <p className="text-xs text-gray-500">Cebu local time (UTC+8)</p>
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="booking-date"
              className="mb-1 block text-xs font-semibold tracking-wider text-gray-500 uppercase"
            >
              Booking Date
            </label>
            <input
              id="booking-date"
              type="date"
              min={getManilaDefaultDate()}
              value={date}
              onChange={(e) => handleDateInput(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-medium focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
            />
          </div>

          {pendingDateChange && (
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">
                Changing date to {formatShortDate(pendingDateChange)} will clear your{" "}
                {selectedSlots.length} selected slot(s) from {formatShortDate(date)}.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDateChange(null)}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Keep current date
                </button>
                <button
                  type="button"
                  onClick={confirmDateChange}
                  className="rounded-lg bg-amber-900 px-2.5 py-1 font-semibold text-white hover:bg-amber-950"
                >
                  Switch & clear
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F7F2] px-3.5 py-2.5 text-xs">
            <span className="text-gray-600">
              Rates for {formatShortDate(date)}
            </span>
            <span className="rounded-full bg-[#C4F249]/40 px-2.5 py-0.5 font-bold text-[#133223]">
              {data?.isWeekend ? "Weekend rate" : "Weekday rate"}
            </span>
          </div>
        </div>

        {/* Step 2 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#133223] text-xs font-bold text-[#C4F249]">
              2
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Choose your courts and times
              </h2>
              <p className="text-xs text-gray-500">
                Your selected slots stay saved when switching courts on the same date.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(data?.courts ?? []).map((court) => {
              const isSelectedCourt = activeCourt?.id === court.id;
              const selectedCount = selectedSlots.filter(
                (s) => s.court_id === court.id
              ).length;
              const rate = getCourtRate(court);

              return (
                <button
                  key={court.id}
                  type="button"
                  onClick={() => setActiveCourtId(court.id)}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
                    isSelectedCourt
                      ? "border-[#133223] bg-[#133223] text-white shadow-sm"
                      : "border-gray-200 bg-white text-gray-900 hover:border-emerald-700/50 hover:bg-[#F7F7F2]"
                  }`}
                >
                  <span className="text-sm font-bold">{court.name}</span>
                  <span
                    className={`mt-0.5 text-xs ${
                      isSelectedCourt ? "text-[#C4F249]" : "text-gray-500"
                    }`}
                  >
                    {court.mode === "CLOSED" ? "Closed" : `${formatPeso(rate)}/hr`}
                  </span>
                  {selectedCount > 0 && (
                    <span
                      className={`mt-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isSelectedCourt
                          ? "bg-[#C4F249] text-[#133223]"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      · {selectedCount} selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom row: Step 3 (Time slots) + Review Booking Sidebar */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Step 3 */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4">
            <div>
              <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                STEP 3
              </p>
              <h3 className="text-lg font-bold text-gray-900">
                Select times on {activeCourt?.name ?? "Court"}
              </h3>
              <p className="text-xs text-gray-500">
                {formatLongDate(date)} ·{" "}
                {activeCourt
                  ? activeCourt.mode === "CLOSED"
                    ? "Closed"
                    : `${formatPeso(getCourtRate(activeCourt))}/hour`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#133223]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-gray-400" />
                Booked / Closed
              </span>
            </div>
          </div>

          {loading && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-xl bg-gray-100"
                />
              ))}
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {!loading && !loadError && activeCourt && data && (
            <div className="mt-5 space-y-6">
              {TIME_GROUPS.map((group) => {
                const courtSlots = data.slots[activeCourt.id] ?? [];
                return (
                  <div key={group.key}>
                    <div className="mb-2.5 flex items-baseline justify-between">
                      <h4 className="text-xs font-bold tracking-wider text-gray-500 uppercase">
                        {group.label}
                      </h4>
                      <span className="text-xs text-gray-400">{group.subtitle}</span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {group.hours.map((hour) => {
                        const cell = courtSlots.find((c) => c.hour === hour);
                        const status = cell?.status ?? "CLOSED";
                        const isSelected = selectedSlots.some(
                          (s) => s.court_id === activeCourt.id && s.hour === hour
                        );
                        const isAvailable = status === "AVAILABLE";

                        let cardClass =
                          "border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed";
                        let statusText = cell?.label ?? "Closed";

                        if (isSelected) {
                          cardClass =
                            "border-[#133223] bg-emerald-50 text-[#133223] ring-1 ring-[#133223] cursor-pointer";
                          statusText = "✓ Selected";
                        } else if (isAvailable) {
                          cardClass =
                            "border-gray-200 bg-white text-gray-900 hover:border-[#133223] hover:bg-[#F7F7F2] cursor-pointer";
                          statusText = "Available";
                        } else if (status === "PENDING") {
                          cardClass =
                            "border-amber-200 bg-amber-50 text-amber-800 cursor-not-allowed";
                          statusText = "Pending";
                        } else if (status === "BOOKED" || status === "SESSION" || status === "BLOCKED") {
                          cardClass =
                            "border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed";
                          statusText = status === "BOOKED" ? "Booked" : cell?.label ?? "Occupied";
                        }

                        return (
                          <button
                            key={hour}
                            type="button"
                            disabled={!isAvailable && !isSelected}
                            onClick={() => toggleSlot(activeCourt, hour)}
                            className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-emerald-700 ${cardClass}`}
                          >
                            <span className="text-sm font-semibold">
                              {formatHourRange(hour)}
                            </span>
                            <span className="text-xs font-semibold">{statusText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Review Booking Sidebar */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:col-span-4">
          <p className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
            REVIEW BOOKING
          </p>
          <h3 className="mt-1 text-lg font-bold text-gray-900">
            {selectedSlots.length === 0
              ? "Select a time"
              : `${selectedSlots.length} court-${
                  selectedSlots.length === 1 ? "hour" : "hours"
                } selected`}
          </h3>
          <p className="text-xs text-gray-500">{formatLongDate(date)}</p>

          {successBooking && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                <span>Request submitted!</span>
              </div>
              <p className="mt-1.5 text-xs">
                Reference: <strong className="text-sm">{successBooking.reference}</strong>
              </p>
              <p className="mt-1 text-xs">
                Status: <strong>Pending</strong> · Total quoted:{" "}
                <strong>{formatPeso(successBooking.total_amount)}</strong>
              </p>
              <p className="mt-2 text-xs text-emerald-800">
                Staff will review your request. Use &ldquo;Check booking status&rdquo; above with
                your reference and mobile number anytime.
              </p>
            </div>
          )}

          {/* Selected slots breakdown */}
          {groupedByCourt.length > 0 && (
            <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
              {groupedByCourt.map(([cId, group]) => (
                <div key={cId} className="rounded-xl bg-[#F7F7F2] p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                    <span>{group.courtName}</span>
                    <span>{formatPeso(group.subtotal)}</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {group.slots.map((s) => (
                      <li
                        key={`${s.court_id}-${s.hour}`}
                        className="flex items-center justify-between text-xs text-gray-700"
                      >
                        <span>
                          {formatHourRange(s.hour)} · {formatPeso(s.rate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const court = data?.courts.find((c) => c.id === s.court_id);
                            if (court) toggleSlot(court, s.hour);
                          }}
                          aria-label={`Remove ${s.court_name} ${formatHourRange(s.hour)}`}
                          className="rounded p-1 text-gray-400 hover:bg-white hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Equipment & Extras */}
          <div className="mt-5 border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-gray-900">
                  Equipment and extras
                </h4>
                <p className="text-[11px] text-gray-500">
                  Reserved under the same reference
                </p>
              </div>
              <button
                type="button"
                onClick={applyBeginnerBundle}
                className="inline-flex items-center gap-1 rounded-lg bg-[#C4F249]/50 px-2.5 py-1 text-[11px] font-bold text-[#133223] hover:bg-[#C4F249]"
              >
                <Sparkles className="h-3 w-3" />
                Beginner bundle
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {(data?.equipment ?? []).map((item) => {
                const maxStock = item.remaining_stock ?? item.stock;
                const qty = qtyByEquipId[item.id] ?? 0;
                const refs = hourRefsByEquipId[item.id] ?? [];

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-gray-200 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-gray-900">{item.name}</p>
                        <p className="text-[11px] text-gray-500">
                          {formatPeso(item.price)}
                          {item.pricing_type === "PER_BOOKING"
                            ? "/booking"
                            : item.pricing_type === "PER_PACK"
                            ? "/pack"
                            : "/hour"}{" "}
                          · {maxStock} available
                        </p>
                      </div>

                      {item.pricing_type !== "PER_HOUR" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setQtyByEquipId((prev) => ({
                                ...prev,
                                [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1),
                              }))
                            }
                            aria-label={`Decrease ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-bold">{qty}</span>
                          <button
                            type="button"
                            disabled={qty >= maxStock}
                            onClick={() =>
                              setQtyByEquipId((prev) => ({
                                ...prev,
                                [item.id]: Math.min(maxStock, (prev[item.id] ?? 0) + 1),
                              }))
                            }
                            aria-label={`Increase ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {item.pricing_type === "PER_HOUR" && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selectedSlots.length === 0 ? (
                          <span className="text-[11px] text-gray-400">
                            Select court hours to add hourly gear
                          </span>
                        ) : (
                          selectedSlots.map((slot) => {
                            const active = refs.some(
                              (r) =>
                                r.court_id === slot.court_id &&
                                r.slot_hour === slot.hour
                            );
                            return (
                              <button
                                key={`${slot.court_id}-${slot.hour}`}
                                type="button"
                                onClick={() => {
                                  setHourRefsByEquipId((prev) => {
                                    const current = prev[item.id] ?? [];
                                    if (active) {
                                      return {
                                        ...prev,
                                        [item.id]: current.filter(
                                          (r) =>
                                            !(
                                              r.court_id === slot.court_id &&
                                              r.slot_hour === slot.hour
                                            )
                                        ),
                                      };
                                    }
                                    return {
                                      ...prev,
                                      [item.id]: [
                                        ...current,
                                        {
                                          court_id: slot.court_id,
                                          slot_hour: slot.hour,
                                        },
                                      ],
                                    };
                                  });
                                }}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                  active
                                    ? "border-[#133223] bg-[#133223] text-[#C4F249]"
                                    : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                                }`}
                              >
                                C{slot.court_id} {formatHourCompact(slot.hour)}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals */}
          <div className="mt-5 space-y-1.5 border-t border-gray-100 pt-4 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Court charges · {selectedSlots.length} hr(s)</span>
              <span className="tabular-nums">{formatPeso(courtSubtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Equipment and extras</span>
              <span className="tabular-nums">{formatPeso(equipmentSubtotal)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold text-gray-900">
              <span>Grand total</span>
              <span className="tabular-nums">{formatPeso(grandTotal)}</span>
            </div>
          </div>

          {priceChangedQuote && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-bold">Updated quote for review</p>
              <p className="mt-1">{priceChangedQuote.message}</p>
              <p className="mt-1 font-semibold">
                New total: {formatPeso(priceChangedQuote.total)}
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitBooking(true)}
                className="mt-2 w-full rounded-lg bg-amber-900 px-3 py-2 font-semibold text-white hover:bg-amber-950"
              >
                Accept updated quote & submit ({formatPeso(priceChangedQuote.total)})
              </button>
            </div>
          )}

          {/* Player Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitBooking(false);
            }}
            className="mt-5 space-y-3 border-t border-gray-100 pt-4"
          >
            <div>
              <label
                htmlFor="booking-player-name"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Player name <span className="text-rose-600">*</span>
              </label>
              <input
                id="booking-player-name"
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
                htmlFor="booking-mobile"
                className="mb-1 block text-xs font-medium text-gray-700"
              >
                Mobile number <span className="text-rose-600">*</span>
              </label>
              <input
                id="booking-mobile"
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
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={selectedSlots.length === 0 || submitting}
              className="w-full rounded-xl bg-[#133223] px-4 py-3 text-sm font-semibold tabular-nums text-white transition-colors hover:bg-[#1a4530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Submitting request…"
                : `Request booking · ${formatPeso(grandTotal)}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
