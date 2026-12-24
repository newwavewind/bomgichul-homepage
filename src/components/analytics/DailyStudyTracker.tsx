"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function DailyStudyTracker({ userId }: { userId: string }) {
  useEffect(() => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
    const key = `bomgichul:study-day:${userId}:${date}`;
    async function record() {
      try {
        if (window.localStorage.getItem(key)) return;
      } catch {
        // The server can still record attendance without the local cache.
      }
      const { error } = await createClient().rpc("record_daily_login");
      if (!error) window.localStorage.setItem(key, "1");
    }
    // A failed request or a full local cache must not interrupt studying.
    void record().catch(() => undefined);
  }, [userId]);
  return null;
}
