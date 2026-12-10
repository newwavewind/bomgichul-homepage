import type { Metadata } from "next";
import subjects from "@/data/public-service/manifest.json";
import { PublicServiceHub } from "@/components/study/PublicServiceHub";
import { buildPageMetadata, buildPublicServiceLearningResourceJsonLd } from "@/lib/seo";

/* 과목 수를 글에 박지 않고 허브 카드와 같은 manifest 에서 센다(「16개 과목」인데 카드는 14개였다). */
const subjectCount = subjects.length;

export const metadata: Metadata = buildPageMetadata({
  title: "9급 공무원 기출문제·해설",
  description: `9급 공무원 국가직·지방직 ${subjectCount}개 과목의 연도별 기출문제와 해설을 무료로 학습하세요.`,
  path: "/public-service",
});

export default function PublicServicePage() {
  const description = `9급 공무원 국가직·지방직 ${subjectCount}개 과목의 연도별 기출문제와 해설 학습`;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildPublicServiceLearningResourceJsonLd({
            name: "9급 공무원 국가직·지방직 기출 학습",
            description,
            path: "/public-service",
            learningResourceType: "Course",
          })),
        }}
      />
      <PublicServiceHub />
    </>
  );
}
