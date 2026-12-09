import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { readFileSync } from 'node:fs';
import { pcStudyPartKey } from './study';

// R2 에 실제로 올린 열쇠(scripts/cloudflare/r2-manifest.json)와 읽는 열쇠가 같아야 한다.
describe('PC Pro 학습 부분 파일 R2 열쇠', () => {
  it('sync-r2 가 올린 자리를 가리킨다', () => {
    const manifest = JSON.parse(readFileSync('scripts/cloudflare/r2-manifest.json', 'utf8')) as Record<string, string>;
    for (const [scope, part] of [['broker-law', 'cells'], ['civillaw', 'choices'], ['constitution', 'ox']] as const) {
      expect(Object.hasOwn(manifest, `bomgichul-homepage-data/${pcStudyPartKey(scope, part)}`)).toBe(true);
    }
  });
});
