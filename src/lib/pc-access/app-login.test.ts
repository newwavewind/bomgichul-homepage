import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

// 가짜 Supabase(관리자) — 토큰별 사용자와 police_pc_purchases 한 표만 흉내 낸다
const rows = new Map<string, Record<string, unknown>>();
const attempts: string[] = [];
type FakeUser = { id: string; email?: string; identities?: { provider: string }[]; app_metadata?: Record<string, unknown> };
const users: Record<string, FakeUser> = {
  'token-a': { id: 'user-a', email: 'a@example.com', identities: [{ provider: 'google' }] },
  'token-b': { id: 'user-b', email: 'b@example.com', identities: [{ provider: 'kakao' }] },
  'token-apple': { id: 'user-apple', email: 'x@privaterelay.appleid.com', identities: [{ provider: 'apple' }], app_metadata: { provider: 'apple', providers: ['apple'] } },
  'token-apple-google': { id: 'user-ag', identities: [{ provider: 'apple' }, { provider: 'google' }] },
  'token-email': { id: 'user-email', email: 'e@example.com', identities: [{ provider: 'email' }], app_metadata: { provider: 'email', providers: ['email'] } },
};
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    auth: { getUser: async (token: string) => users[token] ? { data: { user: users[token] }, error: null } : { data: { user: null }, error: new Error('bad jwt') } },
    from: (table: string) => {
      if (table === 'bomgichul_pc_link_attempts') {
        let uid = '';
        const attemptsChain = {
          select: () => attemptsChain,
          eq: (_k: string, v: string) => { uid = v; return attemptsChain; },
          gte: async () => ({ count: attempts.filter(a => a === uid).length, error: null }),
          insert: async (row: { user_id: string }) => { attempts.push(row.user_id); return { error: null }; },
        };
        return attemptsChain;
      }
      const filter: Record<string, unknown> = {};
      let patch: Record<string, unknown> | null = null;
      const chain = {
        upsert: async (row: Record<string, unknown>) => { if (!rows.has(row.purchase_key as string)) rows.set(row.purchase_key as string, { ...row, revoked_at: null }); return { error: null }; },
        select: () => chain,
        update: (value: Record<string, unknown>) => { patch = value; return chain; },
        eq: (k: string, v: unknown) => {
          filter[k] = v;
          if (patch && 'purchase_key' in filter && 'user_id' in filter) {
            const row = rows.get(filter.purchase_key as string);
            if (row && row.user_id === filter.user_id) Object.assign(row, patch);
            return Promise.resolve({ error: null });
          }
          return chain;
        },
        maybeSingle: async () => ({ data: rows.get(filter.purchase_key as string) ?? null, error: null }),
        not: () => chain,
        limit: async () => ({ data: [...rows.values()].filter(r => r.user_id === filter.user_id && r.proof === filter.proof && r.revoked_at), error: null }),
      };
      return chain;
    },
  }),
}));

const verify = vi.fn();
vi.mock('@/lib/pc-access/store', async importOriginal => ({
  ...await importOriginal<typeof import('./store')>(),
  storeVerificationConfigured: () => true,
  verifyStorePurchase: (...args: unknown[]) => verify(...args),
}));

import { POST, OPTIONS } from '@/app/api/pc-access/app-login/route';
import { APP_LOGIN_BUNDLES, PC_APPS, PC_SUBJECTS, appLoginSubject } from './catalog';

const call = (body: object, token = 'token-a', origin = 'https://localhost') => POST(new Request('https://www.bomgichul.com/api/pc-access/app-login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Origin: origin }, body: JSON.stringify(body),
}));
const android = { productId: 'premium_unlock', platform: 'android', proof: 'purchase-token-123456789' };

