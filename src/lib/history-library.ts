import "server-only";
import { readDataJsonGzOrThrow, readDataShard, readsDataFromR2 } from "./server-data";
import { memoResolved } from "./resolved-memo";
import type { HistoryCatalogue, HistoryPerson, HistorySource, RecordKind } from "./history-library-model";

async function readArchive<T>(name: string): Promise<T> {
  return readDataJsonGzOrThrow<T>(`history-library/${name}`);
}

// records.json.gz 는 풀면 18MB 라 Cloudflare 에서는 조각으로 읽는다(scripts/cloudflare/build-data-shards.mjs).
const RECORD_SHARDS = 64;

export const getHistoryCatalogue = memoResolved(() => readArchive<HistoryCatalogue>("catalogue.json.gz"));

const getRecords = memoResolved(async () => {
  const value = await readArchive<{ sources: HistorySource[]; people: HistoryPerson[] }>("records.json.gz");
  return {
    sources: new Map(value.sources.map(item => [item.id, item])),
    people: new Map(value.people.map(item => [item.id, item])),
  };
});

export async function findHistoryRecord(kind: RecordKind, id: string) {
  if (readsDataFromR2()) {
    const key = `${kind}:${id}`;
    const shard = await readDataShard<HistorySource | HistoryPerson>("history-records", key, RECORD_SHARDS);
    return shard && Object.hasOwn(shard, key) ? shard[key] : null;
  }
  return (await getRecords())[kind].get(id) ?? null;
}
