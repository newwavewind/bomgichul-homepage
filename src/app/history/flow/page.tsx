import type { Metadata } from "next";
import { historyLibraryAccess } from "@/lib/history-library-access";
import { historyFlowPayload } from "@/lib/history-flow/payload";
import { FlowCompareApp } from "@/components/history/flow/FlowCompareApp";
import { buildPageMetadata } from "@/lib/seo";
import "@/components/history/map/history-map.css";
import "@/components/history/map/history-map-pc.css";
import "@/components/history/flow/flow-compare.css";
import "@/components/history/flow/flow-compare-pc.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = buildPageMetadata({
  title: "한국사 흐름·비교 노트 — 비교표와 사건 흐름으로 다시 묶은 기출",
  description: "한국사능력검정 기출을 비교표와 사건 흐름 노트로 다시 묶었어요. 왕별 업적, 제도 비교, 사건의 앞뒤를 한 장에 보고 칸 맞히기·순서 문제로 확인하세요.",
  path: "/history/flow",
});

export default async function HistoryFlowPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [access, params] = await Promise.all([historyLibraryAccess(), searchParams]);
  const search = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString();
  return <FlowCompareApp key={access} payload={historyFlowPayload(access)} search={search} />;
}
