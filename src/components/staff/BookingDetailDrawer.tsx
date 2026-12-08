"use client";

import { useState } from "react";
import { X, CheckCircle2, XCircle, Plus } from "lucide-react";
import { formatHourRange, formatLongDate, formatPeso } from "@/lib/time";
import type { EquipmentItem, PrivateBookingRecord } from "@/lib/types";

export default function BookingDetailDrawer({
  booking,
  equipmentCatalog,
  onClose,
  onUpdated,
}: {
  booking: PrivateBookingRecord | null;
  equipmentCatalog: EquipmentItem[];
  onClose: () => void;
  onUpdated: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addEquipId, setAddEquipId] = useState<number>(equipmentCatalog[0]?.id ?? 1);
  const [paymentInput, setPaymentInput] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("GCash");

  if (!booking) return null;

  const balanceDue = Math.max(0, booking.total_amount - booking.payment_received);

  async function runAction(payload: Record<string, unknown>) {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/staff/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed");
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update booking.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                booking.status === "PENDING"
                  ? "bg-amber-100 text-amber-800"
                  : booking.status === "CONFIRMED"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-gray-100 text-gray-700"
              }`}
            >
              {booking.status === "PENDING" ? "PENDING REQUEST" : booking.status}
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-gray-900">
              {booking.player_name}
            </h3>
            <p className="text-xs text-gray-500">
              {booking.reference} · {booking.mobile_number} · {booking.source}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div>
            <p className="text-xs font-bold tracking-wider text-gray-500 uppercase">
              Schedule ({formatLongDate(booking.booking_date)})
            </p>
            <ul className="mt-2 space-y-1.5">
              {booking.slots.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-xl bg-[#F7F7F2] px-3 py-2 text-sm"
                >
                  <span className="font-medium text-gray-900">
                    {s.court_name} · {formatHourRange(s.slot_hour)}
                  </span>
                  <span className="font-semibold text-gray-700">
                    {formatPeso(s.hourly_rate)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Equipment */}
          <div>
            <p className="text-xs font-bold tracking-wider text-gray-500 uppercase">
              Equipment & extras
            </p>
            {booking.equipment.length === 0 ? (
              <p className="mt-1 text-xs text-gray-400">No equipment added.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {booking.equipment.map((eq) => (
                  <li
                    key={eq.id}
                    className="flex justify-between rounded-xl border border-gray-100 px-3 py-2"
                  >
                    <span>
                      {eq.equipment_name} × {eq.quantity}
                    </span>
                    <span className="font-semibold">{formatPeso(eq.line_total)}</span>
                  </li>
                ))}
              </ul>
            )}

            {(booking.status === "PENDING" || booking.status === "CONFIRMED") && (
              <div className="mt-3 rounded-xl border border-gray-200 p-3">
                <p className="mb-2 text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                  Add equipment to this reference
                </p>
                <div className="flex gap-2">
                  <select
                    value={addEquipId}
                    onChange={(e) => setAddEquipId(Number(e.target.value))}
                    className="flex-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
                  >
                    {equipmentCatalog.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({formatPeso(item.price)})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction({
                        action: "ADD_EQUIPMENT",
                        equipment_id: addEquipId,
                        quantity: 1,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#133223] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a4530] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Payment Summary */}
          <div className="rounded-xl border border-gray-200 bg-[#F7F7F2] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-gray-500 uppercase">
                Payment Summary (Quoted)
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  balanceDue === 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {balanceDue === 0 ? "Paid" : "Unpaid / Balance"}
              </span>
            </div>

            <div className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Total quoted</span>
                <span className="font-bold">{formatPeso(booking.total_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Received</span>
                <span>{formatPeso(booking.payment_received)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-1 font-bold text-gray-900">
                <span>Balance due</span>
                <span>{formatPeso(balanceDue)}</span>
              </div>
            </div>

            {booking.status === "CONFIRMED" && balanceDue > 0 && (
              <div className="mt-3 flex gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder={String(booking.total_amount)}
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  className="w-24 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="GCash">GCash</option>
                  <option value="Cash">Cash</option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction({
                      action: "RECORD_PAYMENT",
                      payment_received:
                        paymentInput === ""
                          ? booking.total_amount
                          : Number(paymentInput),
                      payment_method: paymentMethod,
                    })
                  }
                  className="flex-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  Mark paid
                </button>
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </p>
          )}
        </div>

        {/* Drawer Footer Actions */}
        <div className="border-t border-gray-200 p-4">
          {booking.status === "PENDING" && (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: "DECLINE" })}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                Decline request
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: "CONFIRM" })}
                className="flex flex-2 items-center justify-center gap-1.5 rounded-xl bg-[#133223] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1a4530] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C4F249]" />
                Confirm whole request
              </button>
            </div>
          )}

          {booking.status === "CONFIRMED" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction({ action: "CANCEL" })}
              className="w-full rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              Cancel confirmed booking & release slots
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
