import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await req.json();
    const playerName = String(body.player_name ?? "").trim();
    const mobileNumber = String(body.mobile_number ?? "").trim().replace(/[\s-]/g, "");
    const bookingDate = String(body.booking_date ?? "").trim();
    const source = body.source === "MESSENGER" ? "MESSENGER" : "WALK_IN";
    const slots = Array.isArray(body.slots) ? body.slots : [];

    if (!playerName || !mobileNumber || !bookingDate || slots.length === 0) {
      return NextResponse.json(
        { error: "Player name, mobile number, date, and at least one slot are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("create_private_booking", {
      p_player_name: playerName,
      p_mobile_number: mobileNumber,
      p_booking_date: bookingDate,
      p_slots: slots,
      p_equipment: [],
      p_expected_total: null,
      p_source: source,
      p_initial_status: "CONFIRMED",
      p_notes: body.notes ?? null,
    });

    if (error) throw error;
    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.message ?? "Could not create manual booking." },
        { status: 409 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/staff/bookings error:", err);
    return NextResponse.json(
      { error: "Failed to create manual booking." },
      { status: 500 }
    );
  }
}
