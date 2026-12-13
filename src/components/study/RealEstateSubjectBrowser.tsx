"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { SubjectLearningCard } from "@/components/study/SubjectLearningCard";
import { HubFavoriteToggle } from "@/components/study/HubFavoriteToggle";
import { HubFavoritesEmpty, HubViewTabs } from "@/components/study/HubViewTabs";
import { useHubFavorites } from "@/lib/use-hub-favorites";
import type { PcStudyOffer } from "@/lib/pc-access/study-features";

type ViewMode = "all" | "mine";

export type RealEstateSubjectItem = {
  id: string;
  label: string;
  badge: string;
  examCount: number;
  examHref: string;
  dailyHref: string;
  lectureHref: string;
  cellOffers: PcStudyOffer[];
};

export function RealEstateSubjectBrowser({ subjects }: { subjects: RealEstateSubjectItem[] }) {
  const pathname = usePathname() || "/real-estate";
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const fav = useHubFavorites("real-estate");
  const [mode, setMode] = useState<ViewMode>("all");

  const visible = useMemo(
    () => (mode === "mine" ? subjects.filter((item) => fav.isSubjectFavorite(item.id)) : subjects),
    [fav, mode, subjects],
  );

  return (
    <section id="exam">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[22px] font-semibold md:text-2xl">과목별 기출문제</h2>
        <HubViewTabs
          ariaLabel="과목 보기 방식"
          value={mode}
          onChange={setMode}
          options={
            [
              { value: "all", label: "전체" },
              { value: "mine", label: "내 과목" },
            ] as const
          }
        />
      </div>
      {mode === "mine" && visible.length === 0 ? (
        <HubFavoritesEmpty />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {visible.map((item) => (
            <SubjectLearningCard
              key={item.id}
              label={item.label}
              badge={item.badge}
              examCount={item.examCount}
              examHref={item.examHref}
              dailyHref={item.dailyHref}
              lectureHref={item.lectureHref}
              cellOffers={item.cellOffers}
              favoriteSlot={
                <HubFavoriteToggle
                  favorited={fav.isFavorite("subject", item.id)}
                  pending={fav.auth === "pending" || !fav.loaded}
                  loginHref={fav.auth === "guest" ? loginHref : null}
                  label={item.label}
                  onToggle={() => void fav.toggle("subject", item.id)}
                />
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
