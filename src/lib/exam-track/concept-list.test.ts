import { describe, expect, it } from "vitest";
import { getFirefighterSubject, FIREFIGHTER_SUBJECT_IDS } from "@/lib/firefighter-content";
import { getPoliceLinkedExams, getPoliceSubject, POLICE_SUBJECT_IDS } from "@/lib/police-content";
import { getGugeoSubject } from "@/lib/gugeo-content";
import { getNomusaSubject, NOMUSA_SUBJECT_IDS } from "@/lib/nomusa-content";
import { trackConceptQuestionCounts, trackHasConcepts } from "./concept-list";

describe("개념 목록", () => {
  it("개념이 없는 과목은 목록 쪽을 내지 않는다(404)", () => {
    expect(trackHasConcepts(null)).toBe(false);
    expect(trackHasConcepts({ concepts: [] })).toBe(false);
    expect(trackHasConcepts(getGugeoSubject("gugeo"))).toBe(false);
    for (const id of NOMUSA_SUBJECT_IDS) expect(trackHasConcepts(getNomusaSubject(id)), id).toBe(false);
    expect(trackHasConcepts(getPoliceSubject("constitution"))).toBe(true);
  });

  it("경찰 개념은 questionRefs 없이도 개념 상세 「관련 기출」과 같은 수를 적는다", () => {
    for (const id of POLICE_SUBJECT_IDS) {
      const data = getPoliceSubject(id)!;
      const counts = trackConceptQuestionCounts(data);
      for (const concept of data.concepts) {
        expect(concept.questionRefs?.length ?? 0).toBe(0);
        expect(counts[concept.slug], concept.slug).toBe(getPoliceLinkedExams(id, concept.slug, Infinity).length);
      }
      expect(Object.values(counts).some((count) => count > 0)).toBe(true);
    }
  });

  it("questionRefs 가 있는 개념(소방)은 예전처럼 그 수를 적는다", () => {
    let checked = 0;
    for (const id of FIREFIGHTER_SUBJECT_IDS) {
      const data = getFirefighterSubject(id)!;
      const counts = trackConceptQuestionCounts(data);
      for (const concept of data.concepts) {
        if (!concept.questionRefs?.length) continue;
        expect(counts[concept.slug]).toBe(concept.questionRefs.length);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
