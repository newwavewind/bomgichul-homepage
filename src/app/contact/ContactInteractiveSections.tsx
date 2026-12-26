"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMe } from "@/lib/client-session";
import {
  communityBaseHref,
  communityScopeLabel,
  faqBaseHref,
  isValidCommunityScope,
} from "@/lib/exam-track/community";
import { isPublicCommunityScopeVisible } from "@/lib/public-exam-visibility";
import { ContactButton } from "./ContactButton";

type SupportProfile = { id: string; nickname: string; avatar_url: string | null };

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0665dc] px-5 text-sm font-semibold text-white hover:bg-[#0058c7]";

export function ContactInteractiveSections() {
  const searchParams = useSearchParams();
  const exam = searchParams.get("exam") ?? undefined;
  const hasExplicitExam =
    isValidCommunityScope(exam) && isPublicCommunityScopeVisible(exam);
  const scope = hasExplicitExam ? exam : "real_estate";
  const next = encodeURIComponent(hasExplicitExam ? `/contact?exam=${scope}` : "/contact");

  const { pending, user } = useMe();
  const [support, setSupport] = useState<SupportProfile | null | undefined>(undefined);

  useEffect(() => {
    if (!user?.usernameSet || user.isAdmin) return;
    let alive = true;
    void fetch("/api/support-contact")
      .then((res) => (res.ok ? res.json() : { profile: null }))
      .then((json: { profile?: SupportProfile | null }) => {
        if (alive) setSupport(json.profile ?? null);
      })
      .catch(() => {
        if (alive) setSupport(null);
      });
    return () => {
      alive = false;
    };
  }, [user?.isAdmin, user?.usernameSet]);

  return (
    <>
      <section className="mt-5 rounded-2xl border border-[#007aff]/20 bg-[#007aff]/5 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">운영자에게 1:1 채팅 문의</h2>
        <p className="my-3 font-display text-body-sm leading-relaxed text-smoke">
          홈페이지 계정으로 로그인해 계시면 계정·학습권 연동·개인정보·저작권
          관련 문의를 비공개 1:1 채팅으로도 주고받을 수 있습니다. 비밀번호나
          결제 수단 정보는 보내지 마세요.
        </p>
        {pending ? (
          <Link className={buttonClass} href={`/login?next=${next}`}>
            로그인하고 1:1 채팅 열기
          </Link>
        ) : !user || !user.usernameSet ? (
          <Link
            className={buttonClass}
            href={user ? `/onboarding?next=${next}` : `/login?next=${next}`}
          >
            {user ? "아이디 설정하고 1:1 채팅 열기" : "로그인하고 1:1 채팅 열기"}
          </Link>
        ) : user.isAdmin ? (
          <a href={`/contact?exam=${scope}&chat=1`} className={buttonClass}>
            받은 채팅 확인하기
          </a>
        ) : support === undefined ? (
          <span className="inline-flex min-h-11 items-center font-display text-body-sm text-smoke">
            운영자 채팅을 준비하고 있어요…
          </span>
        ) : support ? (
          <ContactButton profile={support} className={buttonClass} />
        ) : (
          <p role="status" className="font-display text-body-sm text-smoke">
            지금은 운영자 채팅을 열 수 없습니다. 위 이메일로 보내 주세요.
          </p>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-[#8196b2]/30 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">
          {hasExplicitExam
            ? `${communityScopeLabel(scope)} 커뮤니티`
            : "시험별 커뮤니티 오류 제보·질문"}
        </h2>
        <p className="my-3 font-display text-body-sm leading-relaxed text-smoke">
          공부하다 궁금한 점이나 기출 해설 오류는 해당 시험 게시판에 공개로
          남길 수도 있습니다. 과목·연도·문항 번호를 함께 적어 주시면 확인에
          도움이 되며, 공개 글이므로 개인정보는 적지 마세요.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          {hasExplicitExam ? (
            <>
              <Link className={buttonClass} href={communityBaseHref(scope) + "/write"}>
                공개 글쓰기
              </Link>
              <Link
                className="font-display text-body-sm text-carbon underline underline-offset-4"
                href={faqBaseHref(scope)}
              >
                이용 안내
              </Link>
            </>
          ) : (
            <>
              <Link className={buttonClass} href="/#exam-selection">
                전체 시험에서 선택하기
              </Link>
              <Link
                className="font-display text-body-sm text-carbon underline underline-offset-4"
                href="/faq"
              >
                이용 안내
              </Link>
            </>
          )}
        </div>
      </section>
    </>
  );
}
