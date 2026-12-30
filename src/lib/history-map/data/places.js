// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-map.mjs 로 다시 만든다.
// 장소 사전 — 지도 56장에 흩어진 같은 곳(이름표·전투 자리)을 한데 모아, 그곳에서 일어난 일을 시대순으로 본다.
// 가까운 자리(약 8km 안)는 한 곳으로 묶는다(서울·한성·한양처럼 이름이 달라도). 기출이 달린 일만 센다.

const clean = name => name.split(' — ')[0].replace(/\(.*?\)/g, '').trim()
// 「일본 · 도쿄」처럼 나라를 앞에 붙인 이름은 마지막 조각을, 「서울 · 탑골 공원 · 종로」는 첫 조각을 쓴다
const COUNTRY = new Set(['일본', '중국', '러시아', '미국', '만주', '연해주', '몽골', '네덜란드', '프랑스'])
function headName(name) {
  const parts = clean(name).split(/\s*·\s*/).filter(Boolean)
  if (parts.length > 1 && COUNTRY.has(parts[0])) return parts[parts.length - 1]
  return parts[0] ?? clean(name)
}

// 연표의 연도(숫자 또는 「기원전 3세기 초」 같은 글)를 정렬용 숫자로
export function yearValue(year) {
  if (typeof year === 'number') return year
  const text = String(year ?? '')
  const bc = /기원전/.test(text)
  const century = /(\d+)\s*세기/.exec(text)
  const num = /(\d{1,4})/.exec(text)
  let v = century ? (Number(century[1]) - 1) * 100 + 50 : num ? Number(num[1]) : 9999
  if (/초/.test(text) && century) v -= 30
  if (/말/.test(text) && century) v += 30
  return bc ? -v : v
}

// 같은 도시의 다른 이름(시대마다 바뀐 이름) — 한 곳으로 묶는다
const CITY = {
  서울: ['한양', '한성', '한양도성', '경성', '남경'],  // 고려 남경 = 서울(발해 남경은 자리로 걸러짐)
  평양: ['왕검성', '평양성', '서경'],
  개경: ['개성', '송악'],
  경주: ['금성', '서라벌'],
  공주: ['웅진', '웅천주'],
  부여: ['사비'],
  강화도: ['강화'],
  부산: ['동래', '동래성'],
  청주: ['서원경'],
  대구: ['달구벌'],
  도쿄: ['에도'],
  베이징: ['북경', '연경'],
  상하이: ['상해'],
  블라디보스토크: ['신한촌'],
  수원: ['화성 행궁', '수원 화성'],
}
// 도시 자리(위도·경도) — 옛 이름이 같아도 이 자리 둘레(약 50km)가 아니면 그 도시로 묶지 않는다(발해 남경·다른 금성 등)
const CITY_AT = {
  서울: [37.57, 126.98], 평양: [39.02, 125.75], 개경: [37.97, 126.55], 경주: [35.84, 129.21], 공주: [36.46, 127.12],
  부여: [36.28, 126.91], 강화도: [37.7, 126.45], 부산: [35.15, 129.05], 청주: [36.64, 127.49], 대구: [35.87, 128.6],
  도쿄: [35.68, 139.69], 베이징: [39.9, 116.4], 상하이: [31.23, 121.47], 블라디보스토크: [43.12, 131.9], 수원: [37.28, 127.0],
}
const ALIAS = new Map(Object.entries(CITY).flatMap(([city, names]) => [[city, city], ...names.map(n => [n, city])]))
function canonical(name, lat, lon) {
  const bare = name.replace(/\s*\d+$/, '').replace(/\s*\d+월\s*\d+일$/, '').trim()
  const head = bare.split(' ')[0]
  const city = ALIAS.get(bare) ?? (bare.includes(' ') ? ALIAS.get(head) : null)
  if (city) {
    const [clat, clon] = CITY_AT[city]
    if (Math.hypot(clat - lat, (clon - lon) * Math.cos(lat * Math.PI / 180)) < 0.45) return { name: city, city: true }
  }
  return { name: bare, city: false }
}

