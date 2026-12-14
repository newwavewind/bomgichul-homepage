"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FeatureCard, TintedAccentCard } from "@/components/ui/Card";
import { PrimaryButton, OutlineButton } from "@/components/ui/Button";
import { EyebrowLabel, SectionHeading } from "@/components/ui/Typography";
import { SITE_IDENTITY } from "@/lib/constants";
import { loginErrorReason, loginErrorText } from "@/lib/auth-login-error";
import {
  loginProviderChoice,
  loginProviderLabel,
  loginProviderList,
  webAppleLoginEnabled,
} from "@/lib/auth-providers";

type OAuthProvider = "google" | "kakao" | "apple";

function GoogleIcon() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function KakaoIcon() {
  return (
    <svg
      aria-hidden
      width="21"
      height="21"
      viewBox="0 0 24 24"
      className="fill-current"
    >
      <path d="M12 3C6.48 3 2 6.58 2 11c0 2.82 1.82 5.3 4.57 6.72l-.94 3.46a.55.55 0 0 0 .82.61l4.12-2.73c.47.05.95.08 1.43.08 5.52 0 10-3.58 10-8.14S17.52 3 12 3Z" />
    </svg>
  );
}

/** Apple 로고(단색). Apple 디자인 지침대로 단추 글자색과 같은 색으로 칠한다. */
function AppleIcon() {
  return (
    <svg
      aria-hidden
      width="18"
      height="18"
      viewBox="0 0 24 24"
      className="-mt-0.5 fill-current"
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function readAuthNext(defaultNext: string) {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("next");
  if (fromQuery?.startsWith("/") && !fromQuery.startsWith("//")) {
    return fromQuery;
  }

  const match = document.cookie.match(/(?:^|;\s*)auth_next=([^;]+)/);
  if (match?.[1]) {
    try {
      const value = decodeURIComponent(match[1]);
      if (value.startsWith("/") && !value.startsWith("//")) return value;
    } catch {
      // ignore
    }
  }

  return defaultNext;
}

const PREVIEW_EMAIL_KEY = "bomgichul_preview_login_email";

const buttonClassName = `
    inline-flex w-full items-center justify-center gap-2
    rounded-[var(--radius-buttons)] border border-mist/80
    bg-paper px-7 py-2.5 font-display text-body-sm font-medium text-ink
    shadow-[var(--shadow-button)]
    transition-colors hover:bg-snow
    disabled:cursor-not-allowed disabled:opacity-50
  `;

export function GoogleAuthCard({
  mode,
  previewLogin = false,
}: {
  mode: "login" | "signup";
  /** 서버가 host 로 판별 — JS/HMR 이 죽어도 미리보기 폼이 보이게 */
  previewLogin?: boolean;
}) {
  const isSignup = mode === "signup";
  const [loadingProvider, setLoadingProvider] = useState<OAuthProvider | null>(
    null,
  );
  const showApple = webAppleLoginEnabled();
  const [message, setMessage] = useState<string | null>(null);
  const [previewEmail, setPreviewEmail] = useState("");
  const [nextPath, setNextPath] = useState(isSignup ? "/onboarding" : "/");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      // 주소의 message 는 읽지 않는다. 정해진 reason 코드만 한국어 안내로 바꿔 보인다.
      if (params.get("error") === "auth") {
        setMessage(loginErrorText(params.get("reason"), isSignup));
      }

      setNextPath(readAuthNext(isSignup ? "/onboarding" : "/"));
      if (previewLogin) {
        try {
          const saved = window.localStorage.getItem(PREVIEW_EMAIL_KEY);
          if (saved) setPreviewEmail(saved);
        } catch {
          // Preview works without browser storage.
        }
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isSignup, previewLogin]);

  const handleOAuth = async (provider: OAuthProvider) => {
    setLoadingProvider(provider);
    setMessage(null);

    try {
      const supabase = createClient();
      const next = readAuthNext(isSignup ? "/onboarding" : "/");

      document.cookie = `auth_next=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`;

      const redirectTo = `${window.location.origin}/auth/callback`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          ...(provider === "google"
            ? { queryParams: { prompt: "select_account" } }
            : {}),
        },
      });

      if (error) {
        setMessage(loginErrorText(loginErrorReason(null, error.message), isSignup));
        setLoadingProvider(null);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
        return;
      }

      setMessage(
        `${loginProviderLabel(provider)} 로그인 URL을 받지 못했습니다. 잠시 후 다시 시도해주세요.`,
      );
      setLoadingProvider(null);
    } catch (err) {
      const detail = err instanceof Error ? err.message : null;
      setMessage(loginErrorText(loginErrorReason(null, detail), isSignup));
      setLoadingProvider(null);
    }
  };

  // Apple 디자인 지침: 밝은 화면엔 검은 단추·흰 로고, 어두운 화면엔 흰 단추·검은 로고. 다른 단추와 같은 크기.
  const appleButton = (
    <button
      type="button"
      onClick={() => handleOAuth("apple")}
      disabled={loadingProvider !== null}
      lang="ko"
      className={`${buttonClassName} !border-[#000] !bg-[#000] !font-semibold !text-[#fff] hover:!bg-[#1d1d1f] dark:!border-[#fff] dark:!bg-[#fff] dark:!text-[#000] dark:hover:!bg-[#f2f2f7]`}
    >
      <AppleIcon />
      {loadingProvider === "apple" ? "Apple로 이동 중..." : "Apple로 로그인"}
    </button>
  );

  return (
    <div className="px-4 py-12 md:py-16">
      <div className="mx-auto max-w-md">
        <FeatureCard tint="paper" className="border border-mist/60">
          <div className="mb-8 text-center">
            <EyebrowLabel className="mb-2">{SITE_IDENTITY}</EyebrowLabel>
            <SectionHeading as="h1" className="text-heading-sm">
              무료로 시작하기
            </SectionHeading>
            <p className="mt-3 font-display text-body-sm text-smoke">
              홈페이지 기능은 전부 무료입니다. {loginProviderChoice()} 계정으로
              로그인하면 결제 없이 바로 쓸 수 있어요.
            </p>
          </div>

          <ul className="mb-6 grid gap-2 rounded-2xl bg-surface p-4 font-display text-body-sm text-ink">
            <li>✓ 웹 기능 전부 무료 · 구독·결제 없음</li>
            <li>✓ 해설·오답노트·북마크·복습·모의고사</li>
            <li>✓ 복습 PDF 다운로드</li>
            <li>✓ 기기마다 이어서 학습 · {loginProviderList()} 계정으로 시작</li>
          </ul>

          {message && (
            <TintedAccentCard className="mb-5 !p-3">
              <p className="font-display text-body-sm text-ink">{message}</p>
            </TintedAccentCard>
          )}

          {previewLogin ? (
            <div className="space-y-3">
              <form
                action="/api/dev/preview-login"
                method="post"
                className="space-y-3"
                onSubmit={() => {
                  try {
                    if (previewEmail) {
                      window.localStorage.setItem(
                        PREVIEW_EMAIL_KEY,
                        previewEmail,
                      );
                    }
                  } catch {
                    // ignore
                  }
                }}
              >
                <div className="rounded-2xl border border-dashed border-carbon/40 bg-surface/80 p-4">
                  <p className="font-display text-[12px] font-semibold text-ink">
                    Cursor 미리보기용 로그인
                  </p>
                  <p className="mt-1 font-display text-[12px] leading-relaxed text-smoke">
                    미리보기에서는 OAuth 창이 막힐 수 있어요. 평소 쓰는 로그인
                    이메일을 넣고 아래 버튼을 누르면 바로 로그인됩니다.
                  </p>
                  <label className="mt-3 block">
                    <span className="sr-only">미리보기 로그인 이메일</span>
                    <input
                      type="email"
                      name="email"
                      required
                      autoComplete="username"
                      value={previewEmail}
                      onChange={(e) => setPreviewEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full rounded-full border border-mist bg-paper px-4 py-2.5 font-display text-body-sm text-ink outline-none focus:border-carbon"
                    />
                  </label>
                  <input type="hidden" name="next" value={nextPath} />
                </div>
                <button type="submit" className={buttonClassName}>
                  <GoogleIcon />
                  미리보기로 로그인
                </button>
              </form>
              <div className="flex items-center gap-3 py-1" aria-hidden="true">
                <span className="h-px flex-1 bg-mist" />
                <span className="font-display text-[11px] text-smoke">
                  또는
                </span>
                <span className="h-px flex-1 bg-mist" />
              </div>
              <button
                type="button"
                onClick={() => handleOAuth("kakao")}
                disabled={loadingProvider !== null}
                className={`${buttonClassName} !border-[#FEE500] !bg-[#FEE500] !font-semibold !text-[#191919] hover:!bg-[#f5dc00]`}
              >
                <KakaoIcon />
                {loadingProvider === "kakao"
                  ? "카카오로 이동 중..."
                  : "카카오로 계속하기"}
              </button>
              {showApple && appleButton}
            </div>
          ) : (
            <div className="space-y-3">
              <PrimaryButton
                onClick={() => handleOAuth("google")}
                disabled={loadingProvider !== null}
                className="w-full !bg-paper !text-ink border border-mist/80 hover:!bg-snow"
              >
                <GoogleIcon />
                {loadingProvider === "google"
                  ? "Google로 이동 중..."
                  : "Google로 계속하기"}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => handleOAuth("kakao")}
                disabled={loadingProvider !== null}
                className={`${buttonClassName} !border-[#FEE500] !bg-[#FEE500] !font-semibold !text-[#191919] hover:!bg-[#f5dc00]`}
              >
                <KakaoIcon />
                {loadingProvider === "kakao"
                  ? "카카오로 이동 중..."
                  : "카카오로 계속하기"}
              </button>
              {showApple && appleButton}
            </div>
          )}

          <p className="mt-5 text-center font-display text-[12px] leading-relaxed text-smoke">
            {previewLogin
              ? `배포 사이트에서는 ${loginProviderList()} 로그인을 모두 사용할 수 있습니다.`
              : "가입·로그인은 같은 버튼입니다. 홈페이지 기능은 전부 무료이며 결제가 없습니다."}
          </p>

          <div className="mt-6 text-center">
            <OutlineButton href="/">← 홈으로</OutlineButton>
          </div>
        </FeatureCard>
      </div>
    </div>
  );
}
