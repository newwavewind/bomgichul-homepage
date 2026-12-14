/**
 * 홈페이지 「Apple로 로그인」 스위치(2026-12-14).
 *
 * `NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN=on` 하나로 두 가지를 함께 켠다.
 *  1. 로그인 화면의 「Apple로 로그인」 단추(GoogleAuthCard)
 *  2. 앱에서 Apple 로만 로그인한 계정에 PC Pro 를 잇는 것(api/pc-access/app-login 의 apple_only 거절 해제)
 * 따로 두면 2만 켜진 채 배포될 수 있다 — 그러면 Apple 계정에 묶인 Pro 를 PC 에서 열 길이 없다.
 * 켜는 순서: Supabase Auth → Providers → Apple 에 웹 Services ID·Secret Key 넣기 → 이 변수를 on → 배포.
 * 빌드 때 글자로 박힌다(NEXT_PUBLIC_). 값을 바꾸면 다시 빌드·배포해야 한다.
 */
export function webAppleLoginEnabled(): boolean {
  return process.env.NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN === "on";
}

/** 화면 문구용 로그인 수단 이름. 예: 「Apple·Google·카카오」 */
export function loginProviderList(): string {
  return webAppleLoginEnabled() ? "Apple·Google·카카오" : "Google·카카오";
}

/** 문장 안에서 고르는 꼴. 예: 「Apple, Google 또는 카카오」 */
export function loginProviderChoice(): string {
  return webAppleLoginEnabled() ? "Apple, Google 또는 카카오" : "Google 또는 카카오";
}

/** Supabase app_metadata.provider → 화면 이름 */
export function loginProviderLabel(provider: unknown): string | null {
  switch (provider) {
    case "google":
      return "Google";
    case "kakao":
      return "카카오";
    case "apple":
      return "Apple";
    default:
      return null;
  }
}

/** Apple 「나의 이메일 가리기」로 받은 중계 주소. 사람이 알아볼 이름이 아니라 화면에 쓰지 않는다. */
export function isApplePrivateRelayEmail(email: unknown): boolean {
  return typeof email === "string" && /@privaterelay\.appleid\.com$/i.test(email.trim());
}
