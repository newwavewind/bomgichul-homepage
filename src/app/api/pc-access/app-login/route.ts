import { createAdminClient } from '@/lib/supabase/admin';
import { appLoginSubject, platformInOffer } from '@/lib/pc-access/catalog';
import { webAppleLoginEnabled } from '@/lib/auth-providers';
import { pcJson } from '@/lib/pc-access/session';
import { isStoreProof, pcTesterAllowed, storeVerificationConfigured, unverifiedIfRejected, verifyStorePurchase } from '@/lib/pc-access/store';

/**
 * 앱에서 구매·「구매 복원」 뒤 사용자가 「이 계정에 연결」을 고르면, 앱이 그 로그인 계정의 토큰과 스토어 영수증을 보낸다.
 * (앱은 자동으로 부르지 않는다. 한 번 연결한 구매는 다른 계정으로 옮길 수 없다 — 아래 409.)
 * 영수증을 여기서 스토어에 다시 확인하고, 맞으면 같은 계정(user_id)으로 PC Pro 기록(police_pc_purchases)을 남긴다.
 * 그러면 홈페이지에 같은 계정으로 로그인만 해도 Pro 가 열린다(QR 없이). QR 흐름(mobile·web)은 그대로 둔다.
 *
 * - 계정은 앱이 보낸 Supabase 접속 토큰을 서버에서 확인해 정한다(본문의 user id 는 믿지 않는다).
 * - 테스트·샌드박스 구매는 QR 과 같은 규칙: iOS 이고 시험용 계정(BOMGICHUL_PC_TEST_EMAIL_SHA256)일 때만 24시간.
 * - 이미 다른 계정에 연결된 구매는 빼앗지 않는다(409).
 * - 모든 앱(PC_SUBJECTS 의 번들)을 받는다. 경찰·공인중개사 앱은 productId 만, 다른 앱은 bundle·subjectId·productId 를 보낸다.
 * - Apple 로만 로그인한 계정은 홈페이지 Apple 로그인 스위치(NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN=on)가 켜졌을 때만 받는다.
 * - 이 결과로 앱의 잠금은 바뀌지 않는다(앱은 응답을 화면 안내에만 쓴다).
 */
function cors(request: Request): Record<string, string> | null {
  const origin = request.headers.get('origin');
  const allowed = origin === 'capacitor://localhost' || origin === 'https://localhost' ||
    (process.env.NODE_ENV === 'development' && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin || ''));
  if (origin && !allowed) return null;
  return origin ? {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization', Vary: 'Origin',
  } : {};
}

export function OPTIONS(request: Request) {
  const headers = cors(request);
  return new Response(null, { status: headers ? 204 : 403, headers: headers ?? undefined });
}

