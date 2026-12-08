import { getSupabaseAdmin } from "@/lib/supabase/server";
import PlayerPortal from "@/components/player/PlayerPortal";
import type { VenueSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_VENUE: VenueSettings = {
  id: 1,
  name: "Mactan Pickleball Club",
  initials: "MPC",
  location: "Lapu-Lapu City, Cebu",
  contact_link: "m.me/mactanpickleballclub",
  booking_instructions: "Submit your request and the venue will confirm your schedule.",
  show_open_play: true,
  show_coaching: true,
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; lookup?: string }>;
}) {
  const params = await searchParams;
  let venue = FALLBACK_VENUE;
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("venue_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (data) venue = data;
  } catch {
    // Fallback
  }

  const rawTab = (params.tab ?? "").toUpperCase();
  const initialTab =
    rawTab === "OPEN_PLAY"
      ? "OPEN_PLAY"
      : rawTab === "COACHING"
      ? "COACHING"
      : "COURT";

  return (
    <PlayerPortal
      venue={venue}
      initialTab={initialTab}
      initialLookup={params.lookup === "1"}
    />
  );
}
