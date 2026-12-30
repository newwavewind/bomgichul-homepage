// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 역사 지도 바탕 — 한반도판(mapBase), 동아시아판·세계판(mapBaseWide). 모두 Natural Earth(퍼블릭 도메인)에서 만든 실측 해안선.
import { REAL_MAP, MAP_SIZE, MAP_BOUNDS, MAP_KX, project as projectKorea } from './mapBase.js'
import { WIDE_BASES } from './mapBaseWide.js'

function wideProjector(base) {
  const [lon0, , , lat1] = base.bounds
  // globe 는 lon0(서경 15도)보다 서쪽(미주)을 +360 으로 옮겨 동쪽 끝에 붙인다
  const cut = base.ringwrap ? lon0 : 0
  return (lat, lon) => {
    const x = (base.wrap && lon < cut ? lon + 360 : lon) - lon0
    return [x * base.kx * base.scale, (lat1 - lat) * base.scale]
  }
}

// 화면 좌표 → 위·경도(위 투영의 거꾸로). 인물 발자취의 카메라가 바탕을 바꿔 가며(한반도↔동아시아↔세계) 같은 자리를 잡을 때 쓴다
function wideUnprojector(base) {
  const [lon0, , , lat1] = base.bounds
  return (x, y) => {
    let lon = x / (base.kx * base.scale) + lon0
    if (base.wrap && lon > 180) lon -= 360
    return [lat1 - y / base.scale, lon]
  }
}
function unprojectKorea(x, y) {
  const [lon0, lon1, , lat1] = MAP_BOUNDS
  const sc = MAP_SIZE.width / ((lon1 - lon0) * MAP_KX)
  return [lat1 - y / sc, x / (MAP_KX * sc) + lon0]
}

export const BASES = {
  korea: {
    id: 'korea',
    width: MAP_SIZE.width,
    height: MAP_SIZE.height,
    land: REAL_MAP.neighbors,
    korea: REAL_MAP.korea,
    project: projectKorea,
    unproject: unprojectKorea,
    // 글자·선 굵기 기준 폭(이 폭으로 볼 때 1배)
    refWidth: 670,
  },
  eastasia: {
    id: 'eastasia',
    width: WIDE_BASES.eastasia.width,
    height: WIDE_BASES.eastasia.height,
    land: WIDE_BASES.eastasia.land,
    korea: WIDE_BASES.eastasia.korea,
    project: wideProjector(WIDE_BASES.eastasia),
    unproject: wideUnprojector(WIDE_BASES.eastasia),
    refWidth: 670,
  },
  world: {
    id: 'world',
    width: WIDE_BASES.world.width,
    height: WIDE_BASES.world.height,
    land: WIDE_BASES.world.land,
    korea: WIDE_BASES.world.korea,
    project: wideProjector(WIDE_BASES.world),
    unproject: wideUnprojector(WIDE_BASES.world),
    refWidth: 670,
  },
  // 유럽(파리·헤이그·페테르부르크)부터 미주 동부(필라델피아·워싱턴)까지 — 서경 15도~동경 295도
  globe: {
    id: 'globe',
    width: WIDE_BASES.globe.width,
    height: WIDE_BASES.globe.height,
    land: WIDE_BASES.globe.land,
    korea: WIDE_BASES.globe.korea,
    project: wideProjector(WIDE_BASES.globe),
    unproject: wideUnprojector(WIDE_BASES.globe),
    refWidth: 670,
  },
}
