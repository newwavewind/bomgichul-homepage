"use client";

import type { PcStudyOffer } from "@/lib/pc-access/study-features";
import { useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { EnglishStudyLinks } from "@/components/english/EnglishStudyLinks";
import { HistoryLibraryLinks } from "@/components/history/library/HistoryLibraryLinks";
import { SubjectLearningCard } from "@/components/study/SubjectLearningCard";
import { HubFavoriteToggle } from "@/components/study/HubFavoriteToggle";
import { HubFavoritesEmpty, HubViewTabs } from "@/components/study/HubViewTabs";
import { useHubFavorites } from "@/lib/use-hub-favorites";
import { isHubExamId, type HubExamId } from "@/lib/hub-favorites";

import type { ExamTrackConfig, ExamTrackManifestItem } from "@/lib/exam-track/types";

type ViewMode = "all" | "mine";

function SubjectCard({
  track,
  subject,
  offers,
  favoriteSlot,
}: {
  track: ExamTrackConfig;
  subject: ExamTrackManifestItem;
  offers?: PcStudyOffer[];
  favoriteSlot?: ReactNode;
}) {
  const english = track.id === "english" && subject.id === "gong9";
  const history = track.id === "history" && subject.id === "simhwa";
  return (
    <SubjectLearningCard
      label={subject.label}
      badge={subject.track}
      examCount={subject.examCount}
      examHref={`${track.basePath}/exam/${subject.id}`}
      dailyHref={`${track.basePath}/daily?subject=${encodeURIComponent(subject.id)}`}
      cellOffers={offers}
      extraActions={english ? <EnglishStudyLinks /> : history ? <HistoryLibraryLinks /> : undefined}
      favoriteSlot={favoriteSlot}
    />
  );
}

export function ExamTrackSubjectBrowser({
  track,
  subjects,
  cellOffers,
}: {
  track: ExamTrackConfig;
  subjects: ExamTrackManifestItem[];
  cellOffers: Record<string, PcStudyOffer[]>;
}) {
  const pathname = usePathname() || track.basePath;
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const examId: HubExamId = isHubExamId(track.id) ? track.id : "police";
  const fav = useHubFavorites(examId);
  const [mode, setMode] = useState<ViewMode>("all");

  const tracks = useMemo(() => {
    const grouped = new Map<string, ExamTrackManifestItem[]>();
    for (const subject of subjects) {
      const key = subject.track || "과목";
      grouped.set(key, [...(grouped.get(key) ?? []), subject]);
    }
    return [...grouped.entries()].sort(([a], [b]) =>
      a.localeCompare(b, "ko", { numeric: true }),
    );
  }, [subjects]);

  const mineSubjects = useMemo(
    () => subjects.filter((subject) => fav.isSubjectFavorite(subject.id)),
    [fav, subjects],
  );

  const starForSubject = (subject: ExamTrackManifestItem) => (
    <HubFavoriteToggle
      favorited={fav.isFavorite("subject", subject.id)}
      pending={fav.auth === "pending" || !fav.loaded}
      loginHref={fav.auth === "guest" ? loginHref : null}
      label={subject.label}
      onToggle={() => void fav.toggle("subject", subject.id)}
    />
  );

  const starForGroup = (groupSubjects: ExamTrackManifestItem[]) => {
    const ids = groupSubjects.map((s) => s.id);
    return (
      <HubFavoriteToggle
        size="inline"
        favorited={fav.isSubjectGroupFavorite(ids)}
        pending={fav.auth === "pending" || !fav.loaded}
        loginHref={fav.auth === "guest" ? loginHref : null}
        label={`${groupSubjects[0]?.track ?? "과목"} 묶음`}
        onToggle={() => void fav.toggleSubjectGroup(ids)}
      />
    );
  };

  const renderGrid = (items: ExamTrackManifestItem[]) => {
    const cols =
      items.length <= 1
        ? "grid-cols-1"
        : items.length === 2
          ? "grid-cols-1 md:grid-cols-2"
          : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3";
    return (
      <div className={`grid gap-3 md:gap-4 ${cols}`}>
        {items.map((subject) => (
          <SubjectCard
            key={subject.id}
            track={track}
            subject={subject}
            offers={cellOffers[subject.id]}
            favoriteSlot={starForSubject(subject)}
          />
        ))}
      </div>
    );
  };

  const renderGrouped = (
    groups: readonly (readonly [string, ExamTrackManifestItem[]])[],
  ) => (
    <div className="space-y-10 md:space-y-12">
      {groups.map(([group, groupSubjects]) => (
        <section key={group}>
          <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-mist pb-3">
            <h3 className="font-display text-[22px] font-semibold text-ink md:text-[24px]">
              {group}
            </h3>
            {starForGroup(groupSubjects)}
          </div>
          {renderGrid(groupSubjects)}
        </section>
      ))}
    </div>
  );

  return (
    <section id={`${track.id}-subjects`}>
      <div className="mb-5">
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

      {mode === "mine" ? (
        mineSubjects.length === 0 ? (
          <HubFavoritesEmpty />
        ) : tracks.length <= 1 ? (
          renderGrid(mineSubjects)
        ) : (
          renderGrouped(
            tracks
              .map(
                ([group, groupSubjects]) =>
                  [
                    group,
                    groupSubjects.filter((subject) => fav.isSubjectFavorite(subject.id)),
                  ] as const,
              )
              .filter(([, groupSubjects]) => groupSubjects.length > 0),
          )
        )
      ) : tracks.length <= 1 ? (
        renderGrid(tracks[0]?.[1] ?? subjects)
      ) : (
        renderGrouped(tracks)
      )}
    </section>
  );
}
