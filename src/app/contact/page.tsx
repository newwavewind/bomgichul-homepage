import { getUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { communityBaseHref, communityScopeLabel, faqBaseHref, isValidCommunityScope } from "@/lib/exam-track/community";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";
import { ContactButton } from "./ContactButton";
import type { Metadata } from "next";
import Link from "next/link";
import { EyebrowLabel, SectionHeading } from "@/components/ui/Typography";
import {
  PUBLISHER_ADDRESS,
  PUBLISHER_BUSINESS_NUMBER,
  PUBLISHER_CONTACT_EMAIL,
  PUBLISHER_LEGAL_NAME,
  PUBLISHER_REPRESENTATIVE,
  SITE_NAME,
} from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "문의하기",
  description:
    "봄기출 문의 안내. 이메일 문의, 운영자 1:1 채팅, 기출 해설·출처 오류 제보, 저작권·개인정보 관련 요청 방법을 안내합니다.",
  path: "/contact",
});

export default async function ContactPage({searchParams}: {searchParams: Promise<{ exam?: string }>}) {
  const { exam } = await searchParams;
  const hasExplicitExam = isValidCommunityScope(exam) && isPublicCommunityScopeVisible(exam);
  const scope = hasExplicitExam ? exam : "real_estate";
  const user = await getUser();
  const next = encodeURIComponent(hasExplicitExam ? `/contact?exam=${scope}` : "/contact");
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
          <p className="mt-3 font-display text-body leading-relaxed text-smoke">
            {SITE_NAME} 이용·콘텐츠 오류·저작권·개인정보에 관한 문의는 로그인 없이
            아래 이메일로 바로 보내거나, 홈페이지 1:1 채팅과 시험별 커뮤니티를
            이용해 남길 수 있습니다.
          </p>

          <section className="mt-8 rounded-[var(--radius-cards)] border border-mist bg-paper px-5 py-6">
            <h2 className="font-display text-subheading font-semibold text-ink">
              이메일 문의 (비로그인 가능)
            </h2>
            <p className="mt-2 font-display text-body-sm leading-relaxed text-smoke">
              회신받을 이메일 주소와 함께 관련 시험명·연도·문항 번호 또는 페이지
              주소를 적어 보내 주시면 더 빠르게 확인하고 안내해 드립니다.
            </p>
            <p className="mt-4 font-display text-[15px] font-semibold text-ink">
              <a
                href={`mailto:${PUBLISHER_CONTACT_EMAIL}?subject=${encodeURIComponent(
                  "[봄기출] 문의",
                )}`}
                className="text-carbon underline underline-offset-4 hover:text-ink"
              >
                {PUBLISHER_CONTACT_EMAIL}
              </a>
            </p>
          </section>

          <section className="mt-5 rounded-2xl border border-[#007aff]/20 bg-[#007aff]/5 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">운영자에게 1:1 채팅 문의</h2>
            <p className="my-3 font-display text-body-sm leading-relaxed text-smoke">
              홈페이지 계정으로 로그인해 계시면 계정·학습권 연동·개인정보·저작권
              관련 문의를 비공개 1:1 채팅으로도 주고받을 수 있습니다. 비밀번호나
              결제 수단 정보는 보내지 마세요.
            </p>
            {!user || !user.usernameSet ? (
              <Link className={button} href={user ? `/onboarding?next=${next}` : `/login?next=${next}`}>
                {user ? "아이디 설정하고 1:1 채팅 열기" : "로그인하고 1:1 채팅 열기"}
              </Link>
            ) : user.isAdmin ? (
              <a href={`/contact?exam=${scope}&chat=1`} className={button}>받은 채팅 확인하기</a>
            ) : support ? <ContactButton profile={support} className={button} /> :
              <p role="status" className="font-display text-body-sm text-smoke">지금은 운영자 채팅을 열 수 없습니다. 위 이메일로 보내 주세요.</p>}
          </section>

          <section className="mt-5 rounded-2xl border border-[#8196b2]/30 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">
              {hasExplicitExam ? `${communityScopeLabel(scope)} 커뮤니티` : "시험별 커뮤니티 오류 제보·질문"}
            </h2>
            <p className="my-3 font-display text-body-sm leading-relaxed text-smoke">
              공부하다 궁금한 점이나 기출 해설 오류는 해당 시험 게시판에 공개로
              남길 수도 있습니다. 과목·연도·문항 번호를 함께 적어 주시면 확인에
              도움이 되며, 공개 글이므로 개인정보는 적지 마세요.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {hasExplicitExam ? (
                <>
                  <Link className={button} href={communityBaseHref(scope) + "/write"}>공개 글쓰기</Link>
                  <Link className="font-display text-body-sm text-carbon underline underline-offset-4" href={faqBaseHref(scope)}>이용 안내</Link>
                </>
              ) : (
                <>
                  <Link className={button} href="/#exam-selection">전체 시험에서 선택하기</Link>
                  <Link className="font-display text-body-sm text-carbon underline underline-offset-4" href="/faq">이용 안내</Link>
                </>
              )}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="mb-3 font-display text-subheading font-semibold text-ink">
              접수하는 문의 항목
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 font-display text-body-sm leading-relaxed text-smoke">
              <li>기출 해설·개념 정리·패턴 기본서 오류 제보 및 정정 요청</li>
              <li>출처 누락, 저작권 및 게시물 권리 침해에 관한 확인 및 삭제 요청</li>
              <li>홈페이지·PC Pro·모바일 앱 이용 중 발생한 장애나 계정·학습권 문의</li>
              <li>개인정보 열람·정정·삭제 등 이용자 권리 행사 요청</li>
              <li>광고·제휴 및 서비스 운영 관련 일반 문의</li>
            </ul>
            <p className="mt-3 font-display text-body-sm leading-relaxed text-smoke">
              콘텐츠 수정이나 권리 관련 삭제 요청 시에는 해당 페이지 주소(URL)와
              원자료·권리 관계를 확인할 수 있는 근거를 함께 보내 주세요. 문의에
              필요한 범위를 넘는 주민등록번호·계좌번호·결제 비밀번호 등 민감한
              정보는 보내지 마세요.
            </p>
          </section>

          <section className="mt-10">
            <h2 className="mb-3 font-display text-subheading font-semibold text-ink">
              운영 정보
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 font-display text-body-sm leading-relaxed text-smoke">
              <li>상호: {PUBLISHER_LEGAL_NAME}</li>
              <li>대표자(개인정보 보호책임자): {PUBLISHER_REPRESENTATIVE}</li>
              <li>사업자등록번호: {PUBLISHER_BUSINESS_NUMBER}</li>
              <li>사업장 주소: {PUBLISHER_ADDRESS}</li>
              <li>
                이메일:{" "}
                <a
                  href={`mailto:${PUBLISHER_CONTACT_EMAIL}`}
                  className="underline underline-offset-2 hover:text-ink"
                >
                  {PUBLISHER_CONTACT_EMAIL}
                </a>
              </li>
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
