import type { Metadata } from "next";
import { buildDiaryMetadata, DiaryBoard } from "@/app/diary/diary-board";

type SearchParams = Promise<{ d?: string }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  return buildDiaryMetadata({ searchParams, scope: "public_service" });
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  return <DiaryBoard searchParams={searchParams} scope="public_service" />;
}
