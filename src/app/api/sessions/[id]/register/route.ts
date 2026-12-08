import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sessionId = parseInt(id, 10);
    if (isNaN(sessionId)) {
      return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
    }

    const body = await req.json();
    const playerName = String(body.player_name ?? "").trim();
    const mobileNumber = String(body.mobile_number ?? "").trim().replace(/[\s-]/g, "");

    if (!playerName || playerName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (!/^09\d{9}$/.test(mobileNumber)) {
      return NextResponse.json(
        { error: "Please enter a valid 11-digit mobile number (e.g. 09171234567)." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("register_for_session", {
      p_session_id: sessionId,
      p_player_name: playerName,
      p_mobile_number: mobileNumber,
    });

    if (error) {
      console.error("register_for_session error:", error);
      return NextResponse.json(
        { error: "Unable to process registration." },
        { status: 500 }
      );
    }

    if (!data?.ok) {
      return NextResponse.json(
        { error: data?.message ?? "Registration failed.", code: data?.code },
        { status: 409 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/sessions/[id]/register error:", err);
    return NextResponse.json(
      { error: "Failed to register for session." },
      { status: 500 }
    );
  }
}
