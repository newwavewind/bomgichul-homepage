import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

// 가짜 Supabase(관리자) — 토큰별 사용자와 police_pc_purchases 한 표만 흉내 낸다
const rows = new Map<string, Record<string, unknown>>();
type FakeUser = { id: string; email?: string; identities?: { provider: string }[]; app_metadata?: Record<string, unknown> };
const users: Record<string, FakeUser> = {
  'token-a': { id: 'user-a', email: 'a@example.com', identities: [{ provider: 'google' }] },
  'token-b': { id: 'user-b', email: 'b@example.com', identities: [{ provider: 'kakao' }] },
  'token-apple': { id: 'user-apple', email: 'x@privaterelay.appleid.com', identities: [{ provider: 'apple' }], app_metadata: { provider: 'apple', providers: ['apple'] } },
  'token-apple-google': { id: 'user-ag', identities: [{ provider: 'apple' }, { provider: 'google' }] },
};
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    auth: { getUser: async (token: string) => users[token] ? { data: { user: users[token] }, error: null } : { data: { user: null }, error: new Error('bad jwt') } },
    from: () => {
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

const call = (body: object, token = 'token-a', origin = 'https://localhost') => POST(new Request('https://www.bomgichul.com/api/pc-access/app-login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Origin: origin }, body: JSON.stringify(body),
}));
const android = { productId: 'premium_unlock', platform: 'android', proof: 'purchase-token-123456789' };

describe('앱 로그인으로 PC Pro 잇기(app-login)', () => {
  beforeEach(() => { rows.clear(); verify.mockReset(); });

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

  it('공인중개사 앱 상품만, 앱 출처만 받는다', async () => {
    expect((await call({ ...android, productId: 'premium_unlock_constitution' })).status).toBe(400);
    expect((await call(android, 'token-a', 'https://evil.example')).status).toBe(403);
    expect(OPTIONS(new Request('https://x/api', { method: 'OPTIONS', headers: { Origin: 'capacitor://localhost' } })).status).toBe(204);
  });

  it('Apple 로만 로그인한 계정에는 묶지 않는다(Google 이 함께 붙어 있으면 묶는다)', async () => {
    verify.mockResolvedValue({ key: 'k9', platform: 'android', proof: android.proof });
    expect((await call(android, 'token-apple')).status).toBe(409);
    expect(rows.size).toBe(0);
    expect((await call(android, 'token-apple-google')).status).toBe(200);
    expect(rows.get('k9')?.user_id).toBe('user-ag');
  });

  it('iOS 샌드박스는 시험용 계정만, 24시간짜리로', async () => {
    verify.mockResolvedValueOnce(null);
    const res = await call({ productId: 'premium_unlock', platform: 'ios', proof: '2000000123456789' });
    expect(res.status).toBe(422); // 시험용 계정 아님 → 샌드박스를 묻지도 않는다
    expect(verify).toHaveBeenCalledTimes(1);
  });
});
