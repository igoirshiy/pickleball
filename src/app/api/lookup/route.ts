import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const reference = (req.nextUrl.searchParams.get("reference") ?? "")
      .trim()
      .toUpperCase();
    const mobile = (req.nextUrl.searchParams.get("mobile") ?? "")
      .trim()
      .replace(/[\s-]/g, "");

    if (!reference || !mobile) {
      return NextResponse.json(
        { error: "Both booking reference and mobile number are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // 1. Check private bookings
    const { data: booking, error: bookingErr } = await supabase
      .from("private_bookings")
      .select(
        `
        id, reference, player_name, mobile_number, booking_date, status, source,
        court_subtotal, equipment_subtotal, total_amount, payment_received, created_at,
        private_booking_slots ( court_name, slot_hour, hourly_rate ),
        private_booking_equipment ( equipment_name, pricing_type, quantity, unit_price, line_total )
      `
      )
      .eq("reference", reference)
      .eq("mobile_number", mobile)
      .maybeSingle();

    if (bookingErr) throw bookingErr;

    if (booking) {
      return NextResponse.json({
        kind: "PRIVATE_BOOKING",
        booking: {
          reference: booking.reference,
          player_name: booking.player_name,
          booking_date: booking.booking_date,
          status: booking.status,
          court_subtotal: booking.court_subtotal,
          equipment_subtotal: booking.equipment_subtotal,
          total_amount: booking.total_amount,
          payment_received: booking.payment_received,
          slots: booking.private_booking_slots ?? [],
          equipment: booking.private_booking_equipment ?? [],
        },
      });
    }

    // 2. Check session registrations
    const { data: reg } = await supabase
      .from("session_registrations")
      .select(
        `
        id, reference, player_name, status, quoted_fee, created_at,
        sessions ( title, type, session_date, start_hour, end_hour, skill_level, coach_name, courts ( name ) )
      `
      )
      .eq("reference", reference)
      .eq("mobile_number", mobile)
      .maybeSingle();

    if (reg) {
      const sess = Array.isArray(reg.sessions) ? reg.sessions[0] : reg.sessions;
      const courtObj = sess
        ? Array.isArray(sess.courts)
          ? sess.courts[0]
          : sess.courts
        : null;
      return NextResponse.json({
        kind: "SESSION_REGISTRATION",
        registration: {
          reference: reg.reference,
          player_name: reg.player_name,
          status: reg.status,
          quoted_fee: reg.quoted_fee,
          session: sess
            ? {
                title: sess.title,
                type: sess.type,
                session_date: sess.session_date,
                start_hour: sess.start_hour,
                end_hour: sess.end_hour,
                skill_level: sess.skill_level,
                coach_name: sess.coach_name,
                court_name: courtObj?.name ?? "",
              }
            : null,
        },
      });
    }

    // Do NOT reveal whether reference exists with a different mobile number
    return NextResponse.json(
      { error: "No booking found matching that reference and mobile number." },
      { status: 404 }
    );
  } catch (err) {
    console.error("GET /api/lookup error:", err);
    return NextResponse.json(
      { error: "Unable to look up booking status." },
      { status: 500 }
    );
  }
}
