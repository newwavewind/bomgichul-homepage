import Link from "next/link";
import { getAdminPosts } from "@/lib/admin";
import { AdminTable, formatDateTime, formatReportDevice } from "@/components/admin/AdminUi";
import { AdminPostDeleteButton } from "@/components/admin/AdminPostDeleteButton";
import { Pagination } from "@/components/board/Pagination";
import { ElevatedCard } from "@/components/ui/Card";
import { SectionHeading } from "@/components/ui/Typography";
import { communityBaseHref, isValidCommunityScope } from "@/lib/exam-track/community";

const REPORTS_PER_PAGE = 30;

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const { rows: posts, total, totalPages, pageSize } = await getAdminPosts({
    category: "reports",
    page,
    pageSize: REPORTS_PER_PAGE,
  });

  return (
    <div className="space-y-6">
      <div>
        <SectionHeading as="h2" className="mb-2 text-subheading">
          오류 신고 · 피드백
        </SectionHeading>
        <p className="font-display text-body-sm text-smoke">
          앱이 보낸 정보로 기기 종류를 추정합니다. 안드로이드 기기 중 갤럭시로 확인되는 경우만 따로 표시합니다.
          {total > 0 ? ` · 총 ${total}건` : null}
        </p>
      </div>

      <ElevatedCard className="overflow-hidden">
        {posts.length === 0 ? (
          <p className="px-6 py-12 text-center font-display text-body-sm text-fog">
            제보 글이 없습니다.
          </p>
        ) : (
          <>
            <AdminTable
              headers={["트랙", "유형", "기기", "제목", "작성자", "조회", "답글", "등록일", ""]}
              mobilePrimaryIndex={3}
              rows={posts.map((p) => {
                const scope = isValidCommunityScope(p.communityScope)
                  ? p.communityScope
                  : "real_estate";
                const replyCount = p.commentCount;
                return [
                  scope,
                  p.categoryLabel,
                  formatReportDevice(p.deviceLabel),
                  <span
                    key={`title-${p.id}`}
                    className="inline-flex max-w-md items-center gap-2"
                  >
                    <span className="min-w-0">{p.title}</span>
                    {replyCount > 0 ? (
                      <span
                        className="inline-flex shrink-0 items-center rounded-md bg-[color:light-dark(#E8F2FF,color-mix(in_srgb,var(--color-snow)_90%,#E8F2FF))] px-1.5 py-0.5 font-display text-[11px] font-semibold text-[color:light-dark(#007AFF,var(--color-carbon))]"
                        aria-label={`답글 ${replyCount}개`}
                        title={`답글 ${replyCount}개`}
                      >
                        답글 {replyCount}
                      </span>
                    ) : null}
                  </span>,
                  p.authorNickname,
                  String(p.viewCount),
                  replyCount > 0 ? (
                    <span
                      key={`replies-${p.id}`}
                      className="font-semibold text-[color:light-dark(#007AFF,var(--color-carbon))]"
                    >
                      {replyCount}개
                    </span>
                  ) : (
                    "없음"
                  ),
                  formatDateTime(p.createdAt),
                  <span key={`actions-${p.id}`} className="inline-flex items-center gap-3">
                    <Link
                      href={`${communityBaseHref(scope)}/${p.id}`}
                      className="font-medium text-electric-blue hover:underline"
                    >
                      보기
                    </Link>
                    <AdminPostDeleteButton postId={p.id} />
                  </span>,
                ];
              })}
            />
            <Pagination
              variant="embedded"
              currentPage={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              baseHref="/admin/reports"
            />
          </>
        )}
      </ElevatedCard>
    </div>
  );
}
