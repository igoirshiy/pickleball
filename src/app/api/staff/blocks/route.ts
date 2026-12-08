import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await req.json();
    const courtId = Number(body.court_id);
    const blockDate = String(body.block_date ?? "");
    const startHour = Number(body.start_hour);
    const endHour = Number(body.end_hour);
    const reason = String(body.reason ?? "Maintenance").trim();

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("create_staff_block", {
      p_court_id: courtId,
      p_block_date: blockDate,
      p_start_hour: startHour,
      p_end_hour: endHour,
      p_reason: reason,
    });

    if (error) throw error;
    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.message ?? "Cannot block overlapping time." },
        { status: 409 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/staff/blocks error:", err);
    return NextResponse.json({ error: "Failed to block court time." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid block ID." }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("court_blocks").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/staff/blocks error:", err);
    return NextResponse.json({ error: "Failed to remove block." }, { status: 500 });
  }
}
