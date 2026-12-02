import { BROKER_EXAM_SCHEDULE } from "@/lib/constants";
import type { CommunityScope } from "@/types/database";

const KST = "Asia/Seoul";

/** 트랙별 다음 시험일 (D-day 기준). 공고가 바뀌면 여기만 갱신. */
const TRACK_EXAM_SCHEDULE: Record<
  Exclude<CommunityScope, "real_estate">,
  {
    label: string;
    examDate: string;
    registrationStart: string;
    note: string;
    examName: string;
    /** true면 D-day 숫자를 숨기고 공고 확인 안내만 노출 */
    scheduleUnconfirmed?: boolean;
  }
> = {
  public_service: {
    label: "2026년 국가직 9급",
    examDate: "2026-04-04",
    registrationStart: "2026-02-02",
    note: "2026 필기 완료. 다음 일정은 인사혁신처·gongmuwon.gosi.kr 공고 확인",
    examName: "공무원 공개경쟁채용시험",
  },
  police: {
    label: "2026년 제2차 순경 공채 최종발표",
    examDate: "2026-12-11",
    registrationStart: "2026-07-10",
    note: "제2차 필기 2026.8.22. 완료. 중앙경찰학교 공고 제2026-11호 기준",
    examName: "경찰공무원 순경 공개채용",
  },
  firefighter: {
    label: "소방공무원 공개경쟁채용",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 사이버국가고시센터(gosi.kr) 최신 공고를 확인하세요.",
    examName: "소방공무원 공개경쟁채용",
    scheduleUnconfirmed: true,
  },
  housing: {
    label: "2026년 제29회 주택관리사보 2차",
    examDate: "2026-09-19",
    registrationStart: "2026-08-10",
    note: "제29회 1차 2026.6.27.·2차 9.19. 시행 완료. 다음 회차(제30회)는 Q-Net 공고 확인",
    examName: "주택관리사보 자격시험",
  },
  social_worker: {
    label: "2026년 제24회 사회복지사 1급",
    examDate: "2026-01-17",
    registrationStart: "2025-12-08",
    note: "제24회 시행 완료. 다음 회차는 Q-Net 공고 확인",
    examName: "사회복지사 1급 국가시험",
  },
  // 국사편찬위원회 examSchedule 기준. 회차가 지나면 다음 회차 날짜로 직접 갱신.
  history: {
    label: "2026년 제81회 한국사능력검정",
    examDate: "2026-11-28",
    registrationStart: "2026-11-03",
    note: "심화만 시행. 다음 회차(2027년 일정)는 historyexam.go.kr 확인",
    examName: "한국사능력검정시험",
  },
  english: {
    label: "2026년 국가직 9급",
    examDate: "2026-04-04",
    registrationStart: "2026-02-02",
    note: "영어는 9급 필기 과목. 다음 일정은 인사혁신처·gongmuwon.gosi.kr 공고 확인",
    examName: "공무원 공개경쟁채용시험",
  },
  gugeo: {
    label: "2026년 국가직 9급",
    examDate: "2026-04-04",
    registrationStart: "2026-02-02",
    note: "국어는 9급 필기 과목. 다음 일정은 인사혁신처·gongmuwon.gosi.kr 공고 확인",
    examName: "공무원 공개경쟁채용시험",
  },
  haengjeongsa: {
    label: "행정사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 Q-Net 최신 공고를 확인하세요.",
    examName: "행정사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  semusa: {
    label: "세무사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 Q-Net 최신 공고를 확인하세요.",
    examName: "세무사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  sanan: {
    label: "산업안전지도사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 Q-Net 최신 공고를 확인하세요.",
    examName: "산업안전지도사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  sonhae: {
    label: "손해평가사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 Q-Net 최신 공고를 확인하세요.",
    examName: "손해평가사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  nomusa: {
    label: "공인노무사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "회차별 일정은 Q-Net 최신 공고를 확인하세요.",
    examName: "공인노무사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  // 2026년도 제28회 시행계획 공고(한국산업인력공단 공고 제2026-135호) — 1·2차를 같은 날 치른다.
  // 원서 접수 기간은 이 표에서 공인중개사만 보여 주므로 시험일만 확정값으로 둔다(접수 칸은 시험일과 같게).
  gyeongbi: {
    label: "2026년 경비지도사 1·2차",
    examDate: "2026-11-21",
    registrationStart: "2026-11-21",
    note: "제28회 1차·2차를 같은 날 치릅니다. 원서 접수·합격 발표는 Q-Net 공고를 확인하세요.",
    examName: "경비지도사 국가자격시험",
  },
  // 2026년 제37회는 1차 4.4.·2차 7.4. 시행을 마쳤다(앱 data/exam_days.json). 2027년 제38회 시행계획은
  // 아직 공고 전이라 D-day 를 띄우지 않는다 — 공고가 나오면 날짜를 넣고 scheduleUnconfirmed 를 뗀다.
  gamjeong: {
    label: "감정평가사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "2026년 제37회는 1차 4.4.·2차 7.4. 시행을 마쳤습니다. 다음 회차 일정은 Q-Net 공고를 확인하세요.",
    examName: "감정평가사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  // 2026년 제30회는 7.25. 시행을 마쳤다(앱 data/exam_days.json). 2027년 제31회 시행계획은
  // 아직 확인 전이라 D-day 를 띄우지 않는다 — 공고가 나오면 날짜를 넣고 scheduleUnconfirmed 를 뗀다.
  mullyu: {
    label: "물류관리사 국가자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "2026년 제30회는 7.25. 시행을 마쳤습니다. 다음 회차 일정은 Q-Net 공고를 확인하세요.",
    examName: "물류관리사 국가자격시험",
    scheduleUnconfirmed: true,
  },
  // 2026년 제25회 필기는 9.12. 시행을 마쳤다(앱 data/exam_days.json). 2027년 제26회 시행계획은
  // 아직 확인 전이라 D-day 를 띄우지 않는다 — 공고가 나오면 날짜를 넣고 scheduleUnconfirmed 를 뗀다.
  youth: {
    label: "청소년상담사 자격시험",
    examDate: "2026-12-31",
    registrationStart: "2026-01-01",
    note: "2026년 제25회 필기는 9.12. 시행을 마쳤습니다. 다음 회차 일정은 Q-Net 공고를 확인하세요.",
    examName: "청소년상담사 자격시험",
    scheduleUnconfirmed: true,
  },
};

/** KST 기준 YYYY-MM-DD */
export function getKSTDateString(date = new Date()): string {
  return date.toLocaleDateString("en-CA", { timeZone: KST });
}

function parseDateOnly(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addYearsToIsoDate(iso: string, years: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y + years}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 지난 시험일이면 같은 월·일로 다음 회차(연도)까지 밀어 올린다 */
export function bumpExamDateToUpcoming(
  examDate: string,
  fromDate = getKSTDateString(),
): string {
  let next = examDate;
  // 안전장치: 최대 10년
  for (let i = 0; i < 10 && next < fromDate; i += 1) {
    next = addYearsToIsoDate(next, 1);
  }
  return next;
}

/** 시험일까지 남은 일수 (시험 당일 = 0, 이후 = 음수) */
export function getDaysUntilExam(examDate: string, fromDate = getKSTDateString()): number {
  const exam = parseDateOnly(examDate);
  const today = parseDateOnly(fromDate);
  const diffMs = exam.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDDay(days: number): string {
  if (days > 0) return `D-${days}`;
  if (days === 0) return "D-Day";
  return `D+${Math.abs(days)}`;
}

/** 남은 일수용 라벨 — 카운트다운 UI에서는 항상 D- / D-Day만 쓴다 */
export function formatCountdownLabel(days: number): string {
  if (days > 0) return `D-${days}`;
  return "D-Day";
}

export function formatKoreanDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const weekday = weekdays[new Date(y, m - 1, d).getDay()];
  return `${y}년 ${m}월 ${d}일 (${weekday})`;
}

export function getNextBrokerExam(fromDate = getKSTDateString()) {
  const upcoming = BROKER_EXAM_SCHEDULE.filter((exam) => exam.examDate >= fromDate);
  if (upcoming.length > 0) return upcoming[0];

  const last = BROKER_EXAM_SCHEDULE[BROKER_EXAM_SCHEDULE.length - 1];
  const examDate = bumpExamDateToUpcoming(last.examDate, fromDate);
  const year = Number(examDate.slice(0, 4));
  const yearsAhead = year - last.year;
  return {
    ...last,
    year,
    round: last.round + yearsAhead,
    label: `${year}년 제${last.round + yearsAhead}회`,
    examDate,
    registrationStart: bumpExamDateToUpcoming(last.registrationStart, fromDate),
    registrationEnd: bumpExamDateToUpcoming(last.registrationEnd, fromDate),
    resultDate: bumpExamDateToUpcoming(last.resultDate, fromDate),
  };
}

export function getExamCountdown(fromDate = getKSTDateString()) {
  const exam = getNextBrokerExam(fromDate);
  const days = Math.max(0, getDaysUntilExam(exam.examDate, fromDate));
  return {
    exam,
    days,
    label: formatCountdownLabel(days),
    formattedDate: formatKoreanDate(exam.examDate),
    examName: "공인중개사 자격시험",
    scheduleUnconfirmed: false as const,
  };
}

export function getExamCountdownForScope(
  scope: CommunityScope = "real_estate",
  fromDate = getKSTDateString(),
) {
  if (scope === "real_estate") {
    return getExamCountdown(fromDate);
  }
  const base = TRACK_EXAM_SCHEDULE[scope];
  const examDate = bumpExamDateToUpcoming(base.examDate, fromDate);
  const year = Number(examDate.slice(0, 4));
  const registrationStart = bumpExamDateToUpcoming(base.registrationStart, fromDate);
  const days = Math.max(0, getDaysUntilExam(examDate, fromDate));
  return {
    exam: {
      ...base,
      label: base.label.replace(/^\d{4}년/, `${year}년`),
      examDate,
      registrationStart,
      year,
      round: 0,
      registrationEnd: registrationStart,
      resultDate: examDate,
    },
    days,
    label: base.scheduleUnconfirmed ? "공고 확인" : formatCountdownLabel(days),
    formattedDate: base.scheduleUnconfirmed
      ? "일정은 최신 공고를 확인하세요"
      : formatKoreanDate(examDate),
    examName: base.examName,
    scheduleUnconfirmed: Boolean(base.scheduleUnconfirmed),
  };
}

/** diary_date + days_until_exam → 시험 연도 */
export function getExamYearFromDiary(
  diaryDate: string,
  daysUntilExam: number
): number {
  const [y, m, d] = diaryDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + daysUntilExam);
  return date.getFullYear();
}

/** D-day 탐색 범위 (시험 전 1년 ~ 시험 후 30일) */
export const DDAY_MIN = -30;
export const DDAY_MAX = 365;

export function clampDDay(days: number): number {
  return Math.min(DDAY_MAX, Math.max(DDAY_MIN, days));
}
