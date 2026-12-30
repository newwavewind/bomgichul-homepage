import "server-only";
// 홈페이지 역사 지도 — 무료 범위와 PC Pro 범위를 서버에서 갈라, 화면에는 열린 지도·인물만 내려보낸다.
// 모든 지도·인물·장소를 목록에 싣고, 무료가 아닌 것은 이름·숫자만 보내 누르면 PRO(앱 다운로드) 안내로 간다.
// 무료: 시대마다 기출이 가장 많이 걸린 지도 한 장, 시대마다 인물 발자취 두 명. 지도 문제는 열린 지도 안에서 만든다.
import { MAP_CATALOG } from "./data/catalog";
import { ALL_TRAILS, TRAIL_ERAS } from "./data/trailsAll";
import { buildPlaceIndex } from "./data/places";
import { getHistorySubject } from "@/lib/history-content";
import type { HistoryLibraryAccess } from "@/lib/history-library-access";

type CatalogItem = { id: string; era: string; examCount: number; ready: boolean; spec: unknown; [k: string]: unknown };
type Trail = { id: string; era: string; [k: string]: unknown };

const catalog = MAP_CATALOG as CatalogItem[];
const trails = ALL_TRAILS as Trail[];

export const FREE_MAP_IDS = new Set(
  Object.values(
    catalog.filter(item => item.ready).reduce<Record<string, CatalogItem>>((best, item) => {
      if (!best[item.era] || item.examCount > best[item.era].examCount) best[item.era] = item;
      return best;
    }, {}),
  ).map(item => item.id),
);
export const FREE_TRAIL_IDS = new Set((TRAIL_ERAS as string[]).flatMap(era => trails.filter(t => t.era === era).slice(0, 2).map(t => t.id)));

// 기출 id(한국사심화-72-Q47) → 홈페이지 문항 주소
function examLinks() {
  const out: Record<string, string> = {};
  const subject = getHistorySubject("simhwa");
  for (const exam of subject?.exams ?? []) {
    if (!exam.round) continue;
    out[`한국사심화-${exam.round}-Q${exam.questionNo}`] = `/history/exam/simhwa/${exam.year}/${encodeURIComponent(exam.sourceCode)}/${exam.questionNo}`;
  }
  return out;
}

export function historyMapPayload(access: HistoryLibraryAccess) {
  const granted = access === "granted";
  const ready = catalog.filter(item => item.ready);
  const shownCatalog = catalog.map(item => (granted || !item.ready || FREE_MAP_IDS.has(item.id) ? item : { ...item, spec: null, locked: true }));
  // PC Pro 인물은 목록에 다 보이게 — 이름·한 줄 소개·곳 수·문항 수만 보낸다
  const shownTrails = granted ? trails : trails.map(t => {
    if (FREE_TRAIL_IDS.has(t.id)) return t;
    const stops = (t.stops ?? []) as { exams?: string[] }[];
    return {
      id: t.id, name: t.name, hanja: t.hanja, life: t.life, summary: t.summary, era: t.era, locked: true, stops: [],
      stopCount: stops.length, examCount: new Set(stops.flatMap(s => s.exams ?? [])).size,
    };
  });
  // PC Pro 지도에만 있는 장소 — 이름·다른 이름·문항 수·시대만
  type Place = { id: string; name: string; others: string[]; examCount: number; events: { era: string }[] };
  const freeNames = new Set((buildPlaceIndex(shownCatalog) as Place[]).map(p => p.name));
  const lockedPlaces = granted ? [] : (buildPlaceIndex(catalog) as Place[]).filter(p => !freeNames.has(p.name)).map(p => ({
    id: `pro:${p.id}`, name: p.name, others: p.others, examCount: p.examCount, locked: true,
    events: [...new Set(p.events.map(e => e.era))].map(era => ({ era, key: era })),
  }));
  const links = examLinks();
  const used = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") { if (v.startsWith("한국사심화-")) used.add(v); return; }
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(shownCatalog); walk(shownTrails.filter(t => !("locked" in t)));
  return {
    catalog: shownCatalog,
    trails: shownTrails,
    lockedPlaces,
    examLinks: Object.fromEntries([...used].filter(id => links[id]).map(id => [id, links[id]])),
    access: {
      granted,
      state: access,
      mapTotal: ready.length,
      mapOpen: granted ? ready.length : ready.filter(item => FREE_MAP_IDS.has(item.id)).length,
      trailTotal: trails.length,
      trailOpen: granted ? trails.length : trails.filter(t => FREE_TRAIL_IDS.has(t.id)).length,
    },
  };
}
export type HistoryMapPayload = ReturnType<typeof historyMapPayload>;
