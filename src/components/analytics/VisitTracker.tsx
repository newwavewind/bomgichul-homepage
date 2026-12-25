"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { shouldTrackVisitPath } from "@/lib/site-visits";
import { visitSessionId } from "@/lib/visit-session";

export function VisitTracker() {
  const pathname = usePathname();
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || !shouldTrackVisitPath(pathname)) return;
    if (lastTracked.current === pathname) return;
    const isFirstTrackedPage = lastTracked.current === null;
    lastTracked.current = pathname;

    const startedAt = performance.now();
    const sessionId = visitSessionId();
    if (!sessionId) return;
    const referrer = isFirstTrackedPage ? document.referrer || null : null;
    let interactionCount = 0;
    let sent = false;

    // 기존 POST + PATCH 2회 DB 쓰기를 단일 POST(체류·상호작용 포함) 1회로 통합해 Disk IO를 절반으로 줄인다.
    const flushVisit = () => {
      if (sent) return;
      sent = true;
      const engagementMs = Math.max(0, Math.round(performance.now() - startedAt));
      const payload = JSON.stringify({
        path: pathname,
        referrer,
        sessionId,
        engagementMs,
        interactionCount,
      });
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const queued = navigator.sendBeacon(
          "/api/analytics/visit",
          new Blob([payload], { type: "application/json" }),
        );
        if (queued) return;
      }
      void fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    };

    const markInteraction = () => {
      interactionCount += 1;
    };

    window.addEventListener("pointerdown", markInteraction, { passive: true });
    window.addEventListener("keydown", markInteraction, { passive: true });
    window.addEventListener("scroll", markInteraction, { passive: true, once: true });

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushVisit();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flushVisit);

    // 페이지에 12초 이상 머무르면 참여 확인 상태로 1회 기록(이후 이탈 시 중복 전송 안 함).
    const timer = window.setTimeout(flushVisit, 12_000);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flushVisit);
      flushVisit();
      window.removeEventListener("pointerdown", markInteraction);
      window.removeEventListener("keydown", markInteraction);
      window.removeEventListener("scroll", markInteraction);
    };
  }, [pathname]);

  return null;
}
