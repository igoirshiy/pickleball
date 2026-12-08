import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getManilaDefaultDate } from "@/lib/time";

export async function GET(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : getManilaDefaultDate();

    const supabase = getSupabaseAdmin();

    const [
      venueRes,
      courtsRes,
      equipRes,
      dayBookingsRes,
      pendingBookingsRes,
      blocksRes,
      sessionsRes,
    ] = await Promise.all([
      supabase.from("venue_settings").select("*").eq("id", 1).single(),
      supabase.from("courts").select("*").order("sort_order", { ascending: true }),
      supabase.from("equipment_items").select("*").order("sort_order", { ascending: true }),
      supabase
        .from("private_bookings")
        .select(
          `
          *,
          slots:private_booking_slots ( * ),
          equipment:private_booking_equipment ( * )
        `
        )
        .eq("booking_date", targetDate)
        .order("created_at", { ascending: false }),
      supabase
        .from("private_bookings")
        .select(
          `
          *,
          slots:private_booking_slots ( * ),
          equipment:private_booking_equipment ( * )
        `
        )
        .eq("status", "PENDING")
        .order("booking_date", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("court_blocks")
        .select("*, courts ( name )")
        .eq("block_date", targetDate)
        .order("start_hour", { ascending: true }),
      supabase
        .from("sessions")
        .select(
          `
          *,
          courts ( name ),
          registrations:session_registrations ( * )
        `
        )
        .order("session_date", { ascending: true })
        .order("start_hour", { ascending: true }),
    ]);

    if (venueRes.error) throw venueRes.error;
    if (courtsRes.error) throw courtsRes.error;
    if (equipRes.error) throw equipRes.error;
    if (dayBookingsRes.error) throw dayBookingsRes.error;
    if (pendingBookingsRes.error) throw pendingBookingsRes.error;
    if (blocksRes.error) throw blocksRes.error;
    if (sessionsRes.error) throw sessionsRes.error;

    const dayBookings = dayBookingsRes.data ?? [];
    const courts = courtsRes.data ?? [];

    // Compute Daily Snapshot Reports for targetDate
    const statusCounts = {
      PENDING: 0,
      CONFIRMED: 0,
      DECLINED: 0,
      CANCELLED: 0,
    };

    let confirmedCourtHours = 0;
    let confirmedPrivateQuotedValue = 0;
    let paymentsReceived = 0;
    let outstandingBalance = 0;
    let rentalSalesTotal = 0;
    const hoursByCourt: Record<number, { court_name: string; hours: number }> = {};
    for (const c of courts) {
      hoursByCourt[c.id] = { court_name: c.name, hours: 0 };
    }

    for (const b of dayBookings) {
      const st = b.status as keyof typeof statusCounts;
      if (st in statusCounts) statusCounts[st]++;
      if (b.status === "CONFIRMED") {
        confirmedPrivateQuotedValue += b.total_amount ?? 0;
        paymentsReceived += b.payment_received ?? 0;
        outstandingBalance += Math.max(0, (b.total_amount ?? 0) - (b.payment_received ?? 0));
        rentalSalesTotal += b.equipment_subtotal ?? 0;
        const slots = b.slots ?? [];
        confirmedCourtHours += slots.length;
        for (const s of slots) {
          if (hoursByCourt[s.court_id]) {
            hoursByCourt[s.court_id].hours += 1;
          }
        }
      }
    }

    const formattedSessions = (sessionsRes.data ?? []).map((s) => {
      const regs = (s.registrations ?? []).sort((a: { id: number }, b: { id: number }) => a.id - b.id);
      const pending_count = regs.filter((r: { status: string }) => r.status === "PENDING").length;
      const confirmed_count = regs.filter((r: { status: string }) => r.status === "CONFIRMED").length;
      const checked_in_count = regs.filter((r: { status: string }) => r.status === "CHECKED_IN").length;
      const waitlisted_count = regs.filter((r: { status: string }) => r.status === "WAITLISTED").length;
      const active_count = pending_count + confirmed_count + checked_in_count;
      const courtObj = Array.isArray(s.courts) ? s.courts[0] : s.courts;

      return {
        ...s,
        court_name: courtObj?.name ?? `Court ${s.court_id}`,
        registrations: regs,
        active_count,
        pending_count,
        confirmed_count,
        checked_in_count,
        waitlisted_count,
        spots_remaining: Math.max(0, s.capacity - active_count),
      };
    });

    const daySessionAttendance = formattedSessions
      .filter((s) => s.session_date === targetDate)
      .reduce((acc, s) => acc + s.confirmed_count + s.checked_in_count, 0);

    return NextResponse.json({
      date: targetDate,
      venue: venueRes.data,
      courts,
      equipment: equipRes.data ?? [],
      dayBookings,
      pendingBookings: pendingBookingsRes.data ?? [],
      blocks: (blocksRes.data ?? []).map((blk) => {
        const cObj = Array.isArray(blk.courts) ? blk.courts[0] : blk.courts;
        return { ...blk, court_name: cObj?.name ?? `Court ${blk.court_id}` };
      }),
      sessions: formattedSessions,
      reports: {
        statusCounts,
        confirmedCourtHours,
        confirmedPrivateQuotedValue,
        paymentsReceived,
        outstandingBalance,
        rentalSalesTotal,
        daySessionAttendance,
        hoursByCourt: Object.values(hoursByCourt),
      },
    });
  } catch (err) {
    console.error("GET /api/staff/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load staff dashboard." },
      { status: 500 }
    );
  }
}
