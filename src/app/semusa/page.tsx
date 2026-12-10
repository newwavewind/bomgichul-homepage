import subjects from "@/data/semusa/manifest.json";
import { ExamTrackHub } from "@/components/exam-track/ExamTrackHub";
import { SEMUSA_TRACK } from "@/lib/exam-track/config";
import { buildPageMetadata, buildPublicServiceLearningResourceJsonLd } from "@/lib/seo";
import type { Metadata } from "next";
import { manifestExamTotalText } from "@/lib/exam-track/hub-counts";

/* 문항 수를 글에 박지 않고 manifest 에서 센다 — 기출을 더하면 이 글도 따라온다. */
const examTotalText = manifestExamTotalText(subjects);
const DESCRIPTION =
  `세무사 1차 재정학·세법학개론·회계학개론·상법·민법·행정소송법 기출 ${examTotalText}문항을 선지마다 해설과 함께 봅니다.`;

export const metadata: Metadata = buildPageMetadata({
  title: "세무사 1차 기출문제·해설",
  description: DESCRIPTION,
  path: "/semusa",
});

export default function Page() {
  const description = DESCRIPTION;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            buildPublicServiceLearningResourceJsonLd({
              name: "세무사 1차 기출 학습",
              description,
              path: "/semusa",
              learningResourceType: "Course",
              educationalLevel: SEMUSA_TRACK.educationalLevel,
              aboutName: SEMUSA_TRACK.aboutName,
            }),
          ),
        }}
      />
      <ExamTrackHub track={SEMUSA_TRACK} subjects={subjects} />
    </>
  );
}
