import subjects from "@/data/nomusa/manifest.json";
import { ExamTrackHub } from "@/components/exam-track/ExamTrackHub";
import { NOMUSA_TRACK } from "@/lib/exam-track/config";
import { buildPageMetadata, buildPublicServiceLearningResourceJsonLd } from "@/lib/seo";
import type { Metadata } from "next";
import { manifestExamTotalText } from "@/lib/exam-track/hub-counts";

/* 문항 수를 글에 박지 않고 manifest 에서 센다 — 기출을 더하면 이 글도 따라온다. */
const examTotalText = manifestExamTotalText(subjects);
const DESCRIPTION =
  `공인노무사 1차 노동법(1)·노동법(2)·민법·사회보험법·경영학개론·경제학원론 기출 ${examTotalText}문항을 선지마다 해설과 함께 봅니다.`;

export const metadata: Metadata = buildPageMetadata({
  title: "공인노무사 1차 기출문제·해설",
  description: DESCRIPTION,
  path: "/nomusa",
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
              name: "공인노무사 1차 기출 학습",
              description,
              path: "/nomusa",
              learningResourceType: "Course",
              educationalLevel: NOMUSA_TRACK.educationalLevel,
              aboutName: NOMUSA_TRACK.aboutName,
            }),
          ),
        }}
      />
      <ExamTrackHub track={NOMUSA_TRACK} subjects={subjects} />
    </>
  );
}
