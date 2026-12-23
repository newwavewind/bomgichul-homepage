import { getUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { communityBaseHref, communityScopeLabel, faqBaseHref, isValidCommunityScope } from "@/lib/exam-track/community";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";
import { ContactButton } from "./ContactButton";
import type { Metadata } from "next";
import Link from "next/link";
import { EyebrowLabel, SectionHeading } from "@/components/ui/Typography";
import {
  PUBLISHER_BUSINESS_NUMBER,
  PUBLISHER_LEGAL_NAME,
  SITE_NAME,
} from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "문의하기",
  description:
    "봄기출 홈페이지에서 시험별 질문과 오류 제보를 남기거나 운영자에게 일대일로 문의하세요.",
  path: "/contact",
});

export default async function ContactPage({searchParams}: {searchParams: Promise<{ exam?: string }>}) {
  const { exam } = await searchParams;
  const scope = isValidCommunityScope(exam) && isPublicCommunityScopeVisible(exam) ? exam : "real_estate";
  const user = await getUser();
  const next = encodeURIComponent(`/contact?exam=${scope}`);
  let support = null;
  if (user?.usernameSet && !user.isAdmin) {
    try {
      const db = createAdminClient();
      const { data: admin } = await db.from("admin_users").select("user_id").order("created_at").limit(1).maybeSingle();
      if (admin) {
        const { data } = await db.from("profiles").select("id,nickname,avatar_url").eq("id", admin.user_id).maybeSingle();
        support = data;
      }
    } catch {
      // Keep the public help links available when chat is offline.
    }
  }
  const button = "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0665dc] px-5 text-sm font-semibold text-white hover:bg-[#0058c7]";
  return (
    <div className="px-4 py-8 md:py-12">
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <div className="mx-auto max-w-2xl">
          <EyebrowLabel className="mb-2">CONTACT</EyebrowLabel>
          <SectionHeading as="h1">문의하기</SectionHeading>
          <p className="mt-2 leading-relaxed text-smoke">{SITE_NAME} 홈페이지에서 문의하고 답변을 확인하세요.</p>
          <section className="mt-7 rounded-2xl border border-[#007aff]/20 bg-[#007aff]/5 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">운영자에게 1:1 문의</h2>
            <p className="my-3 leading-relaxed text-smoke">계정, 결제, 개인정보, 저작권 관련 문의는 비공개 채팅으로 보내 주세요. 비밀번호나 결제 정보는 보내지 마세요.</p>
            {!user || !user.usernameSet ? (
              <Link className={button} href={user ? `/onboarding?next=${next}` : `/login?next=${next}`}>
                {user ? "아이디 설정하고 문의하기" : "로그인하고 문의하기"}
              </Link>
            ) : user.isAdmin ? (
              <a href={`/contact?exam=${scope}&chat=1`} className={button}>받은 채팅 확인하기</a>
            ) : support ? <ContactButton profile={support} className={button} /> :
              <p role="status">지금은 운영자 채팅을 열 수 없습니다. 잠시 후 다시 시도해 주세요.</p>}
          </section>
          <section className="mt-4 rounded-2xl border border-[#8196b2]/30 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">{communityScopeLabel(scope)} 커뮤니티</h2>
            <p className="my-3 leading-relaxed text-smoke">공부하다 궁금한 점이나 기출 오류를 남겨 주세요. 과목과 연도, 문항 번호를 함께 적어 주시면 확인에 도움이 됩니다. 게시글은 공개되니 개인정보는 빼 주세요.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link className={button} href={communityBaseHref(scope) + "/write"}>공개 글쓰기</Link>
              <Link className="text-carbon underline underline-offset-4" href={faqBaseHref(scope)}>이용 안내</Link>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="mb-3 font-display text-subheading font-semibold text-ink">
              운영 정보
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 font-display text-body-sm leading-relaxed text-smoke">
              <li>상호: {PUBLISHER_LEGAL_NAME}</li>
              <li>사업자등록번호: {PUBLISHER_BUSINESS_NUMBER}</li>
              <li>
                사이트 소개:{" "}
                <Link href="/about" className="underline underline-offset-2 hover:text-ink">
                  /about
                </Link>
              </li>
              <li>
                개인정보처리방침:{" "}
                <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
                  /privacy
                </Link>
              </li>
              <li>
                이용약관:{" "}
                <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
                  /terms
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
