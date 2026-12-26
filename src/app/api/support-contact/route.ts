import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const PUBLIC_CACHE = {
  "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
};

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ profile: null }, { headers: PUBLIC_CACHE });
  }
  try {
    const db = createAdminClient();
    const { data: admin } = await db
      .from("admin_users")
      .select("user_id")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (!admin) {
      return NextResponse.json({ profile: null }, { headers: PUBLIC_CACHE });
    }
    const { data } = await db
      .from("profiles")
      .select("id,nickname,avatar_url")
      .eq("id", admin.user_id)
      .maybeSingle();
    return NextResponse.json({ profile: data ?? null }, { headers: PUBLIC_CACHE });
  } catch {
    return NextResponse.json(
      { profile: null },
      { headers: { "cache-control": "private, no-store" } },
    );
  }
}
