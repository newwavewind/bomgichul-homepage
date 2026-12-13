"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMe } from "@/lib/client-session";
import {
  collectFavoriteSubjectIds,
  favoriteKey,
  favoritesToKeySet,
  type HubExamId,
} from "@/lib/hub-favorites";
import type { HubFavorite, HubFavoriteTargetType } from "@/types/database";

type AuthState = "pending" | "guest" | "user";

export function useHubFavorites(examId: HubExamId) {
  const me = useMe();
  const auth: AuthState = me.pending ? "pending" : me.user ? "user" : "guest";
  const requestKey = auth === "user" ? examId : "";
  const [activeKey, setActiveKey] = useState(requestKey);
  const [remoteFavorites, setRemoteFavorites] = useState<HubFavorite[] | null>(null);
  const [busyKeys, setBusyKeys] = useState<Set<string>>(() => new Set());

  if (activeKey !== requestKey) {
    setActiveKey(requestKey);
    setRemoteFavorites(null);
  }

  useEffect(() => {
    if (!requestKey) return;
    let alive = true;
    fetch(`/api/hub-favorites?examId=${encodeURIComponent(requestKey)}`, { cache: "no-store" })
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

  const keySet = useMemo(() => favoritesToKeySet(favorites), [favorites]);
  const subjectIdSet = useMemo(() => collectFavoriteSubjectIds(favorites), [favorites]);

  const isFavorite = useCallback(
    (type: HubFavoriteTargetType, id: string) => keySet.has(favoriteKey(type, id)),
    [keySet],
  );

  const isSubjectFavorite = useCallback(
    (subjectId: string) => subjectIdSet.has(subjectId),
    [subjectIdSet],
  );

  const toggle = useCallback(
    async (type: HubFavoriteTargetType, id: string) => {
      if (auth !== "user" || !me.user) return { ok: false as const, reason: "guest" as const };
      const key = favoriteKey(type, id);
      if (busyKeys.has(key)) return { ok: false as const, reason: "busy" as const };

      const wasOn = keySet.has(key);
      const userId = me.user.id;
      setBusyKeys((prev) => new Set(prev).add(key));
      setRemoteFavorites((prev) => {
        const base = prev ?? [];
        if (wasOn) return base.filter((fav) => !(fav.target_type === type && fav.target_id === id));
        return [
          {
            id: `optimistic:${key}`,
            user_id: userId,
            exam_id: examId,
            target_type: type,
            target_id: id,
            created_at: new Date().toISOString(),
          },
          ...base,
        ];
      });

      try {
        if (wasOn) {
          const res = await fetch(
            `/api/hub-favorites?examId=${encodeURIComponent(examId)}&targetType=${encodeURIComponent(type)}&targetId=${encodeURIComponent(id)}`,
            { method: "DELETE" },
          );
          if (!res.ok) throw new Error("delete_failed");
        } else {
          const res = await fetch("/api/hub-favorites", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ examId, targetType: type, targetId: id }),
          });
          if (!res.ok) throw new Error("insert_failed");
          const data = (await res.json()) as { favorite?: HubFavorite | null };
          if (data.favorite) {
            setRemoteFavorites((prev) => {
              const withoutOptimistic = (prev ?? []).filter(
                (fav) => !(fav.target_type === type && fav.target_id === id),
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
                target_type: type,
                target_id: id,
                created_at: new Date().toISOString(),
              },
              ...base.filter((fav) => !(fav.target_type === type && fav.target_id === id)),
            ];
          }
          return base.filter((fav) => !(fav.target_type === type && fav.target_id === id));
        });
        return { ok: false as const, reason: "error" as const };
      } finally {
        setBusyKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [auth, busyKeys, examId, keySet, me.user],
  );

  /** 그룹 헤더용 — 해당 과목들을 subject 즐겨찾기로 일괄 on/off */
  const toggleSubjectGroup = useCallback(
    async (subjectIds: string[]) => {
      if (auth !== "user" || subjectIds.length === 0) {
        return { ok: false as const, reason: auth === "guest" ? ("guest" as const) : ("busy" as const) };
      }
      const allOn = subjectIds.every((id) => subjectIdSet.has(id));
      const targets = subjectIds.filter((id) => isFavorite("subject", id) === allOn);
      const results = [];
      for (const id of targets) {
        results.push(await toggle("subject", id));
      }
      const failed = results.find((r) => !r.ok);
      return failed ?? { ok: true as const };
    },
    [auth, isFavorite, subjectIdSet, toggle],
  );

  const isSubjectGroupFavorite = useCallback(
    (subjectIds: string[]) =>
      subjectIds.length > 0 && subjectIds.every((id) => subjectIdSet.has(id)),
    [subjectIdSet],
  );

  return {
    auth,
    loaded,
    favorites,
    favoriteCount: favorites.length,
    isFavorite,
    isSubjectFavorite,
    isSubjectGroupFavorite,
    toggle,
    toggleSubjectGroup,
    subjectIdSet,
  };
}
