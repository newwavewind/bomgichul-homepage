'use client'
// @ts-nocheck — 앱(사료한국사) HistoryMapScreen.jsx 를 scripts/sync-history-map.mjs 가 옮긴 파일. 여기서 고치지 말고 앱을 고친 뒤 다시 옮긴다.
// 역사 지도 — 지도 목록·지도 한 장(공통 화면 HistoryMapView)·장소 사전·인물 발자취·지도 문제를 잇는 화면
// 개항기·대한 제국 지도도 2026-12-30부터 다른 지도와 같은 꼴(maps/gaehang.js)로 그린다(따로 만든 개항기 화면·사건 흐름·제도 비교표는 뺐다)
import { useEffect, useMemo } from 'react'
import ScreenHeaderD4 from './webShims'
import { useNativeBackHandler } from './webShims'
import { ERA_LABELS, ERA_ORDER, MAP_CATALOG, mapById } from './mapData'
import HistoryMapView from './HistoryMapView'
import HistoryMapQuiz from './HistoryMapQuiz'
import HistoryPlaceDict, { PlaceDetail, placeIndex, placeIndexAll } from './HistoryPlaceDict'
import HistoryPlaceHunt from './HistoryPlaceHunt'
import HistoryPersonTrails, { trailCount } from './HistoryPersonTrails'
import MapMiniQuiz from './MapMiniQuiz'
import { buildQuestions } from '@/lib/history-map/data/quiz'
import { withScreenBoundary, LockNotice, LockedMore } from './webShims'

// 지도 목록 — 시대순(시대별 묶음) / 기출 빈출순(걸린 기출 문항 수)
function MapCatalog({ sort, onSort, onOpen, onQuiz, onHunt, quizCount }) {
  const ready = MAP_CATALOG.filter(item => item.ready)
  const sorted = sort === 'freq'
    ? [...MAP_CATALOG].sort((a, b) => b.examCount - a.examCount || b.score - a.score)
    : [...MAP_CATALOG].sort((a, b) => ERA_ORDER.indexOf(a.era) - ERA_ORDER.indexOf(b.era) || a.year - b.year)
  const card = (item, rank) => (
    <button key={item.id} type="button" className={`hmc-card${item.ready ? '' : ' is-soon'}${item.locked ? ' is-locked' : ''}`} disabled={!item.ready} onClick={() => onOpen(item.id)}>
      {rank ? <span className="hmc-card__rank">{rank}</span> : null}
      <span className="hmc-card__body">
        <span className="hmc-card__era">{ERA_LABELS[item.era]} · {item.kind}</span>
        <span className="hmc-card__t">{item.title}</span>
      </span>
      <span className="hmc-card__n">
        <span><b>{item.examCount}</b> 문항</span>
        {item.locked ? <em>PRO</em> : item.ready ? null : <em>준비 중</em>}
      </span>
    </button>
  )
  return (
    <section className="hmc">
      <div className="hmc-sort" role="radiogroup" aria-label="정렬">
        {[{ id: 'era', label: '시대순' }, { id: 'freq', label: '기출 빈출순' }].map(item => (
          <button key={item.id} type="button" role="radio" aria-checked={sort === item.id} className={`hmc-sort__btn${sort === item.id ? ' is-on' : ''}`} onClick={() => onSort(item.id)}>{item.label}</button>
        ))}
      </div>
      <p className="hmc-note">지도 {MAP_CATALOG.length}장 가운데 {ready.length}장을 열었어요. 숫자는 그 지도에 걸린 기출 문항 수예요.</p>
      {sort === 'freq'
        ? <div className="hmc-list">{sorted.map((item, i) => card(item, i + 1))}</div>
        : ERA_ORDER.filter(era => sorted.some(item => item.era === era)).map(era => (
          <div key={era} className="hmc-group">
            <p className="hmc-group__t">{ERA_LABELS[era]}</p>
            <div className="hmc-list">{sorted.filter(item => item.era === era).map(item => card(item))}</div>
          </div>
        ))}
      <p className="hmc-group__t hmc-all__t">모든 지도에서 풀기</p>
      {quizCount ? (
        <button type="button" className="hmq-entry hmq-entry--all" onClick={onQuiz}>
          <span className="hmq-entry__k">(가)(나)(다)(라)</span>
          <span className="hmq-entry__t">지도 문제 풀기</span>
          <span className="hmq-entry__d">이름을 가린 지도에서 그 일이 일어난 곳을 골라요 · {quizCount}문제</span>
        </button>
      ) : null}
      {onHunt ? (
        <button type="button" className="hmq-entry hmq-entry--hunt" onClick={onHunt}>
          <span className="hmq-entry__k">손끝으로 짚기</span>
          <span className="hmq-entry__t">숨은 장소 찾기</span>
          <span className="hmq-entry__d">이름 없는 지도에서 「강화도」를 직접 짚어요 · 가까울수록 높은 점수</span>
        </button>
      ) : null}
    </section>
  )
}

