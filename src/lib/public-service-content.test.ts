import { describe, expect, it } from "vitest";
import {
  PUBLIC_SERVICE_SUBJECT_IDS,
  getPublicServiceConcept,
  getPublicServiceExam,
  getPublicServiceExamSessions,
  getPublicServiceSubject,
} from "./public-service-content";
import { parseQuestionStem } from "./exam-stem";
import { buildExamPageDescription, buildExamQuizJsonLd } from "./seo";

describe("공무원 공개 콘텐츠", () => {
  it("15개 과목의 개념과 기출이 모두 연결된다", () => {
    // 소방 두 과목은 소방 트랙으로 옮겼고(2026-09-23), 지방세법·지방직 회차를 더했다(2026-09-30)
    expect(PUBLIC_SERVICE_SUBJECT_IDS).toHaveLength(15);
    let concepts = 0;
    let exams = 0;
    for (const subjectId of PUBLIC_SERVICE_SUBJECT_IDS) {
      const subject = getPublicServiceSubject(subjectId);
      expect(subject).toBeTruthy();
      expect(subject!.concepts.length).toBeGreaterThan(0);
      expect(subject!.exams.length).toBeGreaterThan(0);
      concepts += subject!.concepts.length;
      exams += subject!.exams.length;
    }
    expect(concepts).toBe(582);
    expect(exams).toBe(3960);
  });

  it("앱에 있는 노동법·형사소송법 2020~2022 회차가 빠지지 않는다", () => {
    expect(getPublicServiceExam("nodongbeop", 2020, "국가직", 1)?.id).toBe("노동법개론-2020-국가직-Q1");
    expect(getPublicServiceExam("hyeongso", 2022, "국가직", 1)?.id).toBe("형사소송법-2022-국가직-Q1");
    expect(getPublicServiceExam("hyeongsogaeron", 2022, "국가직", 1)?.id).toBe("형사소송법개론-2022-국가직-Q1");
  });

  it("목록에서 개념·시험·문항 상세를 다시 찾을 수 있다", () => {
    for (const subjectId of PUBLIC_SERVICE_SUBJECT_IDS) {
      const subject = getPublicServiceSubject(subjectId)!;
      const concept = subject.concepts[0];
      const exam = subject.exams[0];
      expect(getPublicServiceConcept(subjectId, concept.slug)?.slug).toBe(concept.slug);
      expect(getPublicServiceExam(subjectId, exam.year, exam.sourceCode, exam.questionNo)?.id).toBe(exam.id);
      expect(getPublicServiceExamSessions(subjectId).length).toBeGreaterThan(0);
    }
  });

  it("ㄱ·ㄴ·ㄷ 자료형 문항은 발문과 보기 박스로 분리된다", () => {
    const exam = getPublicServiceExam("hangjunghak", 2026, "국가직", 1)!;
    const parsed = parseQuestionStem(exam.stem);
    expect(parsed.intro).toBe("행정학의 발전과정에 대한 설명으로 옳은 것만을 모두 고르면?");
    expect(parsed.boxLines.some((line) => line.startsWith("ㄱ."))).toBe(true);
    expect(parsed.boxLines.some((line) => line.startsWith("ㄴ."))).toBe(true);
    expect(parsed.boxLines.some((line) => line.startsWith("ㄷ."))).toBe(true);
  });

  it("문항 해설 주제는 정답을 포함할 수 있어 문제 풀이 전 표시용으로 사용하지 않는다", () => {
    const exam = getPublicServiceExam("hangjunghak", 2026, "국가직", 1)!;
    expect(exam.explanationTopic).toContain("ㄱ, ㄷ");
    expect([exam.category, exam.subcategory]).not.toContain(exam.explanationTopic);
  });

  it("복수정답 문항은 정답 목록을 싣고 설명·구조화 데이터에 모두 적는다(앱 getCorrectChoiceNos 와 같게)", () => {
    // 행정학-2018-지방직-Q18: ①·③ 모두 정답(앱 12-15 복수정답 화면)
    const exam = getPublicServiceExam("hangjunghak", 2018, "지방직", 18)!;
    expect(exam.correctChoices).toEqual([1, 3]);
    expect(buildExamPageDescription({ stem: exam.stem, correctChoice: exam.correctChoice,
      correctChoices: exam.correctChoices, items: exam.items, explanationSummary: "해설" })).toContain("정답은 ①·③입니다.");
    const jsonLd = buildExamQuizJsonLd({ title: "t", description: "d", path: "/p", subjectLabel: "행정학개론", year: 2018,
      questionNo: 18, stem: exam.stem, choices: exam.items.map((item) => ({ label: item.label ?? item.key, text: item.text, key: item.key })),
      correctChoice: String(exam.correctChoice), correctChoices: exam.correctChoices, educationalLevel: "9급", aboutName: "9급" });
    const accepted = (jsonLd!.hasPart as { acceptedAnswer: { text: string }[] }).acceptedAnswer;
    expect(accepted.map((answer) => answer.text.slice(0, 1))).toEqual(["①", "③"]);
    // 하나만 정답인 문항은 그대로
    expect(getPublicServiceExam("hangjunghak", 2018, "지방직", 17)!.correctChoices).toBeUndefined();
  });
});
