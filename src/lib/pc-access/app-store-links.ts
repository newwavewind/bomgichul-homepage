/**
 * 봄기출 앱 스토어 주소 정본 — 홈페이지의 모든 「App Store」「Google Play」 단추가 여기서 나온다.
 *
 * 2026-12-10 대조:
 * - App Store: ASC API GET /v1/apps 로 id → bundleId·이름 확인, iTunes lookup(kr) 공개 확인.
 * - Google Play: play.google.com/store/apps/details?id=<package>&hl=ko 200·앱 이름 확인,
 *   package 는 앱 저장소 android/app/build.gradle applicationId 와 같다.
 * - 앱 쪽 자매앱 목록(firebomgichul src/data/sisterApps.js)과 같은 주소.
 * 공개 스토어 페이지가 없으면 null — 그 단추는 그리지 않는다(방문자가 404 를 보지 않게).
 */

export type AppStoreLinks = {
  android: string | null;
  ios: string | null;
};

type StoreApp = {
  /** 스토어에 올라간 앱 이름 */
  name: string;
  /** App Store 숫자 id(공개 페이지가 없으면 null) */
  appStoreId: string | null;
  /** Google Play 패키지(공개 페이지가 없으면 null) */
  playPackage: string | null;
};

/** 번들 id(= Android applicationId = iOS bundle id) 별 공개 스토어 앱. */
export const STORE_APPS = {
  'com.sanghyun.civillaw': { name: '봄기출 공인중개사', appStoreId: '6784651251', playPackage: 'com.sanghyun.civillaw' },
  'com.sanghyun.publicofficial': { name: '봄기출 공무원', appStoreId: '6790764010', playPackage: 'com.sanghyun.publicofficial' },
  'com.sanghyun.police': { name: '봄기출 경찰공무원', appStoreId: '6798675892', playPackage: 'com.sanghyun.police' },
  'com.sanghyun.firefighter': { name: '봄기출 소방공무원', appStoreId: '6814271261', playPackage: 'com.sanghyun.firefighter' },
  'com.sanghyun.housing': { name: '봄기출 주택관리사', appStoreId: '6799456199', playPackage: 'com.sanghyun.housing' },
  'com.sanghyun.socialworker': { name: '봄기출 사회복지사1급', appStoreId: '6801141200', playPackage: 'com.sanghyun.socialworker' },
  'com.sanghyun.history': { name: '봄기출 사료 한국사', appStoreId: '6833074462', playPackage: 'com.sanghyun.history' },
  'com.sanghyun.english': { name: '봄기출 공무원영어', appStoreId: '6803106780', playPackage: 'com.sanghyun.english' },
  'com.sanghyun.gugeo': { name: '봄기출 공무원국어', appStoreId: '6814767249', playPackage: 'com.sanghyun.gugeo' },
  'com.sanghyun.haengjeongsa': { name: '봄기출 행정사', appStoreId: '6814634212', playPackage: 'com.sanghyun.haengjeongsa' },
  'com.sanghyun.semusa': { name: '봄기출 세무사', appStoreId: '6815671838', playPackage: 'com.sanghyun.semusa' },
  'com.sanghyun.sanan': { name: '봄기출 산업안전지도사', appStoreId: '6817339316', playPackage: 'com.sanghyun.sanan' },
  'com.sanghyun.sonhae': { name: '봄기출 손해평가사', appStoreId: '6817147016', playPackage: 'com.sanghyun.sonhae' },
  'com.sanghyun.nomusa': { name: '봄기출 공인노무사', appStoreId: '6816073525', playPackage: 'com.sanghyun.nomusa' },
  'com.sanghyun.gyeongbi': { name: '봄기출 경비지도사', appStoreId: '6819304028', playPackage: 'com.sanghyun.gyeongbi' },
  'com.sanghyun.gamjeong': { name: '봄기출 감정평가사', appStoreId: '6821985622', playPackage: 'com.sanghyun.gamjeong' },
  // ASC 에 앱(6824469828)은 있으나 한국 App Store 에 공개되지 않았다(iTunes lookup 결과 없음).
  'com.sanghyun.mullyu': { name: '봄기출 물류관리사', appStoreId: null, playPackage: 'com.sanghyun.mullyu' },
  'com.sanghyun.youthcounselor': { name: '봄기출 청소년상담사', appStoreId: '6824690861', playPackage: 'com.sanghyun.youthcounselor' },
} as const satisfies Record<string, StoreApp>;

export type StoreBundle = keyof typeof STORE_APPS;

const NO_LINKS: AppStoreLinks = { android: null, ios: null };

export function storeAppName(bundle: string): string | null {
  return (STORE_APPS as Record<string, StoreApp>)[bundle]?.name ?? null;
}

/** 번들 id → 공개 스토어 주소. 모르는 번들이면 둘 다 null. */
export function storeLinksForBundle(bundle: string): AppStoreLinks {
  const app = (STORE_APPS as Record<string, StoreApp>)[bundle];
  if (!app) return NO_LINKS;
  return {
    ios: app.appStoreId ? `https://apps.apple.com/kr/app/id${app.appStoreId}` : null,
    android: app.playPackage ? `https://play.google.com/store/apps/details?id=${app.playPackage}` : null,
  };
}

/**
 * Pro 연결 QR 밑에 둘 스토어 단추 — 그 상품(offer)의 앱 가운데,
 * 홈페이지가 그 스토어 구매를 실제로 연결해 주는 쪽(offer.platforms)만 남긴다.
 */
export function storeLinksForOffer(offer: { bundle: string; platforms: readonly string[] }): AppStoreLinks {
  const links = storeLinksForBundle(offer.bundle);
  return {
    ios: offer.platforms.includes('ios') ? links.ios : null,
    android: offer.platforms.includes('android') ? links.android : null,
  };
}
