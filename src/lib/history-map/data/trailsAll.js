// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 인물 발자취 전체 — 처음 12명(trails.js)과 시대별 파일을 모아 시대 꼬리표(era)를 붙인다
import { TRAILS } from './trails'
import { TRAILS_ANCIENT } from './trails-ancient'
import { TRAILS_GORYEO } from './trails-goryeo'
import { TRAILS_JOSEON } from './trails-joseon'
import { TRAILS_MODERN } from './trails-modern'
import { TRAILS_ANCIENT_2 } from './trails-ancient-2'
import { TRAILS_GORYEO_2 } from './trails-goryeo-2'
import { TRAILS_JOSEON_2 } from './trails-joseon-2'
import { TRAILS_MODERN_2 } from './trails-modern-2'

const FIRST_ERA = { kimgu: '근현대', anchangho: '근현대', kimwonbong: '근현대', sinchaeho: '근현대', hongbeomdo: '근현대', jeongyagyong: '조선', jangbogo: '고대', choechiwon: '고대', uicheon: '고려', kimjeonghui: '조선', uisang: '고대', hyecho: '고대' }
// 왕건은 고려를 세운 사람이라 고려에 둔다. 이성계는 고려 갈래·조선 갈래 둘 다 만들었는데 조선 것(태조)만 쓴다
const ERA_FIX = { wanggeon: '고려' }
const DROP = new Set(['iseonggye'])
export const TRAIL_ERAS = ['고대', '고려', '조선', '근현대']
// 두 번째 묶음(기출 3회 이상)에서는 「중요하고 지도로 그릴 만한」 사람만 쓴다 — 시대 흐름의 핵심이면서
// 서로 떨어진 곳을 움직였고 그 자리가 기출과 이어지는 사람. 한 곳에 몰린 사람·곁가지 인물은 뺀다(2026-12-29 사용자 기준)
const KEEP_2 = new Set([
  'isabu-a', 'sojeongbang-a', 'kimheonchang-a', 'gwangugeom-a', 'maranantha-a',
  'sinsunggyeom-g', 'gangjo-g', 'jeongjungbu-g', 'kimbodang-g', 'jowichong-g', 'mangi-g', 'yiuimin-g', 'salita-g', 'bakwi-g',
  'ganghongrip-j', 'igwal-j', 'gwonyul-j', 'sinrip-j', 'ijongmu-j', 'isiae-j', 'iinjwa-j', 'kimsimin-j', 'jeongseon-j', 'nami-j', 'yunjichung-j', 'gogyeongmyeong-j', 'sinryu-j',
  'parkgyusu-m', 'kimhongjip-m', 'ito-m', 'yanggitak-m', 'choesihyeong-m', 'yugiljun-m', 'hongyeongsik-m', 'kimgisu-m', 'oppert-m', 'hulbert-m', 'leesangjae-m', 'jobongam-m', 'parksangjin-m',
])
const pick2 = list => list.filter(t => KEEP_2.has(t.id))
const tag = (list, era) => list.filter(t => !DROP.has(t.id)).map(t => ({ ...t, era: ERA_FIX[t.id] ?? era }))
const merged = [
  ...TRAILS.map(t => ({ ...t, era: FIRST_ERA[t.id] ?? '근현대' })),
  ...tag(TRAILS_ANCIENT, '고대'),
  ...tag(TRAILS_GORYEO, '고려'),
  ...tag(TRAILS_JOSEON, '조선'),
  ...tag(TRAILS_MODERN, '근현대'),
  ...tag(pick2(TRAILS_ANCIENT_2), '고대'),
  ...tag(pick2(TRAILS_GORYEO_2), '고려'),
  ...tag(pick2(TRAILS_JOSEON_2), '조선'),
  ...tag(pick2(TRAILS_MODERN_2), '근현대'),
]
// 시대 안에서는 태어난 해 순서로
const born = t => Number(String(t.life ?? '').match(/-?\d+/)?.[0] ?? 9999) * (String(t.life ?? '').startsWith('기원전') ? -1 : 1)
export const ALL_TRAILS = TRAIL_ERAS.flatMap(era => merged.filter(t => t.era === era).sort((a, b) => born(a) - born(b)))
