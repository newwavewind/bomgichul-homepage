import "server-only";
import { buildSearchRows, fromSearchIndexFile, searchRows, type GlobalSearchResult, type SearchIndexFile, type SearchRow } from "@/lib/global-search";
import { peekData, rememberData } from "@/lib/data-store/state";
import { readDataJsonGz, readsDataFromR2 } from "@/lib/server-data";

/** R2 데이터 버킷의 색인 자리(scripts/cloudflare/build-search-index.mjs → sync-r2.mjs shards). */
export const SEARCH_INDEX_PATH = "shards/search/index.json.gz";
const STORE_KEY = "@search-index";

/**
 * 색인을 읽는다. 운영(Cloudflare)에서는 R2 의 작은 색인 한 파일(gz 2.6MB)을 읽어,
 * 19개 시험의 과목 JSON 을 모두 읽던 예전 방식(검색마다 2~7초, 데이터 캐시 20MB 를 넘겨 매번 다시 읽음)을 피한다.
 * 읽은 색인은 데이터 캐시(LRU, DATA_CACHE_MB)에 넣어 메모리 예산 안에서 다른 묶음과 함께 관리한다.
 * 다 읽은 값만 나누므로 다른 요청의 Promise 를 기다리지 않는다(Workers 요청 간 Promise 함정).
 */
async function loadRows(): Promise<SearchRow[]> {
  const found = peekData(STORE_KEY);
  if (found) return found.value as SearchRow[];
  if (!readsDataFromR2()) return buildSearchRows();
  const file = await readDataJsonGz<SearchIndexFile>(SEARCH_INDEX_PATH).catch(error => {
    console.warn("search index load failed", String(error));
    return null;
  });
  if (!file || file.v !== 2) return buildSearchRows();
  const rows = fromSearchIndexFile(file);
  let chars = 0;
  for (const row of rows) chars += row.title.length + row.excerpt.length + row.href.length + row.text.length + row.extra.length + 40;
  rememberData(STORE_KEY, rows, chars);
  return rows;
}

export async function searchAllQuestionsFast(query: string, limit = 40): Promise<GlobalSearchResult[]> {
  if (query.trim().length < 2) return [];
  return searchRows(await loadRows(), query, limit);
}
