import type { HubFavorite, HubFavoriteTargetType } from "@/types/database";
import { PUBLIC_SERVICE_SERIES } from "@/data/public-service/series";

export const HUB_EXAM_IDS = [
  "real-estate",
  "public-service",
  "police",
  "firefighter",
  "housing",
  "social-worker",
  "history",
  "english",
  "japanese",
  "bible-english",
  "gugeo",
  "haengjeongsa",
  "semusa",
  "sanan",
  "sonhae",
  "nomusa",
  "gyeongbi",
  "gamjeong",
  "mullyu",
  "youth",
] as const;

export type HubExamId = (typeof HUB_EXAM_IDS)[number];

export function isHubExamId(value: string): value is HubExamId {
  return (HUB_EXAM_IDS as readonly string[]).includes(value);
}

export function isHubFavoriteTargetType(value: string): value is HubFavoriteTargetType {
  return value === "subject" || value === "series" || value === "exam";
}

/** 홈 시험 카드 즐겨찾기 — target_id 는 exam_id 와 같게 둔다. */
export function isExamFavoriteTarget(examId: string, targetId: string): boolean {
  return isHubExamId(examId) && targetId === examId;
}

export function favoriteKey(type: HubFavoriteTargetType, id: string): string {
  return `${type}:${id}`;
}

export function parseFavoriteKey(key: string): { type: HubFavoriteTargetType; id: string } | null {
  const idx = key.indexOf(":");
  if (idx <= 0) return null;
  const type = key.slice(0, idx);
  const id = key.slice(idx + 1);
  if (!isHubFavoriteTargetType(type) || !id) return null;
  return { type, id };
}

/** 직렬 즐겨찾기를 과목 id 집합으로 펼친다 (공무원). */
export function expandSeriesSubjectIds(seriesIds: Iterable<string>): Set<string> {
  const wanted = new Set(seriesIds);
  const out = new Set<string>();
  for (const series of PUBLIC_SERVICE_SERIES) {
    if (!wanted.has(series.id)) continue;
    for (const subjectId of series.subjectIds) out.add(subjectId);
  }
  return out;
}

export function collectFavoriteSubjectIds(
  favorites: Pick<HubFavorite, "target_type" | "target_id">[],
): Set<string> {
  const subjects = new Set<string>();
  const series: string[] = [];
  for (const fav of favorites) {
    if (fav.target_type === "subject") subjects.add(fav.target_id);
    else if (fav.target_type === "series") series.push(fav.target_id);
  }
  for (const id of expandSeriesSubjectIds(series)) subjects.add(id);
  return subjects;
}

export function favoritesToKeySet(
  favorites: Pick<HubFavorite, "target_type" | "target_id">[],
): Set<string> {
  return new Set(favorites.map((fav) => favoriteKey(fav.target_type, fav.target_id)));
}
