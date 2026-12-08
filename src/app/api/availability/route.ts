import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getManilaNowParts, isWeekendDate } from "@/lib/time";
import type { SlotCell } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const manilaNow = getManilaNowParts();
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : manilaNow.date;

    const supabase = getSupabaseAdmin();

    const [venueRes, courtsRes, equipRes, locksRes, usedEquipRes] = await Promise.all([
      supabase.from("venue_settings").select("*").eq("id", 1).single(),
      supabase.from("courts").select("*").order("sort_order", { ascending: true }),
      supabase
        .from("equipment_items")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("court_slot_locks")
        .select(
          `
          court_id,
          slot_hour,
          lock_type,
          booking_id,
          session_id,
          block_id,
          private_bookings ( reference, status, player_name ),
          sessions ( title, type ),
          court_blocks ( reason )
        `
        )
        .eq("slot_date", targetDate),
      supabase
        .from("private_booking_equipment")
        .select("equipment_id, quantity, pricing_type, private_bookings!inner(booking_date, status)")
        .eq("private_bookings.booking_date", targetDate)
        .in("private_bookings.status", ["PENDING", "CONFIRMED"]),
    ]);

    if (venueRes.error) throw venueRes.error;
    if (courtsRes.error) throw courtsRes.error;
    if (equipRes.error) throw equipRes.error;
    if (locksRes.error) throw locksRes.error;

    // Calculate remaining stock per equipment item for non-hourly items
    const usedQtyMap = new Map<number, number>();
    for (const row of usedEquipRes.data ?? []) {
      if (row.pricing_type !== "PER_HOUR") {
        usedQtyMap.set(
          row.equipment_id,
          (usedQtyMap.get(row.equipment_id) ?? 0) + (row.quantity ?? 0)
        );
      }
    }

    const equipment = (equipRes.data ?? []).map((item) => ({
      ...item,
      remaining_stock:
        item.pricing_type === "PER_HOUR"
          ? item.stock
          : Math.max(0, item.stock - (usedQtyMap.get(item.id) ?? 0)),
    }));

    // Build lock lookup map: `${court_id}-${hour}` -> lock
    const lockMap = new Map<string, (typeof locksRes.data)[number]>();
    for (const lock of locksRes.data ?? []) {
      lockMap.set(`${lock.court_id}-${lock.slot_hour}`, lock);
    }

    const slots: Record<number, SlotCell[]> = {};
    const isPastDate = targetDate < manilaNow.date;
    const isToday = targetDate === manilaNow.date;

    for (const court of courtsRes.data ?? []) {
      const courtSlots: SlotCell[] = [];
      for (let h = 0; h < 24; h++) {
        const lock = lockMap.get(`${court.id}-${h}`);
        if (lock) {
          if (lock.lock_type === "PRIVATE_BOOKING") {
            const pb = Array.isArray(lock.private_bookings)
              ? lock.private_bookings[0]
              : lock.private_bookings;
            courtSlots.push({
              court_id: court.id,
              hour: h,
              status: pb?.status === "PENDING" ? "PENDING" : "BOOKED",
              label: pb?.status === "PENDING" ? "Pending" : "Booked",
              reference: pb?.reference,
              booking_id: lock.booking_id ?? undefined,
            });
          } else if (lock.lock_type === "SESSION") {
            const sess = Array.isArray(lock.sessions) ? lock.sessions[0] : lock.sessions;
            courtSlots.push({
              court_id: court.id,
              hour: h,
              status: "SESSION",
              label: sess?.title ?? "Session",
              session_id: lock.session_id ?? undefined,
            });
          } else {
            const blk = Array.isArray(lock.court_blocks)
              ? lock.court_blocks[0]
              : lock.court_blocks;
            courtSlots.push({
              court_id: court.id,
              hour: h,
              status: "BLOCKED",
              label: blk?.reason ?? "Blocked",
              block_id: lock.block_id ?? undefined,
            });
          }
          continue;
        }

        if (
          court.mode === "CLOSED" ||
          (court.mode === "CUSTOM" && (h < court.open_hour || h >= court.close_hour))
        ) {
          courtSlots.push({
            court_id: court.id,
            hour: h,
            status: "CLOSED",
            label: "Closed",
          });
          continue;
        }

        if (isPastDate || (isToday && h <= manilaNow.hour)) {
          courtSlots.push({
            court_id: court.id,
            hour: h,
            status: "PAST",
            label: "Past",
          });
          continue;
        }

        courtSlots.push({
          court_id: court.id,
          hour: h,
          status: "AVAILABLE",
          label: "Available",
        });
      }
      slots[court.id] = courtSlots;
    }

    return NextResponse.json({
      date: targetDate,
      isWeekend: isWeekendDate(targetDate),
      venue: venueRes.data,
      courts: courtsRes.data,
      equipment,
      slots,
    });
  } catch (err) {
    console.error("GET /api/availability error:", err);
    return NextResponse.json(
      { error: "Failed to load availability." },
      { status: 500 }
    );
  }
}
