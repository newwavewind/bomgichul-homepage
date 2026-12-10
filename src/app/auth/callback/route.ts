import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { getKakaoProfileNickname } from "@/lib/kakao-profile";
import { loginErrorQuery, loginErrorReason } from "@/lib/auth-login-error";

function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

function readNextFromRequest(request: NextRequest) {
  const fromQuery = request.nextUrl.searchParams.get("next");
  if (fromQuery) return safeNextPath(fromQuery);

  const fromCookie = request.cookies.get("auth_next")?.value;
  if (fromCookie) {
    try {
      return safeNextPath(decodeURIComponent(fromCookie));
    } catch {
      // fall through
    }
  }

  return "/";
}

export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  const oauthErrorDescription =
    request.nextUrl.searchParams.get("error_description");
  const next = readNextFromRequest(request);

  // 오류 원문(영어)은 넘기지 않고 정해진 코드만 넘긴다. 화면 글은 로그인 화면이 코드로 고른다.
  if (oauthError) {
    const reason = loginErrorReason(oauthError, oauthErrorDescription);
    return NextResponse.redirect(`${origin}/login?${loginErrorQuery(reason)}`);
  }

  if (code) {
    const { url, key } = getSupabaseEnv();

    // 세션 쿠키를 redirect 응답에 직접 붙여야 로그인 상태가 유지됩니다.
    // cookies()만 쓰면 Route Handler redirect에서 쿠키가 누락될 수 있습니다.
    const response = NextResponse.redirect(`${origin}${next}`);

    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    });

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      if (
        data.user?.app_metadata?.provider === "kakao" &&
        data.session?.provider_token
      ) {
        const kakaoNickname = await getKakaoProfileNickname(
          data.session.provider_token,
        );

        if (kakaoNickname) {
          const admin = createAdminClient();
          await admin.auth.admin.updateUserById(data.user.id, {
            user_metadata: {
              ...data.user.user_metadata,
              kakao_profile_nickname: kakaoNickname,
            },
          });
        }
      }

      // 로그인 성공 당일의 활동 점수를 즉시 반영합니다.
      await supabase.rpc("record_daily_login");
      response.cookies.set("auth_next", "", { path: "/", maxAge: 0 });
      // 아이디 미설정 시 middleware가 /onboarding으로 보냅니다.
      return response;
    }

    const reason = loginErrorReason(null, error.message);
    return NextResponse.redirect(`${origin}/login?${loginErrorQuery(reason)}`);
  }

  return NextResponse.redirect(`${origin}/login?${loginErrorQuery("failed")}`);
}
