"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMe } from "@/lib/client-session";
import { favoriteKey, isHubExamId, type HubExamId } from "@/lib/hub-favorites";
import type { HubFavorite } from "@/types/database";

type AuthState = "pending" | "guest" | "user";

export function useHomeExamFavorites() {
  const me = useMe();
  const auth: AuthState = me.pending ? "pending" : me.user ? "user" : "guest";
  const requestKey = auth === "user" ? "exams" : "";
  const [activeKey, setActiveKey] = useState(requestKey);
  const [remoteFavorites, setRemoteFavorites] = useState<HubFavorite[] | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());

  if (activeKey !== requestKey) {
    setActiveKey(requestKey);
    setRemoteFavorites(null);
  }

  useEffect(() => {
    if (!requestKey) return;
    let alive = true;
    fetch("/api/hub-favorites?scope=exams", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { favorites: [] }))
      .then((data: { favorites?: HubFavorite[] }) => {
        if (!alive) return;
        setRemoteFavorites(Array.isArray(data.favorites) ? data.favorites : []);
      })
      .catch(() => {
        if (!alive) return;
        setRemoteFavorites([]);
      });
    return () => {
      alive = false;
    };
  }, [requestKey]);

  const favorites = useMemo(
    () => (auth === "user" ? remoteFavorites ?? [] : []),
    [auth, remoteFavorites],
  );
  const loaded = auth === "pending" ? false : auth === "guest" ? true : remoteFavorites !== null;

  const examIdSet = useMemo(() => {
    const ids = new Set<string>();
    for (const fav of favorites) {
      if (fav.target_type === "exam" && isHubExamId(fav.exam_id)) ids.add(fav.exam_id);
    }
    return ids;
  }, [favorites]);

  const isFavorite = useCallback(
    (examId: string) => examIdSet.has(examId),
    [examIdSet],
  );

  const toggle = useCallback(
    async (examId: HubExamId) => {
      if (auth !== "user" || !me.user) return { ok: false as const, reason: "guest" as const };
      if (busyIds.has(examId)) return { ok: false as const, reason: "busy" as const };

      const wasOn = examIdSet.has(examId);
      const userId = me.user.id;
      const key = favoriteKey("exam", examId);
      setBusyIds((prev) => new Set(prev).add(examId));
      setRemoteFavorites((prev) => {
        const base = prev ?? [];
        if (wasOn) {
          return base.filter(
            (fav) => !(fav.target_type === "exam" && fav.exam_id === examId),
          );
        }
        return [
          {
            id: `optimistic:${key}`,
            user_id: userId,
            exam_id: examId,
            target_type: "exam",
            target_id: examId,
            created_at: new Date().toISOString(),
          },
          ...base,
        ];
      });

      try {
        if (wasOn) {
          const res = await fetch(
            `/api/hub-favorites?examId=${encodeURIComponent(examId)}&targetType=exam&targetId=${encodeURIComponent(examId)}`,
            { method: "DELETE" },
          );
          if (!res.ok) throw new Error("delete_failed");
        } else {
          const res = await fetch("/api/hub-favorites", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              examId,
              targetType: "exam",
              targetId: examId,
            }),
          });
          if (!res.ok) throw new Error("insert_failed");
          const data = (await res.json()) as { favorite?: HubFavorite | null };
          if (data.favorite) {
            setRemoteFavorites((prev) => {
              const withoutOptimistic = (prev ?? []).filter(
                (fav) => !(fav.target_type === "exam" && fav.exam_id === examId),
              );
              return [data.favorite!, ...withoutOptimistic];
            });
          }
        }
        return { ok: true as const };
      } catch {
        setRemoteFavorites((prev) => {
          const base = prev ?? [];
          if (wasOn) {
            return [
              {
                id: `restore:${key}`,
                user_id: userId,
                exam_id: examId,
                target_type: "exam",
                target_id: examId,
                created_at: new Date().toISOString(),
              },
              ...base.filter(
                (fav) => !(fav.target_type === "exam" && fav.exam_id === examId),
              ),
            ];
          }
          return base.filter(
            (fav) => !(fav.target_type === "exam" && fav.exam_id === examId),
          );
        });
        return { ok: false as const, reason: "error" as const };
      } finally {
        setBusyIds((prev) => {
          const next = new Set(prev);
          next.delete(examId);
          return next;
        });
      }
    },
    [auth, busyIds, examIdSet, me.user],
  );

  return {
    auth,
    loaded,
    favoriteCount: examIdSet.size,
    isFavorite,
    toggle,
  };
}