export async function POST(request: Request) {
  const headers = cors(request);
  if (!headers) return pcJson({ error: '봄기출 앱에서 연결해 주세요.' }, 403);
  const respond = (data: unknown, status = 200) => pcJson(data, status, headers);
  try {
    if (!request.headers.get('content-type')?.includes('application/json')) return respond({ error: '잘못된 요청이에요.', reason: 'bad_request' }, 415);
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    if (!token || token.length > 4096) return respond({ error: '앱에서 로그인한 뒤 다시 시도해 주세요.', reason: 'login_required' }, 401);
    const body = await request.json().catch(() => null);
    const subject = body && typeof body === 'object' ? appLoginSubject(body) : undefined;
    if (!subject) return respond({ error: '이 과목은 로그인 연결 대상이 아니에요.', reason: 'not_linkable' }, 400);
    const { platform, proof } = body;
    if ((platform !== 'ios' && platform !== 'android') || !platformInOffer(subject, platform) || !isStoreProof(platform, proof)) {
      return respond({ error: '유효한 스토어 구매 내역을 찾지 못했어요.', reason: 'invalid_proof' }, 400);
    }
    if (!storeVerificationConfigured(platform)) return respond({ error: '이 스토어의 구매 연동을 준비 중이에요.', reason: 'store_unavailable' }, 503);

    const admin = createAdminClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return respond({ error: '앱에서 다시 로그인해 주세요.', reason: 'login_required' }, 401);
    const user = auth.user;
    // 홈페이지 Apple 로그인이 꺼져 있으면 Apple 로만 로그인한 계정에 묶지 않는다 — PC 에서 그 계정으로 들어올 수 없다
    const providers = new Set([
      ...(user.identities ?? []).map(identity => identity.provider),
      ...((user.app_metadata?.providers as string[] | undefined) ?? []),
      user.app_metadata?.provider as string | undefined,
    ].filter(Boolean));
    const webLoginProviders = webAppleLoginEnabled() ? ['google', 'kakao', 'apple'] : ['google', 'kakao'];
    if (!webLoginProviders.some(provider => providers.has(provider))) {
      return respond({ error: 'Apple로만 로그인한 계정에는 PC 이용권을 연결하지 않아요. Google·카카오 계정으로 연결하거나 홈페이지의 QR 연결을 써 주세요.', reason: 'apple_only' }, 409);
    }

    // 사용자마다 호출 수를 줄인다(스토어 확인을 마구 부르지 못하게) — 10분에 10번
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count: recent, error: countError } = await admin.from('bomgichul_pc_link_attempts')
      .select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).gte('at', since);
    if (countError) throw countError;
    if ((recent ?? 0) >= 10) return respond({ error: '연결 요청이 많아요. 잠시 뒤에 다시 시도해 주세요.', reason: 'rate_limited' }, 429);
    const { error: attemptError } = await admin.from('bomgichul_pc_link_attempts').insert({ user_id: user.id });
    if (attemptError) throw attemptError;

    // Play 가 토큰을 400 으로 물리치면 서버 오류(503)가 아니라 「확인하지 못했어요」(422)로 답한다.
    let verified = await verifyStorePurchase(platform, proof, subject).catch(unverifiedIfRejected);
    if (!verified && platform === 'ios' && pcTesterAllowed(user)) verified = await verifyStorePurchase(platform, proof, subject, 'sandbox');
    if (!verified) {
      // 이 계정에 있던 같은 영수증 기록이 취소(환불)된 것이면 따로 알린다
      const { data: revoked } = await admin.from('police_pc_purchases').select('purchase_key')
        .eq('user_id', user.id).eq('subject', subject).eq('proof', proof).not('revoked_at', 'is', null).limit(1);
      if (revoked?.length) return respond({ error: '이 구매는 취소(환불)된 것으로 확인돼요. PC 이용권을 연결할 수 없어요.', reason: 'revoked' }, 409);
      return respond({ error: '이 과목의 유효한 결제를 확인하지 못했어요.', reason: 'not_verified' }, 422);
    }

    const environment = 'environment' in verified ? verified.environment : 'production';
    const testDeadline = environment === 'sandbox' ? new Date(Date.now() + 24 * 3600 * 1000).toISOString() : null;
    const { error: insertError } = await admin.from('police_pc_purchases').upsert({
      purchase_key: verified.key, user_id: user.id, subject, platform, proof: verified.proof,
      purchase_environment: environment, test_expires_at: testDeadline,
    }, { onConflict: 'purchase_key', ignoreDuplicates: true });
    if (insertError) throw insertError;
    const { data: linked, error: readError } = await admin.from('police_pc_purchases')
      .select('user_id,subject,purchase_environment').eq('purchase_key', verified.key).maybeSingle();
    if (readError) throw readError;
    if (!linked || linked.user_id !== user.id || linked.subject !== subject || linked.purchase_environment !== environment) {
      return respond({ error: '이 구매는 다른 봄기출 계정에 연결돼 있어요. 그 계정으로 홈페이지에 로그인하거나 QR 연결을 써 주세요.', reason: 'other_account' }, 409);
    }
    // 이미 이 계정에 있던 기록이면 다시 확인한 때로 새로 고친다(환불 취소 뒤 되살리기 포함 — QR 의 finish 와 같다)
    const { error: updateError } = await admin.from('police_pc_purchases')
      .update({ checked_at: new Date().toISOString(), revoked_at: null, proof: verified.proof, test_expires_at: testDeadline })
      .eq('purchase_key', verified.key).eq('user_id', user.id);
    if (updateError) throw updateError;
    return respond({ status: 'linked', subject });
  } catch {
    return respond({ error: '구매 확인 서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.', reason: 'server_error' }, 503);
  }
}
