import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ARCHIVE_SUBJECT_MAP } from "@/lib/constants";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";

export type PersonalHomeData = {
  attemptCount: number;
  wrongCount: number;
  bookmarkCount: number;
  reviewCount: number;
  accuracy: number;
  streak: number;
  recent: null | { label: string; href: string; updatedAt: string };
};

const BASE_PATHS: Record<string, string> = {
  public_service: "/public-service",
  police: "/police",
  firefighter: "/firefighter",
  housing: "/housing",
  social_worker: "/social-worker",
  history: "/history",
  english: "/english",
  gugeo: "/gugeo",
  haengjeongsa: "/haengjeongsa",
  semusa: "/semusa",
  sanan: "/sanan",
  sonhae: "/sonhae",
  nomusa: "/nomusa",
  gyeongbi: "/gyeongbi",
  gamjeong: "/gamjeong",
  mullyu: "/mullyu",
  youth: "/youth",
};

const SCOPE_LABELS: Record<string, string> = {
  public_service: "공무원",
  police: "경찰공무원",
  firefighter: "소방공무원",
  housing: "주택관리사",
  social_worker: "사회복지사 1급",
  history: "한국사능력검정시험",
  english: "공무원 영어",
  gugeo: "공무원 국어",
  haengjeongsa: "행정사",
  semusa: "세무사",
  sanan: "산업안전지도사",
  sonhae: "손해평가사",
  nomusa: "공인노무사",
  gyeongbi: "경비지도사",
  gamjeong: "감정평가사",
  mullyu: "물류관리사",
  youth: "청소년상담사",
};

function kstDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function previousDate(date: string) {
  const value = new Date(`${date}T12:00:00+09:00`);
  value.setUTCDate(value.getUTCDate() - 1);
  return kstDate(value);
}

export function calculateStudyStreak(loginDates: string[], today = kstDate()) {
  const dates = new Set(loginDates);
  let cursor = dates.has(today) ? today : previousDate(today);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = previousDate(cursor);
  }
  return streak;
}

export function resolveAttemptDestination(subject: string, year: number, questionNo: number) {
  const [scope, subjectId, sourceCode] = subject.split(":");
  if (!isPublicCommunityScopeVisible(scope)) return null;
  if (BASE_PATHS[scope] && subjectId && sourceCode) {
    return {
      label: `${SCOPE_LABELS[scope]} · ${ARCHIVE_SUBJECT_MAP[subjectId] ?? subjectId} ${year}년 ${questionNo}번`,
      href: `${BASE_PATHS[scope]}/exam/${subjectId}/${year}/${encodeURIComponent(sourceCode)}/${questionNo}`,
    };
  }
  return {
    label: `공인중개사 · ${ARCHIVE_SUBJECT_MAP[subject] ?? subject} ${year}년 ${questionNo}번`,
    href: `/exam/${subject}/${year}/${questionNo}`,
  };
}

export async function getPersonalHomeData(userId: string): Promise<PersonalHomeData> {
  const empty: PersonalHomeData = { attemptCount: 0, wrongCount: 0, bookmarkCount: 0, reviewCount: 0, accuracy: 0, streak: 0, recent: null };
  if (!isSupabaseConfigured()) return empty;
  const supabase = await createClient();
  // count와 최근 1건을 분리 — exact count + limit(1) 한 쿼리는 전체 스캔이 무겁다
  const [attemptCountRes, recentRes, wrong, bookmarks, dates] = await Promise.all([
    supabase
      .from("question_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("question_attempts")
      .select("subject,year,question_no,updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1),
    supabase
      .from("question_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("result", "wrong"),
    supabase
      .from("question_bookmarks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("user_daily_logins")
      .select("login_date")
      .eq("user_id", userId)
      .order("login_date", { ascending: false })
      .limit(400),
  ]);
  const attemptCount = attemptCountRes.count ?? 0;
  const wrongCount = wrong.count ?? 0;
  const bookmarkCount = bookmarks.count ?? 0;
  const row = recentRes.data?.[0];
  const destination = row ? resolveAttemptDestination(row.subject, row.year, row.question_no) : null;

  let reviewCount = 0;
  if (wrongCount === 0 || bookmarkCount === 0) {
    // 둘 중 하나가 0이면 겹치는 문항이 없으므로 테이블 스캔 없이 즉시 합산한다.
    reviewCount = wrongCount + bookmarkCount;
  } else {
    const fetchKeys = async (table: "question_attempts" | "question_bookmarks") => {
      const list: string[] = [];
      for (let offset = 0; offset < 5000; offset += 1000) {
        let query = supabase
          .from(table)
          .select("subject,year,question_no")
          .eq("user_id", userId)
          .order("id")
          .range(offset, offset + 999);
        if (table === "question_attempts") query = query.eq("result", "wrong");
        const { data, error } = await query;
        if (error) throw error;
        for (const item of data ?? []) list.push(`${item.subject}:${item.year}:${item.question_no}`);
        if (!data || data.length < 1000) break;
      }
      return list;
    };
    const [wrongKeys, bookmarkKeys] = await Promise.all([
      fetchKeys("question_attempts"),
      fetchKeys("question_bookmarks"),
    ]);
    reviewCount = new Set([...wrongKeys, ...bookmarkKeys]).size;
  }

  return {
    reviewCount,
    attemptCount,
    wrongCount,
    bookmarkCount,
    accuracy: attemptCount ? Math.round(((attemptCount - wrongCount) / attemptCount) * 100) : 0,
    streak: calculateStudyStreak((dates.data ?? []).map((item) => item.login_date)),
    recent: row && destination ? { ...destination, updatedAt: row.updated_at } : null,
  };
}
