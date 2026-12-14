/**
 * 로그인 실패를 정해진 코드로만 주고받는다.
 *
 * 콜백이 Supabase 영어 오류 원문을 /login?message=… 로 넘기면 그 글이 화면에 그대로 보였고,
 * 바깥에서 아무 글이나 message 에 넣어 로그인 화면에 띄울 수도 있었다. 이제 콜백은
 * `reason` 에 아래 코드 하나만 싣고, 로그인 화면은 코드를 한국어 안내로 바꿔 보인다.
 * 모르는 코드는 일반 안내로 보인다.
 */
export const LOGIN_ERROR_REASONS = ["browser", "cancelled", "failed"] as const;
export type LoginErrorReason = (typeof LOGIN_ERROR_REASONS)[number];

/** 다른 브라우저·기기에서 콜백이 열려 PKCE 저장값이 없을 때 Supabase 가 내는 글 */
const BROWSER_MISMATCH =
  /code[ _]verifier|pkce|flow[ _]state|code[ _]challenge/i;

/**
 * 콜백에서 받은 오류를 코드로 바꾼다.
 * @param oauthError 제공자가 넘긴 error 값(예: access_denied)
 * @param detail Supabase 오류 글이나 error_description
 */
export function loginErrorReason(
  oauthError: string | null | undefined,
  detail: string | null | undefined,
): LoginErrorReason {
  if (oauthError === "access_denied") return "cancelled";
  const text = `${oauthError ?? ""} ${detail ?? ""}`;
  // Apple 은 사용자가 창을 닫으면 user_cancelled_authorize 를 낸다(Supabase 가 설명 글에 실어 넘긴다).
  if (/user_cancelled_authorize/i.test(text)) return "cancelled";
  if (BROWSER_MISMATCH.test(text)) return "browser";
  return "failed";
}

/** /login 에 붙이는 검색 문자열(앞의 ? 빼고) */
export function loginErrorQuery(reason: LoginErrorReason): string {
  return `error=auth&reason=${reason}`;
}

/** 로그인 화면에 보일 한국어 안내. 정해진 코드가 아니면 일반 안내를 낸다. */
export function loginErrorText(
  reason: string | null | undefined,
  isSignup: boolean,
): string {
  switch (reason) {
    case "browser":
      return "로그인을 시작한 브라우저와 다른 곳에서 열렸어요. 이 브라우저에서 다시 로그인해 주세요.";
    case "cancelled":
      return isSignup
        ? "회원가입을 취소했어요. 다시 하려면 아래 단추를 눌러 주세요."
        : "로그인을 취소했어요. 다시 하려면 아래 단추를 눌러 주세요.";
    default:
      return isSignup
        ? "회원가입에 실패했습니다. 다시 시도해주세요."
        : "로그인에 실패했습니다. 다시 시도해주세요.";
  }
}
