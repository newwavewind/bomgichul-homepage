import type { Metadata } from "next";
import { StudyHub } from "@/components/study/StudyHub";
import { buildPageMetadata } from "@/lib/seo";
import { EXAM_SUBJECTS } from "@/lib/constants";
import { getExamYears } from "@/lib/exam-questions";

/*
 * 과목 수·연도 범위를 글에 박지 않고 기출 데이터에서 센다(「2016~2025년」인데 2026년이 이미 실려 있었다).
 * 모듈을 불러오는 순간에 세면 Cloudflare 에서 데이터 묶음을 아직 안 읽은 채라 깨진다. 그래서 generateMetadata 안에서 센다.
 */
export async function generateMetadata(): Promise<Metadata> {
  const years = EXAM_SUBJECTS.flatMap((subject) => getExamYears(subject.value));
  const range = years.length ? `${Math.min(...years)}~${Math.max(...years)}년 ` : "";
  return buildPageMetadata({
    title: "공인중개사 기출문제·해설",
    description: `공인중개사 1·2차 ${EXAM_SUBJECTS.length}개 과목의 ${range}기출문제 및 해설을 무료로 학습하세요.`,
    path: "/real-estate",
  });
}

export default function RealEstatePage() {
  return <StudyHub />;
}
