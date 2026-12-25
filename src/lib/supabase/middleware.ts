import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { allowOpenAdminWithoutAuth } from "@/lib/dev-preview-auth";

const USERNAME_OK_COOKIE = "bom_un_ok";

const USERNAME_SKIP_PREFIXES = [
  "/onboarding",
  "/api",
  "/auth",
  "/login",
  "/_next",
  "/brand",
  "/favicon",
  "/icon",
  "/apple-icon",
  "/robots",
  "/sitemap",
];

function shouldSkipUsernameGate(pathname: string) {
  return USERNAME_SKIP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function hasSupabaseAuthCookie(cookies: { name: string }[]) {
  return cookies.some(
    (c) =>
      c.name.includes("auth-token") ||
      (c.name.startsWith("sb-") && (c.name.includes("token") || c.name.includes("auth")))
  );
}

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  const pathname = request.nextUrl.pathname;

  // 로컬/Cursor 미리보기: 관리자 화면은 로그인 없이 바로 연다
  if (pathname.startsWith("/admin") && allowOpenAdminWithoutAuth(request)) {
    return NextResponse.next({ request });
  }

  const allCookies = request.cookies.getAll();
  const hasAuth = hasSupabaseAuthCookie(allCookies);

  // 인증 쿠키가 없으면 외부 네트워크 통신 없이 즉시 통과
  if (!hasAuth) {
    if (pathname.startsWith("/admin")) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      redirectUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(redirectUrl);
    }
    return NextResponse.next({ request });
  }

  const { url, key } = getSupabaseEnv();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const isAdminPath = pathname.startsWith("/admin");
  let userId: string | null = null;

  // 일반 페이지에서는 로컬 JWT 클레임 검증(getClaims)으로 외부 Auth 왕복을 절약한다.
  // 만료됐거나 관리자 경로면 getUser()로 서버 검증 및 토큰 갱신을 수행한다.
  if (!isAdminPath) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    const exp = typeof claimsData?.claims?.exp === "number" ? claimsData.claims.exp : 0;
    if (typeof sub === "string" && exp * 1000 > Date.now() + 60_000) {
      userId = sub;
    }
  }

  if (!userId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  }

  const cachedUsernameOk = request.cookies.get(USERNAME_OK_COOKIE)?.value === userId;

  if (userId && !shouldSkipUsernameGate(pathname) && !cachedUsernameOk) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username_set")
      .eq("id", userId)
      .maybeSingle();

    if (!profile?.username_set) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/onboarding";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }

    supabaseResponse.cookies.set(USERNAME_OK_COOKIE, userId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }

  if (userId && pathname === "/onboarding") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username_set")
      .eq("id", userId)
      .maybeSingle();

    if (profile?.username_set) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/";
      redirectUrl.search = "";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      redirectResponse.cookies.set(USERNAME_OK_COOKIE, userId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
      });
      return redirectResponse;
    }
  }

  if (isAdminPath) {
    if (!userId) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      redirectUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(redirectUrl);
    }

    const { data: adminRow } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!adminRow) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}
