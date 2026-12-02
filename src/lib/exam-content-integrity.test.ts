import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getExamQuestionsForSubject, type ExamSubject } from "@/lib/exam-questions";
import { HOUSING_SUBJECT_IDS, getHousingSubject } from "@/lib/housing-content";
import { SOCIAL_WORKER_SUBJECT_IDS, getSocialWorkerSubject } from "@/lib/social-worker-content";
import { ENGLISH_SUBJECT_IDS, getEnglishSubject } from "@/lib/english-content";
import { HISTORY_SUBJECT_IDS, getHistorySubject } from "@/lib/history-content";
import { YOUTH_SUBJECT_IDS, getYouthSubject } from "@/lib/youth-content";
import type { ExamTrackExam, ExamTrackSubjectContent } from "@/lib/exam-track/types";

function allTrackExams(ids: string[], getter: (id: string) => ExamTrackSubjectContent | null) {
  return ids.flatMap((id) => getter(id)?.exams ?? []);
}

function expectCompleteObjectiveQuestions(exams: ExamTrackExam[]) {
  const objective = exams.filter((exam) => exam.kind !== "subjective");
  expect(objective.filter((exam) => !exam.stem?.trim()).map((exam) => exam.id)).toEqual([]);
  expect(objective.filter((exam) => !exam.items.length).map((exam) => exam.id)).toEqual([]);
  // 선택지 자체가 한 장의 시험지 그림에 포함된 문항은 앱 원본도 text가 비어 있다.
  expect(
    objective
      .filter((exam) => !exam.material)
      .flatMap((exam) => exam.items.filter((item) => !item.text?.trim()).map(() => exam.id)),
  ).toEqual([]);
}

function expectMaterialFiles(exams: ExamTrackExam[]) {
  const missing = exams
    .flatMap((exam) => exam.material?.image ? [exam.material.image] : [])
    // 청소년상담사 그림 주소는 한글 파일 이름을 퍼센트 부호로 담는다(convert-app-track.mjs) — 풀어서 파일을 찾는다
    .filter((image) => !fs.existsSync(path.join(process.cwd(), "public", decodeURIComponent(image.replace(/^\//, "")))));
  expect(missing).toEqual([]);
}

describe("웹 기출 데이터 무결성", () => {
  it("공인중개사 2,200문항(2016~2026)의 발문과 선지가 비어 있지 않다", () => {
    const subjects: ExamSubject[] = ["civillaw", "realestate", "broker-law", "realestate-public-law", "registry-law", "realestate-tax"];
    const exams = subjects.flatMap(getExamQuestionsForSubject);
    expect(exams).toHaveLength(2200);
    expect(exams.filter((exam) => !exam.stem.trim() || exam.items.some((item) => !item.text.trim()))).toEqual([]);
  });

  it("주택관리사 1,400문항(제23~29회)과 표·그림 자료가 모두 연결된다", () => {
    const exams = allTrackExams(HOUSING_SUBJECT_IDS, getHousingSubject);
    expect(exams).toHaveLength(1400);
    expectCompleteObjectiveQuestions(exams);
    // 회계원리 2024-29 는 조건 문장이 표 칸으로 잘못 들어간 가짜 표였다 — 2026-10-01 발문으로 되붙이고 지웠다.
    // 제29회(2026)가 표 7·그림 1(시설개론 60번 도해)·선지 머리 5를 더한다.
    expect(exams.filter((exam) => exam.table)).toHaveLength(59);
    expect(exams.filter((exam) => exam.material)).toHaveLength(8);
    expect(exams.filter((exam) => exam.choiceHeaders?.length)).toHaveLength(6);
    expectMaterialFiles(exams);
  });

  it("청소년상담사 5,500문항(제16~25회, 22과목)과 자료 그림이 모두 연결된다", () => {
    const exams = allTrackExams(YOUTH_SUBJECT_IDS, getYouthSubject);
    expect(exams).toHaveLength(5500);
    expect(new Set(exams.map((exam) => exam.sourceCode))).toEqual(
      new Set(Array.from({ length: 10 }, (_, i) => `제${16 + i}회`)),
    );
    expectCompleteObjectiveQuestions(exams);
    expect(exams.filter((exam) => exam.material)).toHaveLength(18);
    expectMaterialFiles(exams);
  });

  it("사회복지사 2,000문항의 발문과 선지가 비어 있지 않다", () => {
    const exams = allTrackExams(SOCIAL_WORKER_SUBJECT_IDS, getSocialWorkerSubject);
    expect(exams).toHaveLength(2000);
    expectCompleteObjectiveQuestions(exams);
  });

  it("영어 400문항과 시험지 지문 그림 310문항(302장)이 모두 연결된다", () => {
    const exams = allTrackExams(ENGLISH_SUBJECT_IDS, getEnglishSubject);
    expect(exams).toHaveLength(400);
    expectCompleteObjectiveQuestions(exams);
    expect(exams.filter((exam) => exam.material)).toHaveLength(310);
    expect(new Set(exams.flatMap((exam) => exam.material ? [exam.material.image] : [])).size).toBe(302);
    expectMaterialFiles(exams);
  });

  it("한능검 850문항(제65~81회)과 사료·지도 자료가 모두 연결된다", () => {
    const exams = allTrackExams(HISTORY_SUBJECT_IDS, getHistorySubject);
    expect(exams).toHaveLength(850);
    expectCompleteObjectiveQuestions(exams);
    expect(exams.filter((exam) => exam.material)).toHaveLength(850);
    expectMaterialFiles(exams);
  });
});
