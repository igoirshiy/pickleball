import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function PUT(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await req.json();
    const kind = String(body.kind ?? "");
    const supabase = getSupabaseAdmin();

    if (kind === "VENUE") {
      const { error } = await supabase
        .from("venue_settings")
        .update({
          name: String(body.name ?? "Mactan Pickleball Club").trim(),
          initials: String(body.initials ?? "MPC").trim().slice(0, 4),
          location: String(body.location ?? "").trim(),
          contact_link: String(body.contact_link ?? "").trim(),
          booking_instructions: String(body.booking_instructions ?? "").trim(),
          show_open_play: Boolean(body.show_open_play),
          show_coaching: Boolean(body.show_coaching),
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (kind === "COURT") {
      const courtId = Number(body.id);
      const { error } = await supabase
        .from("courts")
        .update({
          mode: body.mode,
          open_hour: Number(body.open_hour ?? 6),
          close_hour: Number(body.close_hour ?? 22),
          weekday_rate: Math.max(0, Number(body.weekday_rate ?? 0)),
          weekend_rate: Math.max(0, Number(body.weekend_rate ?? 0)),
          updated_at: new Date().toISOString(),
        })
        .eq("id", courtId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (kind === "EQUIPMENT") {
      const itemId = Number(body.id);
      const { error } = await supabase
        .from("equipment_items")
        .update({
          price: Math.max(0, Number(body.price ?? 0)),
          stock: Math.max(0, Number(body.stock ?? 0)),
          is_active: Boolean(body.is_active),
        })
        .eq("id", itemId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid settings type." }, { status: 400 });
  } catch (err) {
    console.error("PUT /api/staff/settings error:", err);
    return NextResponse.json(
      { error: "Failed to save settings." },
      { status: 500 }
    );
  }
}
