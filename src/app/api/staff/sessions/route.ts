import { NextRequest, NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { unauthorizedResponse } = await requireStaffUser();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const body = await req.json();
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase.rpc("create_staff_session", {
      p_type: body.type,
      p_title: String(body.title ?? "").trim(),
      p_description: String(body.description ?? "").trim(),
      p_court_id: Number(body.court_id),
      p_session_date: String(body.session_date ?? ""),
      p_start_hour: Number(body.start_hour),
      p_end_hour: Number(body.end_hour),
      p_skill_level: String(body.skill_level ?? "All"),
      p_coach_name: body.coach_name ? String(body.coach_name).trim() : null,
      p_fee: Number(body.fee ?? 0),
      p_capacity: Number(body.capacity ?? 1),
    });

    if (error) throw error;
    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.message ?? "Could not create session." },
        { status: 409 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/staff/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to create session." },
      { status: 500 }
    );
  }
}
