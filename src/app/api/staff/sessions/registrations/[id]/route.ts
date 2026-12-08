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
    const regId = parseInt(id, 10);
    if (isNaN(regId)) {
      return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });
    }

    const body = await req.json();
    const action = String(body.action ?? "");
    const supabase = getSupabaseAdmin();

    const { data: reg, error: fetchErr } = await supabase
      .from("session_registrations")
      .select("*, sessions ( capacity )")
      .eq("id", regId)
      .single();

    if (fetchErr || !reg) {
      return NextResponse.json({ error: "Registration not found." }, { status: 404 });
    }

    let nextStatus = reg.status;
    if (action === "CONFIRM") {
      nextStatus = "CONFIRMED";
    } else if (action === "DECLINE") {
      nextStatus = "DECLINED";
    } else if (action === "CHECK_IN") {
      nextStatus = "CHECKED_IN";
    } else if (action === "RELEASE_SPOT") {
      nextStatus = "CANCELLED";
    } else if (action === "PROMOTE") {
      if (reg.status !== "WAITLISTED") {
        return NextResponse.json(
          { error: "Only waitlisted players can be promoted." },
          { status: 400 }
        );
      }
      const sess = Array.isArray(reg.sessions) ? reg.sessions[0] : reg.sessions;
      const capacity = sess?.capacity ?? 0;

      const { count } = await supabase
        .from("session_registrations")
        .select("id", { count: "exact", head: true })
        .eq("session_id", reg.session_id)
        .in("status", ["PENDING", "CONFIRMED", "CHECKED_IN"]);

      if ((count ?? 0) >= capacity) {
        return NextResponse.json(
          { error: "Session is at full capacity. Release a spot before promoting." },
          { status: 409 }
        );
      }
      nextStatus = "CONFIRMED";
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const { error } = await supabase
      .from("session_registrations")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", regId);

    if (error) throw error;
    return NextResponse.json({ ok: true, status: nextStatus });
  } catch (err) {
    console.error("PATCH /api/staff/sessions/registrations/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update registration." },
      { status: 500 }
    );
  }
}
