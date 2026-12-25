import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "카드 전시관",
  description: "봄기출 앱에서 모은 소장 카드를 전시하고 서로의 수집을 응원하는 공간입니다.",
  path: "/cards",
  noIndex: true,
});

export default function CardsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
