import type { Metadata } from "next";
import { historyLibraryAccess } from "@/lib/history-library-access";
import { historyMapPayload } from "@/lib/history-map/payload";
import { HistoryMapApp } from "@/components/history/map/HistoryMapApp";
import { buildPageMetadata } from "@/lib/seo";
import "@/components/history/map/history-map.css";
import "@/components/history/map/history-map-pc.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildPageMetadata({
  title: "한국사 역사 지도 — 기출로 묶은 지도·장소 사전·인물 발자취",
  description: "한국사능력검정 기출 850문항을 지도로 묶었어요. 영토 변화와 사건의 자리, 장소 사전, 인물 발자취, 지도 문제를 PC에서도 앱과 같은 화면으로 공부하세요.",
  path: "/history/map",
});

export default async function HistoryMapPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [access, params] = await Promise.all([historyLibraryAccess(), searchParams]);
  const search = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString();
  return <HistoryMapApp key={access} payload={historyMapPayload(access)} search={search} />;
}
