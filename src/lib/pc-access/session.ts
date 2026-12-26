import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { pcTesterAllowed } from './store';
import { isApplePrivateRelayEmail, loginProviderLabel } from '@/lib/auth-providers';

export const getPcViewer = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore.getAll().some(
    (c) =>
      c.name.includes('auth-token') ||
      (c.name.startsWith('sb-') && (c.name.includes('token') || c.name.includes('auth'))),
  );
  if (!hasAuthCookie) return null;

  const auth = (await createClient()).auth;
  const { data: { user } } = await auth.getUser();
  if (!user) return null;
  const { data } = await auth.getClaims();
  const sessionId = data?.claims.session_id;
  if (data?.claims.sub !== user.id || typeof sessionId !== 'string') return null;

  const provider = user.app_metadata?.provider;
  const label = loginProviderLabel(provider) || '봄기출';
  // Apple 「이메일 가리기」 중계 주소의 앞부분은 아무 글자라 본인이 알아보지 못한다 — 이름이나 id 끝자리를 쓴다
  const email = isApplePrivateRelayEmail(user.email) ? '' : user.email;
  const raw = email?.split('@')[0] || user.user_metadata?.full_name || user.user_metadata?.name;
  const alias = typeof raw === 'string' ? Array.from(raw.trim())[0] : '';
  return { id: user.id, sessionId, beta: pcTesterAllowed(user), label: `${label} · ${alias ? `${alias}○○` : user.id.slice(-4)} 계정` };
});

export const validQrToken = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(value);

export function pcJson(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
}
