import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const typeParam = req.nextUrl.searchParams.get("type"); // OPEN_PLAY | COACHING
    const skillParam = req.nextUrl.searchParams.get("skill");

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("sessions")
      .select(
        `
        *,
        courts ( name ),
        session_registrations ( id, status )
      `
      )
      .eq("is_published", true)
      .order("session_date", { ascending: true })
      .order("start_hour", { ascending: true });

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      query = query.eq("session_date", dateParam);
    }
    if (typeParam === "OPEN_PLAY") {
      query = query.eq("type", "OPEN_PLAY");
    } else if (typeParam === "COACHING") {
      query = query.in("type", ["CLINIC", "PRIVATE_LESSON"]);
    }
    if (skillParam && skillParam !== "All") {
      query = query.eq("skill_level", skillParam);
    }

    const { data, error } = await query;
    if (error) throw error;

    const sessions = (data ?? []).map((s) => {
      const regs = s.session_registrations ?? [];
      const pending_count = regs.filter((r: { status: string }) => r.status === "PENDING").length;
      const confirmed_count = regs.filter((r: { status: string }) => r.status === "CONFIRMED").length;
      const checked_in_count = regs.filter((r: { status: string }) => r.status === "CHECKED_IN").length;
      const waitlisted_count = regs.filter((r: { status: string }) => r.status === "WAITLISTED").length;
      const active_count = pending_count + confirmed_count + checked_in_count;
      const courtObj = Array.isArray(s.courts) ? s.courts[0] : s.courts;

      return {
        id: s.id,
        type: s.type,
        title: s.title,
        description: s.description,
        court_id: s.court_id,
        court_name: courtObj?.name ?? `Court ${s.court_id}`,
        session_date: s.session_date,
        start_hour: s.start_hour,
        end_hour: s.end_hour,
        skill_level: s.skill_level,
        coach_name: s.coach_name,
        fee: s.fee,
        capacity: s.capacity,
        is_published: s.is_published,
        active_count,
        pending_count,
        confirmed_count,
        checked_in_count,
        waitlisted_count,
        spots_remaining: Math.max(0, s.capacity - active_count),
      };
    });

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("GET /api/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to load sessions." },
      { status: 500 }
    );
  }
}
