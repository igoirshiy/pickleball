import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import StaffDashboard from "@/components/staff/StaffDashboard";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/staff/login");
  }

  return <StaffDashboard userEmail={user.email ?? "Staff"} />;
}
