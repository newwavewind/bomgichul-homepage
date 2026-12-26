import { historyPreviewIds, isHistoryPreviewRecord } from "@/lib/history-library-access";
import type { Metadata } from "next";
import { getHistoryCatalogue, findHistoryRecord } from "@/lib/history-library";
import { HistoryLibrary } from "@/components/history/library/HistoryLibrary";
import "@/components/history/library/history-library.css";

export const revalidate = 86400;
export const metadata: Metadata = { title: "한국사 사료 모음집·인물 사전", robots: { index: false, follow: true } };

export default async function HistoryLibraryPage() {
  const full = await getHistoryCatalogue();
  const catalogue = {
    ...full,
    sources: full.sources.map((item) =>
      isHistoryPreviewRecord("sources", item.id) ? item : { ...item, clues: [] },
    ),
    dynasties: full.dynasties.map(({ id, name, era, kind, span, aliases, supplementary }) => ({
      id,
      name,
      era,
      kind,
      span,
      aliases,
      supplementary,
      rulers: [],
      related: [],
      sources: [],
    })),
  };
  const selected = catalogue.sources[0];
  const initialRecord =
    selected && isHistoryPreviewRecord("sources", selected.id)
      ? await findHistoryRecord("sources", selected.id)
      : null;
  return (
    <HistoryLibrary
      catalogue={catalogue}
      access="login"
      previewIds={historyPreviewIds}
      initialView="sources"
      initialRecord={initialRecord}
      initialId={selected?.id}
    />
  );
}
