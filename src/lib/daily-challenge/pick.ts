/** 날짜별로 같은 문제 묶음을 재현하고, 전체 문제를 한 번씩 소진한 뒤에만 다시 출제한다. */

const DAILY_SCHEDULE_EPOCH = "2026-01-01";
export const DAILY_ARCHIVE_START_DATE = DAILY_SCHEDULE_EPOCH;
// The previous schedule remains intact for submitted attempts and open quiz tabs.
export const DAILY_ROTATION_START_DATE = "2026-10-17";

export function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function seededOrder<T>(items: T[], seedKey: string): T[] {
  const arr = [...items];
  let seed = hashString(seedKey) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function dayNumber(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function orderedUniqueIds(ids: string[], salt: string): string[] {
  return seededOrder([...new Set(ids)], `${salt}:daily-order:v2`);
}

function legacyDailyIds(
  ids: string[],
  dateKey: string,
  salt: string,
  count: number,
  pageOffset = 0,
): string[] {
  if (count <= 0 || ids.length === 0) return [];
  const ordered = orderedUniqueIds(ids, salt);
  const take = Math.min(count, ordered.length);
  const start = positiveModulo(
    (dayNumber(dateKey) - dayNumber(DAILY_SCHEDULE_EPOCH) + pageOffset) * take,
    ordered.length,
  );
  return Array.from(
    { length: take },
    (_, index) => ordered[(start + index) % ordered.length],
  );
}

/**
 * 순환 구간. 첫 구간은 DAILY_ROTATION_START_DATE 부터 늘 하던 대로 섞은 바퀴를 잇는다.
 * 문제 모음이 바뀌는 날(뒤 구간의 from)부터는 앞 구간에서 「돌던 바퀴의 아직 안 나온 문제」와
 * 새로 들어온 문제를 함께 섞어 먼저 내고(이어 받기), 그다음부터 새 모음 전체로 바퀴를 돈다.
 * 그래서 지난 날짜의 출제는 그대로이고, 돌던 바퀴의 「다 돌기 전엔 다시 안 나옴」도 지켜진다.
 */
export type DailyRotationPhase = { from: string; ids: string[] };
export type DailyRotation = DailyRotationPhase[];
type DailyIdSource = string[] | DailyRotation;

function isRotation(source: DailyIdSource): source is DailyRotation {
  return source.length > 0 && typeof source[0] === "object";
}

type Segment = { start: number; list: string[] };
type Stream = {
  unique: string[];
  take: number;
  at(position: number): string | undefined;
  /** position 이 든 바퀴(또는 이어 받기)에서 position 부터 끝까지 */
  rest(position: number): string[];
};

function nextCycle(previous: string[], unique: string[], seedKey: string, tailCount: number) {
  const shuffled = seededOrder(unique, seedKey);
  // A day can straddle two cycles. Keep its two halves distinct.
  const previousTail = new Set(previous.slice(-tailCount));
  return [
    ...shuffled.filter((id) => !previousTail.has(id)),
    ...shuffled.filter((id) => previousTail.has(id)),
  ];
}

/**
 * 한 구간의 출제 줄. legacyTail 은 첫 구간 — 2026-10-17 부터 써 온 바퀴 규칙을 한 글자도 바꾸지 않는다.
 */
function makeStream(
  unique: string[],
  count: number,
  salt: string,
  seedPrefix: string,
  carry: string[],
  legacyTail: boolean,
): Stream {
  const take = Math.min(count, unique.length);
  const segments: Segment[] = carry.length ? [{ start: 0, list: carry }] : [];
  let cycles = 0;
  const pushCycle = () => {
    const previous = segments[segments.length - 1];
    const start = previous ? previous.start + previous.list.length : 0;
    const seedKey = `${salt}:${seedPrefix}cycle:${cycles}`;
    let list: string[];
    if (!previous) {
      list = seededOrder(unique, seedKey);
    } else {
      const tailCount = legacyTail
        ? unique.length % take || Math.min(take, unique.length)
        : start % take || Math.min(take, previous.list.length);
      list = nextCycle(previous.list, unique, seedKey, tailCount);
    }
    cycles += 1;
    segments.push({ start, list });
  };
  const segmentAt = (position: number): Segment | null => {
    if (position < 0) return null;
    for (;;) {
      const last = segments[segments.length - 1];
      if (last && position < last.start + last.list.length) break;
      if (unique.length === 0) return null;
      pushCycle();
    }
    for (let index = segments.length - 1; index >= 0; index--) {
      if (position >= segments[index].start) return segments[index];
    }
    return null;
  };
  return {
    unique,
    take,
    at(position) {
      const segment = segmentAt(position);
      return segment ? segment.list[position - segment.start] : undefined;
    },
    rest(position) {
      const segment = segmentAt(position);
      return segment ? segment.list.slice(position - segment.start) : [];
    },
  };
}

const streamCache = new WeakMap<DailyRotation, Map<string, Stream[]>>();

function rotationStream(rotation: DailyRotation, phaseIndex: number, salt: string, count: number): Stream {
  let bySalt = streamCache.get(rotation);
  if (!bySalt) {
    bySalt = new Map();
    streamCache.set(rotation, bySalt);
  }
  const cacheKey = `${salt}\u0000${count}`;
  let streams = bySalt.get(cacheKey);
  if (!streams) {
    streams = [];
    bySalt.set(cacheKey, streams);
  }
  for (let index = streams.length; index <= phaseIndex; index++) {
    const phase = rotation[index];
    const unique = [...new Set(phase.ids)];
    if (index === 0) {
      streams.push(makeStream(unique, count, salt, "", [], true));
      continue;
    }
    const before = streams[index - 1];
    const beforePhase = rotation[index - 1];
    const boundary = (dayNumber(phase.from) - dayNumber(beforePhase.from)) * before.take;
    const keep = new Set(unique);
    const seenBefore = new Set(before.unique);
    const carry = seededOrder(
      [
        ...before.rest(boundary).filter((id) => keep.has(id)),
        ...unique.filter((id) => !seenBefore.has(id)),
      ],
      `${salt}:${phase.from}:carry`,
    );
    streams.push(makeStream(unique, count, salt, `${phase.from}:`, carry, false));
  }
  return streams[phaseIndex];
}

function phaseIndexOn(rotation: DailyRotation, dateKey: string) {
  let found = -1;
  rotation.forEach((phase, index) => {
    if (phase.from <= dateKey) found = index;
  });
  return found;
}

/** 순환 구간들에서 그날의 문제(첫 구간 시작 전이면 빈 목록). */
export function pickRotationIds(
  rotation: DailyRotation,
  dateKey: string,
  salt: string,
  count: number,
): string[] {
  if (count <= 0) return [];
  const phaseIndex = phaseIndexOn(rotation, dateKey);
  if (phaseIndex < 0) return [];
  const stream = rotationStream(rotation, phaseIndex, salt, count);
  if (stream.take === 0) return [];
  const firstPosition =
    (dayNumber(dateKey) - dayNumber(rotation[phaseIndex].from)) * stream.take;
  return Array.from({ length: stream.take }, (_, offset) => stream.at(firstPosition + offset)).filter(
    (id): id is string => typeof id === "string",
  );
}

/** 그날 출제에 쓰이는 문제 id 목록 */
export function dailyIdsOn(source: DailyIdSource, dateKey: string): string[] {
  if (!isRotation(source)) return source;
  const phaseIndex = phaseIndexOn(source, dateKey);
  return source[Math.max(0, phaseIndex)]?.ids ?? [];
}

function allIds(source: DailyIdSource): Set<string> {
  return isRotation(source) ? new Set(source.flatMap((phase) => phase.ids)) : new Set(source);
}

function lastPhaseStart(source: DailyIdSource): string {
  return isRotation(source) ? source[source.length - 1].from : DAILY_ROTATION_START_DATE;
}

function largestPhase(source: DailyIdSource): number {
  return isRotation(source)
    ? Math.max(0, ...source.map((phase) => new Set(phase.ids).size))
    : new Set(source).size;
}

/** A continuous stream of shuffled cycles. Every ID appears once per cycle. */
export function pickDailyIds(
  source: DailyIdSource,
  dateKey: string,
  salt: string,
  count: number,
  pageOffset = 0,
): string[] {
  if (count <= 0 || source.length === 0) return [];
  if (dateKey < DAILY_ROTATION_START_DATE || pageOffset !== 0) {
    return legacyDailyIds(dailyIdsOn(source, dateKey), dateKey, salt, count, pageOffset);
  }
  const rotation = isRotation(source)
    ? source
    : [{ from: DAILY_ROTATION_START_DATE, ids: source }];
  return pickRotationIds(rotation, dateKey, salt, count);
}

export type DailyPick = { id: string; nextDateKey: string | null };

/** The next planned official appearance for each question in today's set. */
export function pickDailyIdsWithNextDate(
  currentIds: DailyIdSource,
  futureIds: DailyIdSource,
  dateKey: string,
  salt: string,
  count: number,
  pageOffset = 0,
): DailyPick[] {
  const current = pickDailyIds(currentIds, dateKey, salt, count, pageOffset);
  const future = allIds(futureIds);
  const remaining = new Set(current.filter((id) => future.has(id)));
  const nextDates = new Map<string, string>();
  const daysUntilRotation = Math.max(
    0,
    dayNumber(DAILY_ROTATION_START_DATE) - dayNumber(dateKey),
  );
  const daysUntilLastPhase = Math.max(
    0,
    dayNumber(lastPhaseStart(futureIds)) - dayNumber(dateKey),
  );
  const cycleDays = Math.ceil(largestPhase(futureIds) / Math.max(1, count));
  const horizon =
    daysUntilRotation +
    2 * cycleDays +
    3 +
    (isRotation(futureIds) && futureIds.length > 1 ? daysUntilLastPhase + cycleDays : 0);
  for (let daysAhead = 1; daysAhead <= horizon && remaining.size; daysAhead++) {
    const nextDate = shiftDateKey(dateKey, daysAhead);
    if (nextDate < DAILY_ROTATION_START_DATE) continue;
    for (const id of pickDailyIds(futureIds, nextDate, salt, count)) {
      if (remaining.delete(id)) nextDates.set(id, nextDate);
    }
  }
  return current.map((id) => ({ id, nextDateKey: nextDates.get(id) ?? null }));
}

/** Days of daily sets needed to encounter every requested ID from a date. */
export function daysToCoverDailyIds(
  ids: DailyIdSource,
  targets: string[],
  fromDate: string,
  salt: string,
  count: number,
): number {
  const known = allIds(ids);
  const remaining = new Set(targets.filter((id) => known.has(id)));
  if (remaining.size === 0) return 0;
  const start = fromDate < DAILY_ROTATION_START_DATE
    ? DAILY_ROTATION_START_DATE
    : fromDate;
  const cycleDays = Math.ceil(largestPhase(ids) / Math.max(1, count));
  const daysUntilLastPhase = Math.max(0, dayNumber(lastPhaseStart(ids)) - dayNumber(start));
  const horizon =
    2 * cycleDays +
    3 +
    (isRotation(ids) && ids.length > 1 ? daysUntilLastPhase + cycleDays : 0);
  for (let day = 0; day < horizon; day++) {
    for (const id of pickDailyIds(ids, shiftDateKey(start, day), salt, count)) {
      remaining.delete(id);
    }
    if (remaining.size === 0) return day + 1;
  }
  return horizon;
}
