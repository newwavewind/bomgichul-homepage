import { describe, expect, it } from 'vitest';
import { loginErrorQuery, loginErrorReason, loginErrorText } from './auth-login-error';

describe('로그인 실패 안내', () => {
  it('Supabase 오류 원문을 정해진 코드로만 바꾼다', () => {
    expect(loginErrorReason(null, 'PKCE code verifier not found in storage. This can happen if the auth flow was initiated in a different browser or device')).toBe('browser');
    expect(loginErrorReason(null, 'invalid flow state, no valid flow state found')).toBe('browser');
    expect(loginErrorReason('access_denied', 'The user denied the request')).toBe('cancelled');
    expect(loginErrorReason('user_cancelled_authorize', null)).toBe('cancelled');
    expect(loginErrorReason('server_error', 'Error getting user profile from external provider: user_cancelled_authorize')).toBe('cancelled');
    expect(loginErrorReason('server_error', 'Unable to exchange external code')).toBe('failed');
    expect(loginErrorReason(null, null)).toBe('failed');
    expect(loginErrorQuery('browser')).toBe('error=auth&reason=browser');
  });

  it('코드만 한국어로 보이고, 바깥에서 넣은 아무 글은 보이지 않는다', () => {
    expect(loginErrorText('browser', false)).toContain('다른 곳에서 열렸어요');
    expect(loginErrorText('cancelled', true)).toContain('회원가입을 취소했어요');
    const injected = '<b>여기로 오세요</b> https://evil.example';
    expect(loginErrorText(injected, false)).toBe('로그인에 실패했습니다. 다시 시도해주세요.');
    expect(loginErrorText(null, true)).toBe('회원가입에 실패했습니다. 다시 시도해주세요.');
  });
});
