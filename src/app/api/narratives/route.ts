import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";


/** Narrative Leaderboard: all narratives + their latest score + divergence flag. */
export async function GET() {
  const supabase = supabaseServer();

  const { data: narratives, error } = await supabase.from("narratives").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const leaderboard = await Promise.all(
    (narratives ?? []).map(async (n) => {
      const { data: latestScore } = await supabase
        .from("scores")
        .select("*")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: latestFlag } = await supabase
        .from("divergence_flags")
        .select("*")
        .eq("narrative_id", n.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      return { ...n, latestScore, latestFlag };
    })
  );

  leaderboard.sort((a, b) => (b.latestScore?.score ?? 0) - (a.latestScore?.score ?? 0));

  return NextResponse.json({ leaderboard });
}
