import 'server-only';
import { createHash, sign } from 'node:crypto';
import { PC_SUBJECTS, platformInOffer, type PcSubject } from './catalog';

export type Store = 'ios' | 'android';
export type StoreEnvironment = 'production' | 'sandbox';
const PLAY_AUD = 'https://oauth2.googleapis.com/token';

export function storeVerificationConfigured(platform?: Store): boolean {
  const ios = Boolean(process.env.POLICE_APPLE_IAP_ISSUER_ID && process.env.POLICE_APPLE_IAP_KEY_ID &&
    process.env.POLICE_APPLE_IAP_PRIVATE_KEY);
  const android = Boolean(process.env.POLICE_PLAY_SERVICE_ACCOUNT_JSON);
  if (platform === 'ios') return ios;
  if (platform === 'android') return android;
  return ios || android;
}

export function isStoreProof(platform: unknown, proof: unknown): proof is string {
  return typeof proof === 'string' && (
    platform === 'ios' ? /^\d{1,24}$/.test(proof) :
    platform === 'android' && /^[a-zA-Z0-9._:~+/=-]{15,2048}$/.test(proof)
  );
}

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function pcTesterAllowed(user: { email?: string; email_confirmed_at?: string } | null) {
  const tester = process.env.BOMGICHUL_PC_TEST_EMAIL_SHA256;
  return Boolean(tester && user?.email_confirmed_at && user.email && digest(user.email.trim().toLowerCase()) === tester);
}

function required(key: string) {
  const value = process.env[key];
  if (!value) throw new Error('Store verification is unavailable');
  return value;
}

function jwt(header: object, claims: object, privateKey: string, ec = false) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${encode(header)}.${encode(claims)}`;
  const key = privateKey.replace(/\\n/g, '\n');
  return `${input}.${sign('sha256', Buffer.from(input), ec ? { key, dsaEncoding: 'ieee-p1363' } : key).toString('base64url')}`;
}

/**
 * Google Play 가 구매 토큰 자체를 400 으로 물리쳤다(가짜·잘못된 토큰).
 * 새로 연결하는 경로(app-login·mobile)는 unverifiedIfRejected 로 받아 「확인하지 못함」(422)으로 다룬다.
 * 저장된 구매를 다시 확인하는 pro.ts 는 예전처럼 예외로 받는다. 400 한 번으로 환불 처리(revoked_at)되면 안 되기 때문이다.
 */
export class StoreProofRejectedError extends Error {}

/** 새로 연결할 때만 쓴다. Play 가 토큰을 물리친 경우만 null(확인 못 함)로 바꾸고, 다른 오류는 그대로 던진다. */
export function unverifiedIfRejected(error: unknown): null {
  if (error instanceof StoreProofRejectedError) return null;
  throw error;
}

const storeFetch = (url: string, options: RequestInit = {}) =>
  fetch(url, { ...options, cache: 'no-store', signal: AbortSignal.timeout(8000) });

async function applePurchase(proof: string, productId: string, bundle: string, environment: StoreEnvironment) {
  const iat = Math.floor(Date.now() / 1000);
  const bearer = jwt(
    { alg: 'ES256', kid: required('POLICE_APPLE_IAP_KEY_ID'), typ: 'JWT' },
    { iss: required('POLICE_APPLE_IAP_ISSUER_ID'), iat, exp: iat + 300, aud: 'appstoreconnect-v1', bid: bundle },
    required('POLICE_APPLE_IAP_PRIVATE_KEY'), true,
  );
  const host = environment === 'sandbox' ? 'api.storekit-sandbox.apple.com' : 'api.storekit.apple.com';
  const response = await storeFetch(`https://${host}/inApps/v1/transactions/${proof}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });
  if (response.status === 404) return null;
  if (response.status === 400 && (await response.json().catch(() => null))?.errorCode === 4000006) return null;
  if (!response.ok) throw new Error('App Store verification unavailable');
  const { signedTransactionInfo } = await response.json();
  const encoded = typeof signedTransactionInfo === 'string' && signedTransactionInfo.split('.')[1];
  if (!encoded) throw new Error('Missing App Store transaction');
  const tx = JSON.parse(Buffer.from(encoded, 'base64url').toString());
  if (tx.bundleId !== bundle || tx.productId !== productId || tx.transactionId !== proof ||
      tx.environment !== (environment === 'sandbox' ? 'Sandbox' : 'Production') || tx.type !== 'Non-Consumable' ||
      tx.inAppOwnershipType !== 'PURCHASED' || tx.revocationDate ||
      !/^\d{1,24}$/.test(tx.originalTransactionId || '')) return null;
  return tx.originalTransactionId as string;
}

let playToken: { value: string; expires: number } | undefined;
// 받는 중인 토큰 요청은 요청끼리 나누지 않는다(Cloudflare Workers 는 다른 요청이 만든 대기 중 Promise 를 기다리면
// 그 요청이 끝날 때 깨진다 — src/lib/resolved-memo.ts). 다 받은 토큰(playToken)만 나눈다.
async function getPlayToken() {
  if (playToken && playToken.expires > Date.now()) return playToken.value;
  return (async () => {
    const account = JSON.parse(required('POLICE_PLAY_SERVICE_ACCOUNT_JSON'));
    const iat = Math.floor(Date.now() / 1000);
    const assertion = jwt({ alg: 'RS256', typ: 'JWT' }, {
      iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: PLAY_AUD, iat, exp: iat + 1800,
    }, account.private_key);
    const response = await storeFetch(PLAY_AUD, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    if (!response.ok) throw new Error('Google Play verification unavailable');
    const token = await response.json();
    if (!token.access_token) throw new Error('Missing Google Play access token');
    playToken = { value: token.access_token, expires: Date.now() + Math.max(0, (Number(token.expires_in) - 60) * 1000) };
    return playToken.value;
  })();
}

async function googlePurchase(proof: string, productId: string, bundle: string) {
  const bearer = await getPlayToken();
  const response = await storeFetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${bundle}/purchases/productsv2/tokens/${encodeURIComponent(proof)}`,
    { headers: { Authorization: `Bearer ${bearer}` } },
  );
  if (response.status === 404 || response.status === 410) return null;
  if (response.status === 400) throw new StoreProofRejectedError('Google Play rejected the purchase token');
  if (!response.ok) throw new Error('Google Play verification unavailable');
  const purchase = await response.json();
  if (purchase.testPurchaseContext || purchase.purchaseStateContext?.purchaseState !== 'PURCHASED' ||
      !purchase.orderId || !purchase.productLineItem?.some((item: { productId: string }) => item.productId === productId)) return null;
  return proof;
}

export async function verifyStorePurchase(platform: Store, proof: string, subject: PcSubject, environment: StoreEnvironment = 'production') {
  if (!platformInOffer(subject, platform)) return null;
  const { productId, bundle } = PC_SUBJECTS[subject];
  if (platform === 'android' && environment === 'sandbox') return null;
  const id = await (platform === 'ios' ? applePurchase(proof, productId, bundle, environment) : googlePurchase(proof, productId, bundle));
  if (!id) return null;
  return environment === 'sandbox'
    ? { key: digest(`${bundle}:${platform}:sandbox:${id}`), platform, proof, environment }
    : { key: digest(`${bundle}:${platform}:${id}`), platform, proof };
}
