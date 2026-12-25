import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getUnreadNotificationCount } from "@/lib/notifications";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ unreadCount: 0 });
  }
  const supabase = await createClient();
  let userId: string | null = null;
  const { data: claimsData } = await supabase.auth.getClaims();
  if (typeof claimsData?.claims?.sub === "string") {
    userId = claimsData.claims.sub;
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  }
  if (!userId) {
    return NextResponse.json({ unreadCount: 0 });
  }

  const unreadCount = await getUnreadNotificationCount(userId);
  return NextResponse.json(
    { unreadCount },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
