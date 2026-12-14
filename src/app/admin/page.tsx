import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getAdminOverview,
  getAdminRecentSignups,
  getAdminSignupStats,
} from "@/lib/admin";
import { getAdminVisitStats } from "@/lib/site-visits";
import { AdminStatCard } from "@/components/admin/AdminUi";
import { AdminAuthProviderBadge } from "@/components/admin/AdminAuthProviderBadge";
import { ElevatedCard } from "@/components/ui/Card";
import { SectionHeading } from "@/components/ui/Typography";
import { formatKstDateTime } from "@/lib/datetime";
import { isApplePrivateRelayEmail } from "@/lib/auth-providers";
import { Pagination } from "@/components/board/Pagination";
import { AdminPageSizeSelect } from "@/components/admin/AdminPageSizeSelect";

const SIGNUPS_PER_PAGE = 30;

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; size?: string }>;
}) {
  const params = await searchParams;
  const showAll = params.size === "all";
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = showAll
    ? 1
    : Number.isFinite(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const [overview, signups, signupStats, visitStats] = await Promise.all([
    getAdminOverview(),
    getAdminRecentSignups(
      showAll ? null : SIGNUPS_PER_PAGE,
      showAll ? 0 : (page - 1) * SIGNUPS_PER_PAGE,
    ),
    getAdminSignupStats(),
    getAdminVisitStats(),
  ]);
  const totalPages = showAll
    ? 1
    : Math.max(1, Math.ceil(signups.total / SIGNUPS_PER_PAGE));
  if (page > totalPages) redirect(`/admin?page=${totalPages}#signups`);

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading as="h2" className="mb-4 text-subheading">
          한눈에 보기
        </SectionHeading>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AdminStatCard
            label="전체 회원"
            value={signupStats.total.all}
            hint={`아이디 설정 완료 ${overview.usersWithUsername}명`}
          />
          <AdminStatCard
            label="오늘 가입"
            value={signupStats.today.all}
            hint={`Google ${signupStats.today.google}명 · 카카오 ${signupStats.today.kakao}명 · Apple ${signupStats.today.apple}명`}
          />
          <AdminStatCard
            label="Google 가입"
            value={signupStats.total.google}
            hint={`오늘 ${signupStats.today.google}명`}
          />
          <AdminStatCard
            label="카카오 가입"
            value={signupStats.total.kakao}
            hint={`오늘 ${signupStats.today.kakao}명`}
          />
          <AdminStatCard
            label="Apple 계정"
            value={signupStats.total.apple}
            hint={`앱·홈페이지 Apple 로그인 · 오늘 ${signupStats.today.apple}명`}
          />
          <AdminStatCard
            href="/admin/community"
            label="게시글"
            value={overview.totalPosts}
            hint={`최근 7일 ${overview.postsLast7Days}건`}
          />
          <AdminStatCard
            label="오류·피드백"
            value={overview.openReports}
            hint="앱 제보·피드백 글"
          />
          <AdminStatCard
            href="/admin/memos"
            label="공개 메모"
            value={overview.publicMemos}
            hint="기출 문항 메모"
          />
          <AdminStatCard
            label="DM 메시지"
            value={overview.dmMessages}
            hint="누적 1:1 채팅"
          />
          <AdminStatCard
            label="모의고사 기록"
            value={overview.mockExamSessions}
          />
          <AdminStatCard
            label="일일 퀴즈 참여"
            value={overview.dailyQuizUsers}
            hint="누적 기록 수"
          />
          <AdminStatCard
            label="프리미엄 이용"
            value={overview.premiumUsers}
            hint="활성 entitlements"
          />
          <AdminStatCard
            href="/pc-pro"
            label="PC Pro 연동"
            value={overview.pcProLinkedUsers}
            hint={`활성 구매 ${overview.pcProLinkedPurchases}건 · QR 연동 회원`}
          />
          <Link
            href="/admin/visits"
            className="block transition-opacity hover:opacity-90"
          >
            <AdminStatCard
              label="오늘 방문"
              value={visitStats.uniqueVisitorsToday}
              hint={`페이지뷰 ${visitStats.visitsToday} · 비로그인 ${visitStats.anonymousVisitorsToday}`}
            />
          </Link>
        </div>
      </section>

      <section id="signups" className="scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <SectionHeading as="h2" className="text-subheading">
            가입자 전체
          </SectionHeading>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <p className="font-display text-[12px] text-fog">
              총 {signups.total}명 · 최신 가입순
            </p>
            <AdminPageSizeSelect value={showAll ? "all" : "30"} />
          </div>
        </div>
        <ElevatedCard className="overflow-hidden">
          {signups.rows.length === 0 ? (
            <p className="px-6 py-10 text-center font-display text-body-sm text-fog">
              가입 회원이 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-mist/60">
              {signups.rows.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-body-sm font-medium text-ink">
                        {s.providerNickname && !s.usernameSet
                          ? s.providerNickname
                          : s.nickname}
                        {!s.usernameSet && (
                          <span className="ml-2 text-[12px] text-fog">
                            {s.providerNickname
                              ? "(카카오 프로필 · 아이디 연결 필요)"
                              : "(아이디 미설정)"}
                          </span>
                        )}
                      </p>
                      <AdminAuthProviderBadge provider={s.provider} />
                    </div>
                    <p className="mt-0.5 font-display text-[12px] text-smoke">
                      {s.email
                        ? isApplePrivateRelayEmail(s.email)
                          ? `${s.email} (Apple 이메일 가리기)`
                          : s.email
                        : "이메일 없음"}
                    </p>
                  </div>
                  <time className="font-display text-[12px] text-fog">
                    {formatKstDateTime(s.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </ElevatedCard>
        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          baseHref="/admin"
          anchor="signups"
        />
      </section>

      <section className="rounded-[var(--radius-cards)] border border-dashed border-mist bg-surface px-5 py-4">
        <p className="font-display text-body-sm text-smoke">
          <strong className="text-ink">운영 팁:</strong> 오류·피드백은{" "}
          <Link
            href="/admin/reports"
            className="text-electric-blue hover:underline"
          >
            제보 목록
          </Link>
          에서 확인하고, 사이트 방문(로그인·비로그인·로컬 포함)은{" "}
          <Link
            href="/admin/visits"
            className="text-electric-blue hover:underline"
          >
            방문
          </Link>
          탭에서, 회원 로그인 이메일·공개 아이디는{" "}
          <Link
            href="/admin/users"
            className="text-electric-blue hover:underline"
          >
            회원·로그인
          </Link>
          탭에서 조회할 수 있습니다.
        </p>
      </section>
    </div>
  );
}