describe('앱 로그인으로 PC Pro 잇기(app-login)', () => {
  beforeEach(() => { rows.clear(); attempts.length = 0; verify.mockReset(); vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', ''); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('스토어가 확인한 구매를 로그인 계정에 적는다', async () => {
    verify.mockResolvedValueOnce({ key: 'k1', platform: 'android', proof: android.proof });
    const res = await call(android);
    expect(res.status).toBe(200);
    expect(rows.get('k1')).toMatchObject({ user_id: 'user-a', subject: 'civillaw', platform: 'android', purchase_environment: 'production', test_expires_at: null });
  });

  it('확인되지 않은 영수증(테스트 구매 포함)은 적지 않는다', async () => {
    verify.mockResolvedValue(null);
    const res = await call(android);
    expect(res.status).toBe(422);
    expect(rows.size).toBe(0);
  });

  it('Play 가 토큰을 400 으로 물리치면 422(확인 실패), 그 밖의 스토어 오류는 그대로 503', async () => {
    const { StoreProofRejectedError } = await import('./store');
    verify.mockRejectedValueOnce(new StoreProofRejectedError('rejected'));
    const rejected = await call(android);
    expect(rejected.status).toBe(422);
    expect((await rejected.json()).reason).toBe('not_verified');
    verify.mockRejectedValueOnce(new Error('Google Play verification unavailable'));
    const unavailable = await call(android);
    expect(unavailable.status).toBe(503);
    expect((await unavailable.json()).reason).toBe('server_error');
    expect(rows.size).toBe(0);
  });

  it('다른 계정에 이미 연결된 구매는 빼앗지 않는다', async () => {
    verify.mockResolvedValue({ key: 'k1', platform: 'android', proof: android.proof });
    await call(android, 'token-a');
    const res = await call(android, 'token-b');
    expect(res.status).toBe(409);
    expect(rows.get('k1')?.user_id).toBe('user-a');
  });

  it('토큰이 없거나 틀리면 거절한다(본문의 사용자 값은 믿지 않는다)', async () => {
    verify.mockResolvedValue({ key: 'k1', platform: 'android', proof: android.proof });
    expect((await call({ ...android, userId: 'user-a' }, 'nope')).status).toBe(401);
    expect(rows.size).toBe(0);
  });

  it('모르는 상품은 받지 않고, 앱 출처만 받는다', async () => {
    expect((await call({ ...android, productId: 'premium_unlock_unknown' })).status).toBe(400);
    expect((await call({ ...android, productId: undefined })).status).toBe(400);
    expect((await call(android, 'token-a', 'https://evil.example')).status).toBe(403);
    expect(OPTIONS(new Request('https://x/api', { method: 'OPTIONS', headers: { Origin: 'capacitor://localhost' } })).status).toBe(204);
  });

  it('홈페이지 Apple 로그인 스위치가 꺼져 있으면 Apple 로만 로그인한 계정에는 묶지 않는다(Google 이 함께 붙어 있으면 묶는다)', async () => {
    verify.mockResolvedValue({ key: 'k9', platform: 'android', proof: android.proof });
    expect((await call(android, 'token-apple')).status).toBe(409);
    expect(rows.size).toBe(0);
    expect((await call(android, 'token-apple-google')).status).toBe(200);
    expect(rows.get('k9')?.user_id).toBe('user-ag');
  });

  it('거절할 때 사유 코드를 함께 보낸다(다른 계정·Apple 전용·확인 실패·취소됨)', async () => {
    verify.mockResolvedValue({ key: 'k1', platform: 'android', proof: android.proof });
    await call(android, 'token-a');
    expect((await (await call(android, 'token-b')).json()).reason).toBe('other_account');
    expect((await (await call(android, 'token-apple')).json()).reason).toBe('apple_only');
    verify.mockResolvedValue(null);
    expect((await (await call({ ...android, proof: 'another-token-123456789' }, 'token-a')).json()).reason).toBe('not_verified');
    rows.get('k1')!.revoked_at = '2026-12-01T00:00:00Z';
    expect((await (await call(android, 'token-a')).json()).reason).toBe('revoked');
  });

  it('사용자마다 10분에 10번까지만 받는다', async () => {
    verify.mockResolvedValue({ key: 'k2', platform: 'android', proof: android.proof });
    for (let i = 0; i < 10; i += 1) expect((await call(android, 'token-a')).status).toBe(200);
    const res = await call(android, 'token-a');
    expect(res.status).toBe(429);
    expect((await res.json()).reason).toBe('rate_limited');
    expect((await call(android, 'token-b')).status).toBe(409);
  });

  it('iOS 샌드박스는 시험용 계정만, 24시간짜리로', async () => {
    verify.mockResolvedValueOnce(null);
    const res = await call({ productId: 'premium_unlock', platform: 'ios', proof: '2000000123456789' });
    expect(res.status).toBe(422); // 시험용 계정 아님 → 샌드박스를 묻지도 않는다
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('홈페이지 Apple 로그인 스위치가 켜지면 Apple 로만 로그인한 계정에도 묶는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', 'on');
    verify.mockResolvedValue({ key: 'k-apple', platform: 'android', proof: android.proof });
    const res = await call(android, 'token-apple');
    expect(res.status).toBe(200);
    expect(rows.get('k-apple')).toMatchObject({ user_id: 'user-apple', subject: 'civillaw' });
  });

  it('스위치가 켜져도 홈페이지에서 들어올 수 없는 계정(이메일 전용)에는 묶지 않는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', 'on');
    verify.mockResolvedValue({ key: 'k-email', platform: 'android', proof: android.proof });
    expect((await (await call(android, 'token-email')).json()).reason).toBe('apple_only');
    expect(rows.size).toBe(0);
  });

  it('공인중개사 밖의 앱도 번들·과목·상품이 맞으면 묶는다', async () => {
    verify.mockResolvedValue({ key: 'k-nomusa', platform: 'android', proof: android.proof });
    const nomusa = { bundle: 'com.sanghyun.nomusa', subjectId: 'minbeop', productId: 'premium_unlock_nomusa_minbeop', platform: 'android', proof: android.proof };
    const res = await call(nomusa);
    expect(res.status).toBe(200);
    expect((await res.json()).subject).toBe('nomusa-minbeop');
    expect(rows.get('k-nomusa')).toMatchObject({ user_id: 'user-a', subject: 'nomusa-minbeop' });
    expect(verify).toHaveBeenCalledWith('android', android.proof, 'nomusa-minbeop');
  });

  it('경찰 앱(상품 id 만 보내는 옛 형식)도 묶는다', async () => {
    verify.mockResolvedValue({ key: 'k-police', platform: 'ios', proof: '2000000123456789' });
    const res = await call({ productId: 'premium_unlock_constitution', platform: 'ios', proof: '2000000123456789' });
    expect(res.status).toBe(200);
    expect(rows.get('k-police')).toMatchObject({ subject: 'constitution', platform: 'ios' });
  });

  it('번들·과목·상품이 서로 어긋나거나 주관식 과목이면 묶지 않는다', async () => {
    verify.mockResolvedValue({ key: 'k-x', platform: 'android', proof: android.proof });
    const base = { platform: 'android', proof: android.proof };
    for (const body of [
      { ...base, bundle: 'com.sanghyun.nomusa', subjectId: 'minbeop', productId: 'premium_unlock_minbeop' }, // 세무사 민법 상품
      { ...base, bundle: 'com.sanghyun.semusa', subjectId: 'sangbeop', productId: 'premium_unlock_sonhae_sangbeop' },
      { ...base, bundle: 'com.sanghyun.nomusa', subjectId: 'insanomu', productId: 'premium_unlock_nomusa_insanomu' }, // 2차 주관식
      { ...base, bundle: 'com.other.app', subjectId: 'minbeop', productId: 'premium_unlock_nomusa_minbeop' },
      { ...base, bundle: 'com.sanghyun.nomusa', productId: 'premium_unlock_nomusa_minbeop' },
    ]) {
      const res = await call(body);
      expect(res.status).toBe(400);
      expect((await res.json()).reason).toBe('not_linkable');
    }
    expect(verify).not.toHaveBeenCalled();
    expect(rows.size).toBe(0);
  });
});

