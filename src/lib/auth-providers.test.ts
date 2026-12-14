import { afterEach, describe, expect, it, vi } from 'vitest';
import { isApplePrivateRelayEmail, loginProviderChoice, loginProviderLabel, loginProviderList, webAppleLoginEnabled } from './auth-providers';

describe('홈페이지 Apple 로그인 스위치', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('기본은 꺼져 있고 문구에 Apple 이 없다', () => {
    vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', '');
    expect(webAppleLoginEnabled()).toBe(false);
    expect(loginProviderList()).toBe('Google·카카오');
    expect(loginProviderChoice()).toBe('Google 또는 카카오');
  });

  it('on 일 때만 켜진다', () => {
    vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', 'true');
    expect(webAppleLoginEnabled()).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_BOMGICHUL_WEB_APPLE_LOGIN', 'on');
    expect(webAppleLoginEnabled()).toBe(true);
    expect(loginProviderList()).toBe('Apple·Google·카카오');
    expect(loginProviderChoice()).toBe('Apple, Google 또는 카카오');
  });

  it('제공자 이름과 Apple 중계 메일을 가린다', () => {
    expect(loginProviderLabel('apple')).toBe('Apple');
    expect(loginProviderLabel('kakao')).toBe('카카오');
    expect(loginProviderLabel('email')).toBeNull();
    expect(isApplePrivateRelayEmail('abc123@privaterelay.appleid.com')).toBe(true);
    expect(isApplePrivateRelayEmail('me@icloud.com')).toBe(false);
    expect(isApplePrivateRelayEmail(undefined)).toBe(false);
  });
});