// 일어난 해로 시대를 정한다(지역사·주제 지도에 실린 일도 제 시대로 보이게). 연도를 못 읽으면 지도의 시대
export function eraOfEvent(year, fallback) {
  if (fallback === 'prehistory') return fallback
  const v = yearValue(year)
  if (v === 9999 || v === -9999) return fallback
  if (v < -57) return 'gojoseon'
  if (v < 676) return 'samguk'
  if (v < 918) return 'nambuk'
  if (v < 936) return 'husamguk'
  if (v < 1392) return 'goryeo'
  if (v < 1592) return 'joseon1'
  if (v < 1863) return 'joseon2'
  if (v < 1910) return 'gaehang'
  if (v < 1945) return 'japan'
  return 'modern'
}

export function buildPlaceIndex(catalog) {
  const spots = []
  for (const item of catalog) {
    const spec = item.spec
    if (!spec) continue
    for (const slice of spec.slices ?? []) {
      for (const pin of slice.pins ?? []) {
        const ids = pin.places ?? (pin.place ? [pin.place] : [])
        for (const pid of ids) {
          const place = spec.places?.[pid]
          if (!place) continue
          for (const it of place.items ?? []) {
            spots.push({ name: headName(pin.name), full: place.name, note: place.note, lat: pin.lat, lon: pin.lon, year: it.year, text: it.text, why: it.why, point: it.point, exams: it.exams ?? [], mapId: item.id, mapTitle: item.title, sliceId: slice.id, era: item.era })
          }
        }
      }
      for (const t of slice.timeline ?? []) {
        const anchor = t.point ? spec.anchors?.[t.point] : null
        if (!anchor) continue
        spots.push({ name: headName(anchor.name), full: clean(anchor.name), lat: anchor.lat, lon: anchor.lon, year: t.year, text: t.text, why: t.why, point: t.examPoint, exams: t.exams ?? [], mapId: item.id, mapTitle: item.title, sliceId: slice.id, era: item.era, battle: true })
      }
    }
  }
  // 묶기: 같은 도시의 옛 이름은 CITY 표로 한 곳에, 나머지는 같은 이름이 가까이(약 8km) 있을 때만 한 곳에
  const groups = []
  for (const spot of spots) {
    const canon = canonical(spot.name, spot.lat, spot.lon)
    const near = groups.find(g => {
      const d = Math.hypot(g.lat - spot.lat, (g.lon - spot.lon) * Math.cos(spot.lat * Math.PI / 180))
      return canon.city ? g.key === canon.name && d < 0.6 : g.key === canon.name && d < 0.075
    })
    if (near) { near.spots.push(spot); near.names.add(spot.name) }
    else groups.push({ key: canon.name, city: canon.city, lat: spot.lat, lon: spot.lon, spots: [spot], names: new Set([spot.name]) })
  }
  return groups.map(g => {
    const name = g.key
    const events = []
    for (const s of g.spots) {
      const key = s.year + '|' + s.text
      if (events.some(e => e.key === key)) continue
      events.push({ ...s, key, era: eraOfEvent(s.year, s.era) })
    }
    events.sort((a, b) => yearValue(a.year) - yearValue(b.year))
    const exams = new Set(events.flatMap(e => e.exams))
    const maps = [...new Map(events.map(e => [e.mapId, { mapId: e.mapId, title: e.mapTitle }])).values()]
    const note = g.spots.find(s => s.note && s.full === name)?.note ?? (new Set(g.spots.map(s => s.full)).size === 1 ? g.spots.find(s => s.note)?.note ?? null : null)
    return { id: `${name}@${g.lat.toFixed(2)},${g.lon.toFixed(2)}`, name, note, others: [...g.names].filter(n => n !== name), lat: g.lat, lon: g.lon, events, examCount: exams.size, maps }
  }).filter(p => p.examCount > 0 && !/싸움터|^\d/.test(p.name)).sort((a, b) => b.examCount - a.examCount || b.events.length - a.events.length)
}