function HistoryMapScreen({
  exams = [], settings = null, state, onChange, onBack, isExamLocked,
  onOpenExam, onOpenPerson, onOpenSaryo,
}) {
  const mapId = state?.mapId ?? null
  const current = mapId ? mapById.get(mapId) : null
  const quiz = state?.quiz ?? null
  const hunt = Boolean(state?.hunt)
  const trails = Boolean(state?.trails)
  const tab = state?.tab === 'places' || state?.tab === 'trails' ? state.tab : 'maps'
  const placeKey = state?.placeKey ?? null
  const placeEntry = useMemo(() => (placeKey ? placeIndexAll().find(p => p.id === placeKey) : null), [placeKey])
  const screenKey = [mapId ?? '', quiz ?? '', hunt ? 'h' : '', trails ? 't' : '', state?.trailId ?? '', tab, placeKey ?? ''].join('|')
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
    document.scrollingElement?.scrollTo?.({ top: 0, behavior: 'auto' })
  }, [screenKey])
  const openMapAt = (id, sliceId) => onChange({ quiz: null, hunt: false, placeKey: null, mapId: id, placeId: null, slice: { ...(state?.slice ?? {}), [id]: sliceId } })
  const quizSpecs = useMemo(() => {
    if (!quiz) return []
    if (quiz === 'all') return MAP_CATALOG.filter(item => item.ready && item.spec).map(item => item.spec)
    const one = mapById.get(quiz)?.spec
    return one ? [one] : []
  }, [quiz])
  const allSpecs = useMemo(() => MAP_CATALOG.filter(item => item.ready && item.spec).map(item => item.spec), [])
  const quizTotal = useMemo(() => buildQuestions(allSpecs).length, [allSpecs])
  const examsById = useMemo(() => new Map(exams.map(exam => [exam.id, exam])), [exams])
  const readyMaps = MAP_CATALOG.filter(item => item.ready)
  const readyExamTotal = new Set(readyMaps.flatMap(item => [...item.exams.core, ...item.exams.help, ...item.exams.weak])).size
  const placeId = state?.placeId ?? null

  useNativeBackHandler(() => {
    if (placeKey && (quiz || hunt)) onChange({ placeKey: null })
    else if (quiz) onChange({ quiz: null })
    else if (hunt) onChange({ hunt: false })
    else if (trails) onChange({ trails: false, trailId: null })
    else if (placeKey) onChange({ placeKey: null })
    else if (mapId) onChange({ mapId: null, placeId: null })
    else onBack?.()
  }, true)

  return (
    <div className="app-screen-d4 pb-bottom-nav lux hmap" data-screen="history-map">
      <div className="cc-d4-inner">
        {/* 지도 목록(하단바 탭 첫 화면)에는 뒤로 가기를 두지 않고, 지도를 열었을 때만 ‹ 단추로 목록에 돌아간다 */}
        <ScreenHeaderD4
          titleHighlight={placeEntry && (quiz || hunt) ? '장소 사전' : quiz ? '지도 문제' : hunt ? '숨은 장소 찾기' : trails ? '인물 발자취' : placeEntry ? '장소 사전' : current ? '지도 목록' : '역사 지도'}
          settings={settings}
          onBack={placeEntry && (quiz || hunt) ? () => onChange({ placeKey: null }) : quiz ? () => onChange({ quiz: null }) : hunt ? () => onChange({ hunt: false }) : trails ? () => onChange({ trails: false, trailId: null }) : placeEntry ? () => onChange({ placeKey: null }) : current ? () => onChange({ mapId: null, placeId: null }) : undefined}
          backLabel="지도 목록으로"
        />
        {placeEntry && (quiz || hunt) ? (
          placeEntry.locked ? <LockNotice what={`「${placeEntry.name}」`} /> : <PlaceDetail place={placeEntry} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={openMapAt} onGoPlace={id => onChange({ placeKey: id })} />
        ) : quiz ? (
          <HistoryMapQuiz
            key={quiz}
            specs={quizSpecs}
            title={quiz === 'all' ? '모든 지도에서' : mapById.get(quiz)?.title ?? '지도 문제'}
            examsById={examsById}
            isExamLocked={isExamLocked}
            onOpenExam={onOpenExam}
            onOpenMap={openMapAt}
            onOpenPlace={id => onChange({ placeKey: id })}
          />
        ) : hunt ? (
          <HistoryPlaceHunt examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenPlace={id => onChange({ placeKey: id })} />
        ) : trails ? (
          <HistoryPersonTrails key={state?.trailId ?? 'all'} initialId={state?.trailId} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenPerson={onOpenPerson} />
        ) : placeEntry ? (
          placeEntry.locked ? <LockNotice what={`「${placeEntry.name}」`} /> : <PlaceDetail place={placeEntry} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={openMapAt} onGoPlace={id => onChange({ placeKey: id })} />
        ) : <>
        {current ? (
          <div className="hmc-head">
            <p className="hmc-head__era">{ERA_LABELS[current.era]} · 기출 {current.examCount}문항</p>
            <h2 className="hmc-head__t">{current.title}</h2>
          </div>
        ) : (
          <section className="lux-hero lux-hero--num">
            <p className="lux-kicker">기출에서 출발한 지도</p>
            <div className="lux-num">
              <span className="lux-num__v">{MAP_CATALOG.length}</span>
              <span className="lux-num__t">장의 지도에<br />기출을 묶었어요</span>
            </div>
            <p className="lux-sub">기출 850문항을 모두 읽고 지도와 이어지는 문항을 주제별로 묶었어요. 지금 연 {readyMaps.length}장에 기출 {readyExamTotal}문항이 걸려 있어요.</p>
          </section>
        )}

        {!current ? (
          <>
          <LockedMore />
          <div className="hpd-tabs" role="tablist" aria-label="보기">
            {[['maps', '지도', `${MAP_CATALOG.length}장`], ['places', '장소 사전', `${placeIndexAll().length}곳`], ['trails', '인물 발자취', `${trailCount()}명`]].map(([id, name, sub]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={`hpd-tab${tab === id ? ' is-on' : ''}`} onClick={() => onChange({ tab: id })}>{name}<small>{sub}</small></button>
            ))}
          </div>
          {tab === 'places' ? <HistoryPlaceDict onOpenPlace={id => onChange({ placeKey: id })} /> : tab === 'trails' ? <HistoryPersonTrails examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenPerson={onOpenPerson} /> : (
          <MapCatalog sort={state?.sort ?? 'era'} onSort={sort => onChange({ sort })} onOpen={id => onChange({ mapId: id, placeId: null })} onQuiz={() => onChange({ quiz: 'all' })} onHunt={() => onChange({ hunt: true })} quizCount={quizTotal} />
          )}
          </>
        ) : current?.locked ? (
          <LockNotice what={`「${current.title}」 지도`} />
        ) : current?.spec ? (<>
          <HistoryMapView
            spec={current.spec}
            sliceId={state?.slice?.[mapId]}
            onSlice={id => onChange({ slice: { ...(state?.slice ?? {}), [mapId]: id }, placeId: null })}
            placeId={placeId}
            onPlace={id => onChange({ placeId: id })}
            examsById={examsById}
            isExamLocked={isExamLocked}
            onOpenExam={onOpenExam}
            onOpenPerson={onOpenPerson}
            onOpenSaryo={onOpenSaryo}
          />
          <MapMiniQuiz key={current.id} spec={current.spec} mapId={current.id} mapTitle={current.title} examsById={examsById} isExamLocked={isExamLocked} onOpenExam={onOpenExam} onOpenMap={openMapAt} onOpenPlace={id => onChange({ placeKey: id })} onOpenTrail={id => onChange({ trails: true, trailId: id })} />
          </>
        ) : null}

        </>}

        <p className="hmap-credit">지도 바탕: Natural Earth(퍼블릭 도메인).</p>
      </div>
    </div>
  )
}

export default withScreenBoundary(HistoryMapScreen, '역사 지도')
