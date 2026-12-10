import { describe, expect, it } from 'vitest';
import { PC_SUBJECTS } from './catalog';
import { STORE_APPS, storeAppName, storeLinksForBundle, storeLinksForOffer } from './app-store-links';
import { APP_BUNDLE_BY_SCOPE, appStoreLinksForScope } from '@/lib/constants';

// 2026-12-10 ASC API(GET /v1/apps)·iTunes lookup·Google Play 페이지로 대조한 값. 정본이 바뀌면 여기도 손으로 바꾼다.
const VERIFIED: Record<string, { ios: string | null; android: string | null }> = {
  'com.sanghyun.civillaw': { ios: '6784651251', android: 'com.sanghyun.civillaw' },
  'com.sanghyun.publicofficial': { ios: '6790764010', android: 'com.sanghyun.publicofficial' },
  'com.sanghyun.police': { ios: '6798675892', android: 'com.sanghyun.police' },
  'com.sanghyun.firefighter': { ios: '6814271261', android: 'com.sanghyun.firefighter' },
  'com.sanghyun.housing': { ios: '6799456199', android: 'com.sanghyun.housing' },
  'com.sanghyun.socialworker': { ios: '6801141200', android: 'com.sanghyun.socialworker' },
  'com.sanghyun.history': { ios: '6833074462', android: 'com.sanghyun.history' },
  'com.sanghyun.english': { ios: '6803106780', android: 'com.sanghyun.english' },
  'com.sanghyun.gugeo': { ios: '6814767249', android: 'com.sanghyun.gugeo' },
  'com.sanghyun.haengjeongsa': { ios: '6814634212', android: 'com.sanghyun.haengjeongsa' },
  'com.sanghyun.semusa': { ios: '6815671838', android: 'com.sanghyun.semusa' },
  'com.sanghyun.sanan': { ios: '6817339316', android: 'com.sanghyun.sanan' },
  'com.sanghyun.sonhae': { ios: '6817147016', android: 'com.sanghyun.sonhae' },
  'com.sanghyun.nomusa': { ios: '6816073525', android: 'com.sanghyun.nomusa' },
  'com.sanghyun.gyeongbi': { ios: '6819304028', android: 'com.sanghyun.gyeongbi' },
  'com.sanghyun.gamjeong': { ios: '6821985622', android: 'com.sanghyun.gamjeong' },
  'com.sanghyun.mullyu': { ios: null, android: 'com.sanghyun.mullyu' },
  'com.sanghyun.youthcounselor': { ios: '6824690861', android: 'com.sanghyun.youthcounselor' },
};
const url = ({ ios, android }: { ios: string | null; android: string | null }) => ({
  ios: ios && `https://apps.apple.com/kr/app/id${ios}`,
  android: android && `https://play.google.com/store/apps/details?id=${android}`,
});

describe('스토어 주소 정본', () => {
  it('정본 표가 대조한 값과 같다', () => {
    expect(Object.keys(STORE_APPS).sort()).toEqual(Object.keys(VERIFIED).sort());
    for (const [bundle, ids] of Object.entries(VERIFIED)) expect(storeLinksForBundle(bundle)).toEqual(url(ids));
  });

  it('Play 패키지는 그 앱의 번들 id 와 같다', () => {
    for (const [bundle, app] of Object.entries(STORE_APPS)) if (app.playPackage) expect(app.playPackage).toBe(bundle);
  });

  it('시험별 단추(appStoreLinksForScope)도 정본과 같다', () => {
    for (const [scope, bundle] of Object.entries(APP_BUNDLE_BY_SCOPE)) {
      expect(appStoreLinksForScope(scope as keyof typeof APP_BUNDLE_BY_SCOPE)).toEqual(url(VERIFIED[bundle]));
    }
  });

  it('Pro 연결 과목마다 그 과목 앱의 스토어로 간다', () => {
    for (const offer of Object.values(PC_SUBJECTS)) {
      const expected = url(VERIFIED[offer.bundle]);
      expect(storeAppName(offer.bundle), offer.id).toMatch(/^봄기출 /);
      expect(storeLinksForOffer(offer), offer.id).toEqual({
        ios: offer.platforms.includes('ios') ? expected.ios : null,
        android: offer.platforms.includes('android') ? expected.android : null,
      });
    }
  });

  it('대표 과목: 경찰 헌법 → 경찰 앱, 한국사 심화 → 사료 한국사 앱(App Store·Google Play), 물류 → Play 만', () => {
    expect(storeLinksForOffer(PC_SUBJECTS.constitution)).toEqual(url(VERIFIED['com.sanghyun.police']));
    expect(storeLinksForOffer(PC_SUBJECTS.civillaw)).toEqual(url(VERIFIED['com.sanghyun.civillaw']));
    expect(storeAppName(PC_SUBJECTS['history-history'].bundle)).toBe('봄기출 사료 한국사');
    expect(storeLinksForOffer(PC_SUBJECTS['history-history'])).toEqual({ ios: 'https://apps.apple.com/kr/app/id6833074462', android: 'https://play.google.com/store/apps/details?id=com.sanghyun.history' });
    expect(storeLinksForOffer(PC_SUBJECTS['mullyu-gwalli'])).toEqual({ ios: null, android: 'https://play.google.com/store/apps/details?id=com.sanghyun.mullyu' });
    expect(storeLinksForOffer(PC_SUBJECTS['firefighter-sobang']).ios).toBe('https://apps.apple.com/kr/app/id6814271261');
  });
});