describe('로그인 연결 대상 과목(catalog)', () => {
  it('PC_SUBJECTS 의 모든 앱 번들을 받는다', () => {
    const bundles = new Set(Object.values(PC_SUBJECTS).map(offer => offer.bundle));
    expect([...APP_LOGIN_BUNDLES].sort()).toEqual([...bundles].sort());
    expect(APP_LOGIN_BUNDLES.size).toBe(18);
    expect(APP_LOGIN_BUNDLES.has('com.sanghyun.civillaw')).toBe(true);
    expect(APP_LOGIN_BUNDLES.has('com.sanghyun.police')).toBe(true);
  });

  it('QR 로 잇는 모든 과목은 앱이 보내는 본문(번들·과목·상품)으로 그 과목 하나를 찾는다', () => {
    const seen = new Set<string>();
    for (const app of PC_APPS) for (const offer of app.subjects) {
      const key = `${app.bundle}:${offer.productId}`;
      expect(seen.has(key)).toBe(false); // 한 앱 안에서 상품 id 는 하나의 과목만 가리킨다
      seen.add(key);
      expect(appLoginSubject({ bundle: app.bundle, subjectId: offer.subjectId, productId: offer.productId })).toBe(offer.id);
      expect(appLoginSubject({ bundle: app.bundle, subjectId: offer.subjectId })).toBeUndefined();
    }
  });

  it('국가직·지방직처럼 과목 id 가 같은 상품을 상품 id 로 가른다', () => {
    const bundle = 'com.sanghyun.publicofficial';
    expect(appLoginSubject({ bundle, subjectId: 'hangjunghak', productId: 'premium_unlock_hangjunghak_local' })).toBe('public-service-hangjunghak-local');
    expect(appLoginSubject({ bundle, subjectId: 'hangjunghak', productId: 'premium_unlock_hangjunghak_national' })).toBe('public-service-hangjunghak-national');
    expect(appLoginSubject({ bundle: 'com.sanghyun.english', subjectId: 'english', productId: 'premium_unlock_english_national' })).toBe('english-english-national');
  });

  it('경찰·공인중개사 옛 형식(상품 id 만)도 찾고, 주관식은 뺀다', () => {
    expect(appLoginSubject({ productId: 'premium_unlock' })).toBe('civillaw');
    expect(appLoginSubject({ productId: 'premium_unlock_police_science' })).toBe('police-science');
    expect(appLoginSubject({ productId: 'premium_unlock_nomusa_minbeop' })).toBeUndefined(); // 다른 앱은 번들이 있어야 한다
    expect(appLoginSubject({ bundle: 'com.sanghyun.gamjeong', subjectId: 'silmu', productId: 'premium_unlock_gamjeong_silmu' })).toBeUndefined();
  });
});
