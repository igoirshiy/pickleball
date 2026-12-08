import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const playerName = String(body.player_name ?? "").trim();
    const mobileNumber = String(body.mobile_number ?? "").trim();
    const bookingDate = String(body.booking_date ?? "").trim();
    const slots = Array.isArray(body.slots) ? body.slots : [];
    const equipment = Array.isArray(body.equipment) ? body.equipment : [];
    const expectedTotal =
      typeof body.expected_total === "number" ? body.expected_total : null;

    if (!playerName || playerName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (!/^09\d{9}$/.test(mobileNumber.replace(/[\s-]/g, ""))) {
      return NextResponse.json(
        { error: "Please enter a valid 11-digit Philippine mobile number (e.g. 09171234567)." },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
      return NextResponse.json(
        { error: "Invalid booking date." },
        { status: 400 }
      );
    }
    if (slots.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one court and time slot." },
        { status: 400 }
      );
    }

    const normalizedMobile = mobileNumber.replace(/[\s-]/g, "");
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase.rpc("create_private_booking", {
      p_player_name: playerName,
      p_mobile_number: normalizedMobile,
      p_booking_date: bookingDate,
      p_slots: slots,
      p_equipment: equipment,
      p_expected_total: expectedTotal,
      p_source: "ONLINE",
      p_initial_status: "PENDING",
      p_notes: null,
    });

    if (error) {
      console.error("create_private_booking RPC error:", error);
      return NextResponse.json(
        { error: "Unable to process booking request. Please try again." },
        { status: 500 }
      );
    }

    if (!data?.ok) {
      return NextResponse.json(
        {
          error: data?.message ?? "Booking could not be saved.",
          code: data?.code ?? "BOOKING_ERROR",
          updated_court_subtotal: data?.updated_court_subtotal,
          updated_equipment_subtotal: data?.updated_equipment_subtotal,
          updated_total: data?.updated_total,
          conflict_court_id: data?.conflict_court_id,
          conflict_hour: data?.conflict_hour,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/bookings error:", err);
    return NextResponse.json(
      { error: "Failed to submit booking request." },
      { status: 500 }
    );
  }
}
