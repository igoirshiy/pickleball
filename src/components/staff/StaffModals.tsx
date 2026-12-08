"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { formatHourCompact } from "@/lib/time";
import type { Court } from "@/lib/types";

export function AddBookingModal({
  courts,
  defaultDate,
  onClose,
  onSaved,
}: {
  courts: Court[];
  defaultDate: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [courtId, setCourtId] = useState(courts[0]?.id ?? 1);
  const [date, setDate] = useState(defaultDate);
  const [playerName, setPlayerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [source, setSource] = useState<"WALK_IN" | "MESSENGER">("WALK_IN");
  const [selectedHours, setSelectedHours] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleHour(h: number) {
    setSelectedHours((prev) =>
      prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (selectedHours.length === 0) {
      setError("Select at least one hour.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/staff/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: playerName,
          mobile_number: mobileNumber,
          booking_date: date,
          source,
          slots: selectedHours.map((h) => ({ court_id: courtId, slot_hour: h })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save booking");
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-lg font-bold text-gray-900">Add manual booking</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Court</label>
              <select
                value={courtId}
                onChange={(e) => setCourtId(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {courts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Player name</label>
              <input
                type="text"
                required
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Mobile number</label>
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="09XXXXXXXXX"
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Source</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as "WALK_IN" | "MESSENGER")}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="WALK_IN">Walk-in</option>
              <option value="MESSENGER">Messenger</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              Time slots (24-hour)
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 24 }, (_, h) => {
                const active = selectedHours.includes(h);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => toggleHour(h)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      active
                        ? "border-[#133223] bg-[#133223] text-[#C4F249]"
                        : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {formatHourCompact(h)}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#133223] py-2.5 text-sm font-semibold text-white hover:bg-[#1a4530] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save confirmed booking"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function BlockTimeModal({
  courts,
  defaultDate,
  onClose,
  onSaved,
}: {
  courts: Court[];
  defaultDate: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [courtId, setCourtId] = useState(courts[0]?.id ?? 1);
  const [date, setDate] = useState(defaultDate);
  const [startHour, setStartHour] = useState(12);
  const [endHour, setEndHour] = useState(14);
  const [reason, setReason] = useState("Maintenance");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/staff/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          court_id: courtId,
          block_date: date,
          start_hour: startHour,
          end_hour: endHour,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to block court time");
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to block time.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-lg font-bold text-gray-900">Block court time</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Court</label>
              <select
                value={courtId}
                onChange={(e) => setCourtId(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {courts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Starts</label>
              <select
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourCompact(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Ends</label>
              <select
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? "12AM (Next day)" : formatHourCompact(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Reason</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Maintenance / Private event"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#133223] py-2.5 text-sm font-semibold text-white hover:bg-[#1a4530] disabled:opacity-50"
          >
            {saving
              ? "Blocking..."
              : `Block ${Math.max(1, endHour - startHour)} hour(s)`}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AddSessionModal({
  courts,
  defaultDate,
  onClose,
  onSaved,
}: {
  courts: Court[];
  defaultDate: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [type, setType] = useState<"OPEN_PLAY" | "CLINIC" | "PRIVATE_LESSON">("OPEN_PLAY");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courtId, setCourtId] = useState(courts[0]?.id ?? 1);
  const [date, setDate] = useState(defaultDate);
  const [startHour, setStartHour] = useState(16);
  const [endHour, setEndHour] = useState(18);
  const [skillLevel, setSkillLevel] = useState("Beginner");
  const [coachName, setCoachName] = useState("");
  const [fee, setFee] = useState(200);
  const [capacity, setCapacity] = useState(8);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/staff/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title,
          description,
          court_id: courtId,
          session_date: date,
          start_hour: startHour,
          end_hour: endHour,
          skill_level: skillLevel,
          coach_name: coachName || null,
          fee,
          capacity: type === "PRIVATE_LESSON" ? 1 : capacity,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to create session");
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-lg font-bold text-gray-900">Create session</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Type</label>
              <select
                value={type}
                onChange={(e) => {
                  const val = e.target.value as "OPEN_PLAY" | "CLINIC" | "PRIVATE_LESSON";
                  setType(val);
                  if (val === "PRIVATE_LESSON") setCapacity(1);
                }}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="OPEN_PLAY">Open Play</option>
                <option value="CLINIC">Clinic</option>
                <option value="PRIVATE_LESSON">Private Lesson</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Skill level</label>
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="All">All levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Sunday Morning Open Play"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Court</label>
              <select
                value={courtId}
                onChange={(e) => setCourtId(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {courts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Starts</label>
              <select
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourCompact(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Ends</label>
              <select
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? "12AM (Next day)" : formatHourCompact(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Fee (₱)</label>
              <input
                type="number"
                min={0}
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Capacity</label>
              <input
                type="number"
                min={1}
                disabled={type === "PRIVATE_LESSON"}
                value={type === "PRIVATE_LESSON" ? 1 : capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Coach</label>
              <input
                type="text"
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#133223] py-2.5 text-sm font-semibold text-white hover:bg-[#1a4530] disabled:opacity-50"
          >
            {saving ? "Creating..." : "Publish session"}
          </button>
        </form>
      </div>
    </div>
  );
}
