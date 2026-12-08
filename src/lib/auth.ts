import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "./supabase/server";

export async function requireStaffUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      user: null,
      unauthorizedResponse: NextResponse.json(
        { error: "Unauthorized. Staff sign-in required." },
        { status: 401 }
      ),
    };
  }

  return { user, unauthorizedResponse: null };
}
