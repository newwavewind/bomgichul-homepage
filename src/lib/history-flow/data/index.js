// @ts-nocheck — 앱(사료한국사)에서 그대로 옮긴 파일. scripts/sync-history-flow.mjs 로 다시 만든다.
// 흐름·비교 — 기출로만 정리가 안 되는 것을 다시 묶은 54장(비교표·사건 흐름). 장 데이터는 sheets/<id>.js
// 장을 더하면 여기 import 한 줄을 더한다(tests/flow-compare.test.mjs 가 빠진 장을 잡는다)
import s_1920s_movements from './sheets/1920s-movements.js'
import s_ancient_art from './sheets/ancient-art.js'
import s_ancient_gov from './sheets/ancient-gov.js'
import s_annexation_flow from './sheets/annexation-flow.js'
import s_armed_struggle from './sheets/armed-struggle.js'
import s_baekje_kings from './sheets/baekje-kings.js'
import s_bungdang_flow from './sheets/bungdang-flow.js'
import s_currency_trade from './sheets/currency-trade.js'
import s_daewongun_west from './sheets/daewongun-west.js'
import s_democracy from './sheets/democracy.js'
import s_donghak_flow from './sheets/donghak-flow.js'
import s_early_states from './sheets/early-states.js'
import s_economy_by_state from './sheets/economy-by-state.js'
import s_education_exams from './sheets/education-exams.js'
import s_era_identify from './sheets/era-identify.js'
import s_goryeo_art from './sheets/goryeo-art.js'
import s_goryeo_early_kings from './sheets/goryeo-early-kings.js'
import s_goryeo_foreign from './sheets/goryeo-foreign.js'
import s_goryeo_invasions from './sheets/goryeo-invasions.js'
import s_goryeo_noble_crisis from './sheets/goryeo-noble-crisis.js'
import s_goryeo_society from './sheets/goryeo-society.js'
import s_gov_compare from './sheets/gov-compare.js'
import s_heritage_places from './sheets/heritage-places.js'
import s_history_books from './sheets/history-books.js'
import s_japan_culture from './sheets/japan-culture.js'
import s_japan_rule from './sheets/japan-rule.js'
import s_joseon_art from './sheets/joseon-art.js'
import s_joseon_early_kings from './sheets/joseon-early-kings.js'
import s_joseon_early_people from './sheets/joseon-early-people.js'
import s_joseon_late_kings from './sheets/joseon-late-kings.js'
import s_joseon_late_society from './sheets/joseon-late-society.js'
import s_joseon_late_taxes from './sheets/joseon-late-taxes.js'
import s_joseon_offices from './sheets/joseon-offices.js'
import s_korean_war from './sheets/korean-war.js'
import s_kpg_flow from './sheets/kpg-flow.js'
import s_land_system from './sheets/land-system.js'
import s_later_three_kingdoms from './sheets/later-three-kingdoms.js'
import s_liberation_flow from './sheets/liberation-flow.js'
import s_modern_culture from './sheets/modern-culture.js'
import s_modern_reforms from './sheets/modern-reforms.js'
import s_monks_thought from './sheets/monks-thought.js'
import s_musin_rulers from './sheets/musin-rulers.js'
import s_nambuk_compare from './sheets/nambuk-compare.js'
import s_newspapers from './sheets/newspapers.js'
import s_overseas_bases from './sheets/overseas-bases.js'
import s_patriotic_movements from './sheets/patriotic-movements.js'
import s_prehistory from './sheets/prehistory.js'
import s_sahwa_flow from './sheets/sahwa-flow.js'
import s_silhak from './sheets/silhak.js'
import s_silla_late from './sheets/silla-late.js'
import s_three_wars from './sheets/three-wars.js'
import s_treaties from './sheets/treaties.js'
import s_unification_policy from './sheets/unification-policy.js'
import s_unification_war from './sheets/unification-war.js'

export const FC_ERA_LABELS = {
  prehistory: '선사', gojoseon: '고조선·여러 나라', samguk: '삼국', nambuk: '남북국', husamguk: '후삼국',
  goryeo: '고려', joseon1: '조선 전기', joseon2: '조선 후기', gaehang: '개항기·대한 제국',
  japan: '일제 강점기', modern: '현대', local: '지역·궁궐·세계 유산', multi: '여러 시대를 가로질러',
}
export const FC_ERA_ORDER = Object.keys(FC_ERA_LABELS)
const firstYear = s => s.kind === 'flow' ? (s.panels[0]?.year ?? 0) : 0
export const FC_SHEETS = [s_1920s_movements, s_ancient_art, s_ancient_gov, s_annexation_flow, s_armed_struggle, s_baekje_kings, s_bungdang_flow, s_currency_trade, s_daewongun_west, s_democracy, s_donghak_flow, s_early_states, s_economy_by_state, s_education_exams, s_era_identify, s_goryeo_art, s_goryeo_early_kings, s_goryeo_foreign, s_goryeo_invasions, s_goryeo_noble_crisis, s_goryeo_society, s_gov_compare, s_heritage_places, s_history_books, s_japan_culture, s_japan_rule, s_joseon_art, s_joseon_early_kings, s_joseon_early_people, s_joseon_late_kings, s_joseon_late_society, s_joseon_late_taxes, s_joseon_offices, s_korean_war, s_kpg_flow, s_land_system, s_later_three_kingdoms, s_liberation_flow, s_modern_culture, s_modern_reforms, s_monks_thought, s_musin_rulers, s_nambuk_compare, s_newspapers, s_overseas_bases, s_patriotic_movements, s_prehistory, s_sahwa_flow, s_silhak, s_silla_late, s_three_wars, s_treaties, s_unification_policy, s_unification_war]
  .sort((a, b) => FC_ERA_ORDER.indexOf(a.era) - FC_ERA_ORDER.indexOf(b.era) || firstYear(a) - firstYear(b))
export const fcSheetById = new Map(FC_SHEETS.map(s => [s.id, s]))
export const FC_EXAM_TOTAL = new Set(FC_SHEETS.flatMap(s => s.exams)).size
