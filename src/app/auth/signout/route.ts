import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}/`, { status: 303 });
}

/**
 * 주소만 열어서는 로그아웃되지 않게 한다. 다른 사이트가 그림·링크 하나로
 * 방문자를 로그아웃시킬 수 있었기 때문이다. 화면의 로그아웃 단추(HeaderNav)는
 * form method="post" 로 POST 를 부른다. GET 은 로그인 상태를 그대로 두고 첫 화면으로 보낸다.
 */
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}/`, { status: 303 });
}
