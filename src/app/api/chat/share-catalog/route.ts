import { NextResponse } from "next/server";
import { EXAM_SUBJECTS } from "@/lib/constants";
import {
  getExamQuestionsForYear,
  getExamYears,
  type ExamSubject,
} from "@/lib/exam-questions";
import { getWrongQuestionsForSubject } from "@/lib/attempts";
import { getUser } from "@/lib/auth";

const VALID = new Set(EXAM_SUBJECTS.map((s) => s.value));
const PUBLIC_CACHE = { "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" };
const PRIVATE_CACHE = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind") ?? "subjects";

  if (kind === "subjects") {
    return NextResponse.json(
      { subjects: EXAM_SUBJECTS.map((s) => ({ value: s.value, label: s.label })) },
      { headers: PUBLIC_CACHE },
    );
  }

  const subject = searchParams.get("subject") ?? "";
  if (!VALID.has(subject as ExamSubject)) {
    return NextResponse.json({ error: "invalid subject" }, { status: 400, headers: PRIVATE_CACHE });
  }
  const examSubject = subject as ExamSubject;

  if (kind === "years") {
    return NextResponse.json({ years: getExamYears(examSubject) }, { headers: PUBLIC_CACHE });
  }

  if (kind === "questions") {
    const year = Number(searchParams.get("year"));
    if (!Number.isFinite(year)) {
      return NextResponse.json({ error: "invalid year" }, { status: 400, headers: PRIVATE_CACHE });
    }
    const questions = getExamQuestionsForYear(examSubject, year).map((q) => ({
      examId: `${examSubject}-${q.year}-${q.questionNo}`,
      questionNo: q.questionNo,
      stem: q.stem.slice(0, 120),
      year: q.year,
      subject: examSubject,
    }));
    return NextResponse.json({ questions }, { headers: PUBLIC_CACHE });
  }

  if (kind === "wrongs") {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ items: [], loginRequired: true }, { headers: PRIVATE_CACHE });
    }
    const wrongs = await getWrongQuestionsForSubject(user.id, examSubject);
    return NextResponse.json(
      {
        items: wrongs.slice(0, 40).map((q) => ({
          examId: `${examSubject}-${q.year}-${q.questionNo}`,
          subject: examSubject,
          year: q.year,
          questionNo: q.questionNo,
          stem: q.stem.slice(0, 140),
          href: `/exam/${examSubject}/${q.year}/${q.questionNo}`,
        })),
      },
      { headers: PRIVATE_CACHE },
    );
  }

  if (kind === "mock-years") {
    return NextResponse.json({ years: getExamYears(examSubject) }, { headers: PUBLIC_CACHE });
  }

  return NextResponse.json({ error: "unknown kind" }, { status: 400, headers: PRIVATE_CACHE });
}
