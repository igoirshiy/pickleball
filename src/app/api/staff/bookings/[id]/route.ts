import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const { id } = await context.params;
    const bookingId = parseInt(id, 10);
    if (isNaN(bookingId)) {
      return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
    }

    const body = await req.json();
    const action = String(body.action ?? "");
    const supabase = getSupabaseAdmin();

    const { data: booking, error: fetchErr } = await supabase
      .from("private_bookings")
      .select("*")
      .eq("id", bookingId)
      .single();

    if (fetchErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (action === "CONFIRM") {
      if (booking.status !== "PENDING") {
        return NextResponse.json(
          { error: "Only pending bookings can be confirmed." },
          { status: 400 }
        );
      }
      const { error } = await supabase
        .from("private_bookings")
        .update({ status: "CONFIRMED", updated_at: new Date().toISOString() })
        .eq("id", bookingId);
      if (error) throw error;
      return NextResponse.json({ ok: true, status: "CONFIRMED" });
    }

    if (action === "DECLINE" || action === "CANCEL") {
      const nextStatus = action === "DECLINE" ? "DECLINED" : "CANCELLED";
      const { error: delErr } = await supabase
        .from("court_slot_locks")
        .delete()
        .eq("booking_id", bookingId);
      if (delErr) throw delErr;

      const { error: updErr } = await supabase
        .from("private_bookings")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", bookingId);
      if (updErr) throw updErr;
      return NextResponse.json({ ok: true, status: nextStatus });
    }

    if (action === "RECORD_PAYMENT") {
      const amount = Number(body.payment_received ?? 0);
      const method = String(body.payment_method ?? "Cash");
      const { error } = await supabase
        .from("private_bookings")
        .update({
          payment_received: Math.max(0, amount),
          payment_method: method,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bookingId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (action === "ADD_EQUIPMENT") {
      const equipmentId = Number(body.equipment_id);
      const quantity = Math.max(1, Number(body.quantity ?? 1));
      const { data: item } = await supabase
        .from("equipment_items")
        .select("*")
        .eq("id", equipmentId)
        .single();
      if (!item) {
        return NextResponse.json({ error: "Equipment not found." }, { status: 404 });
      }
      const lineTotal = item.price * quantity;
      const { error: insErr } = await supabase.from("private_booking_equipment").insert({
        booking_id: bookingId,
        equipment_id: item.id,
        equipment_name: item.name,
        pricing_type: item.pricing_type,
        unit_price: item.price,
        quantity,
        slot_refs: [],
        line_total: lineTotal,
      });
      if (insErr) throw insErr;

      const newEquipSubtotal = (booking.equipment_subtotal ?? 0) + lineTotal;
      const newTotal = (booking.court_subtotal ?? 0) + newEquipSubtotal;
      const { error: updErr } = await supabase
        .from("private_bookings")
        .update({
          equipment_subtotal: newEquipSubtotal,
          total_amount: newTotal,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bookingId);
      if (updErr) throw updErr;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/staff/bookings/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update booking." },
      { status: 500 }
    );
  }
}
