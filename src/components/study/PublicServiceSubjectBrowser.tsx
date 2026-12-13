"use client";

import type { PcStudyOffer } from "@/lib/pc-access/study-features";
import { useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SubjectLearningCard } from "@/components/study/SubjectLearningCard";
import { HubFavoriteToggle } from "@/components/study/HubFavoriteToggle";
import { HubFavoritesEmpty, HubViewTabs } from "@/components/study/HubViewTabs";
import { useHubFavorites } from "@/lib/use-hub-favorites";

import {
  PUBLIC_SERVICE_SERIES,
  type PublicServiceSeries,
} from "@/data/public-service/series";

interface PublicServiceSubject {
  id: string;
  label: string;
  track: string;
  conceptCount: number;
  examCount: number;
}

type ViewMode = "track" | "subject" | "mine";

function SubjectCard({
  subject,
  badge,
  offers,
  favoriteSlot,
}: {
  subject: PublicServiceSubject;
  badge?: string;
  offers?: PcStudyOffer[];
  favoriteSlot?: ReactNode;
}) {
  return (
    <SubjectLearningCard
      label={subject.label}
      badge={badge ?? subject.track}
      examCount={subject.examCount}
      examHref={`/public-service/exam/${subject.id}`}
      cellOffers={offers}
      dailyHref={`/public-service/daily?subject=${encodeURIComponent(subject.id)}`}
      favoriteSlot={favoriteSlot}
    />
  );
}

export function PublicServiceSubjectBrowser({
  subjects,
  cellOffers,
}: {
  subjects: PublicServiceSubject[];
  cellOffers: Record<string, PcStudyOffer[]>;
}) {
  const pathname = usePathname() || "/public-service";
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const fav = useHubFavorites("public-service");
  const [mode, setMode] = useState<ViewMode>("track");

  const subjectsById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );
  const seriesGroups = useMemo(() => {
    const grouped = new Map<string, PublicServiceSeries[]>();
    for (const series of PUBLIC_SERVICE_SERIES) {
      const current = grouped.get(series.group) ?? [];
      grouped.set(series.group, [...current, series]);
    }
    return [...grouped.entries()];
  }, []);
  const sortedSubjects = useMemo(
    () => [...subjects].sort((a, b) => b.label.localeCompare(a.label, "ko")),
    [subjects],
  );

  const mineSubjects = useMemo(() => {
    return sortedSubjects.filter((subject) => fav.isSubjectFavorite(subject.id));
  }, [fav, sortedSubjects]);

  const mineSeriesGroups = useMemo(() => {
    return seriesGroups
      .map(([group, seriesList]) => {
        const kept = seriesList.filter((series) => {
          if (fav.isFavorite("series", series.id)) return true;
          return series.subjectIds.some((id) => fav.isSubjectFavorite(id));
        });
        return [group, kept] as const;
      })
      .filter(([, seriesList]) => seriesList.length > 0);
  }, [fav, seriesGroups]);

  const starForSubject = (subject: PublicServiceSubject) => (
    <HubFavoriteToggle
      favorited={fav.isFavorite("subject", subject.id)}
      pending={fav.auth === "pending" || !fav.loaded}
      loginHref={fav.auth === "guest" ? loginHref : null}
      label={subject.label}
      onToggle={() => void fav.toggle("subject", subject.id)}
    />
  );

  const starForSeries = (series: PublicServiceSeries) => (
    <HubFavoriteToggle
      size="inline"
      favorited={fav.isFavorite("series", series.id)}
      pending={fav.auth === "pending" || !fav.loaded}
      loginHref={fav.auth === "guest" ? loginHref : null}
      label={series.label}
      onToggle={() => void fav.toggle("series", series.id)}
    />
  );

  const renderSeriesList = (
    groups: readonly (readonly [string, PublicServiceSeries[]])[],
  ) => (
    <div className="space-y-10 md:space-y-12">
      {groups.map(([group, seriesList]) => (
        <section key={group} aria-labelledby={`series-group-${group}`}>
          <h3
            id={`series-group-${group}`}
            className="mb-5 border-b border-mist pb-3 font-display text-[22px] font-semibold text-ink md:text-[24px]"
          >
            {group}
          </h3>
          <div className="space-y-8">
            {seriesList.map((series) => {
              const seriesSubjects = series.subjectIds
                .map((subjectId) => subjectsById.get(subjectId))
                .filter((subject): subject is PublicServiceSubject => Boolean(subject));
              const visibleSubjects =
                mode === "mine"
                  ? seriesSubjects.filter(
                      (subject) =>
                        fav.isFavorite("series", series.id) ||
                        fav.isSubjectFavorite(subject.id),
                    )
                  : seriesSubjects;
              if (visibleSubjects.length === 0) return null;
              return (
                <section key={series.id} aria-labelledby={`series-${series.id}`}>
                  <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h4
                      id={`series-${series.id}`}
                      className="font-display text-[20px] font-semibold text-ink"
                    >
                      {series.label}
                    </h4>
                    {starForSeries(series)}
                    <span className="rounded-full bg-ice px-3 py-1 font-display text-[12px] font-semibold text-electric-blue">
                      전문과목 {visibleSubjects.length}개
                    </span>
                    {series.blurb && (
                      <span className="font-display text-[12px] text-fog">{series.blurb}</span>
                    )}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:max-w-[66.666%]">
                    {visibleSubjects.map((subject) => (
                      <SubjectCard
                        key={`${series.id}-${subject.id}`}
                        subject={subject}
                        offers={cellOffers[subject.id]}
                        badge={series.label}
                        favoriteSlot={starForSubject(subject)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  return (
    <section id="public-service-subjects">
      <div className="mb-5">
        <HubViewTabs
          ariaLabel="과목 보기 방식"
          value={mode}
          onChange={setMode}
          options={
            [
              { value: "track", label: "직렬별" },
              { value: "subject", label: "과목별" },
              { value: "mine", label: "내 과목" },
            ] as const
          }
        />
      </div>

      {mode === "subject" ? (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {sortedSubjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              offers={cellOffers[subject.id]}
              favoriteSlot={starForSubject(subject)}
            />
          ))}
        </div>
      ) : mode === "mine" ? (
        fav.favoriteCount === 0 || (mineSubjects.length === 0 && mineSeriesGroups.length === 0) ? (
          <HubFavoritesEmpty />
        ) : mineSeriesGroups.length > 0 ? (
          renderSeriesList(mineSeriesGroups)
        ) : (
          <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            {mineSubjects.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                offers={cellOffers[subject.id]}
                favoriteSlot={starForSubject(subject)}
              />
            ))}
          </div>
        )
      ) : (
        renderSeriesList(seriesGroups)
      )}
    </section>
  );
}
