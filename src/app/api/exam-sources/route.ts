import type { ExamSourcePreview } from '@/lib/exam-source-preview';
import { readDataJsonGzOrThrow, readDataShard, readsDataFromR2 } from '@/lib/server-data';

// 법령 미리보기는 풀면 40MB 가 넘어 Cloudflare 에서는 조각으로 읽는다(scripts/cloudflare/build-data-shards.mjs).
const LAW_SHARDS = 256;
type Collection = 'history' | 'law';
const catalogues = new Map<Collection, Promise<Record<string, ExamSourcePreview>>>();

function readCatalogue(collection: Collection) {
  const cached = catalogues.get(collection);
  if (cached) return cached;
  const catalogue: Promise<Record<string, ExamSourcePreview>> = readDataJsonGzOrThrow<Record<string, ExamSourcePreview>>(
    collection === 'history' ? 'history-source-previews.json.gz' : 'exam-source-previews.json.gz',
  )
    .catch(error => {
      catalogues.delete(collection);
      throw error;
    });
  catalogues.set(collection, catalogue);
  return catalogue;
}

export async function GET(request: Request) {
  const keys = new URL(request.url).searchParams.getAll('key');
  if (!keys.length || keys.length > 30 || keys.some(key => !key || key.length > 180)) {
    return Response.json({ previews: {} }, { status: 400 });
  }
  try {
    const historyKeys = keys.filter(key => key.startsWith('aks:'));
    const lawKeys = keys.filter(key => !key.startsWith('aks:'));
    const collections = [
      { keys: historyKeys, collection: 'history' },
      { keys: lawKeys, collection: 'law' },
    ] as const;
    const groups = await Promise.all(collections.map(async ({ keys, collection }) => {
      if (!keys.length) return [];
      if (collection === 'law' && readsDataFromR2()) {
        const found = await Promise.all(keys.map(async key => {
          const shard = await readDataShard<ExamSourcePreview>('exam-source-previews', key, LAW_SHARDS);
          return shard && Object.hasOwn(shard, key) ? [[key, shard[key]] as const] : [];
        }));
        return found.flat();
      }
      const source = await readCatalogue(collection);
      return keys.flatMap(key => Object.hasOwn(source, key) ? [[key, source[key]] as const] : []);
    }));
    const previews = Object.fromEntries(groups.flat());
    return Response.json({ previews }, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } });
  } catch {
    return Response.json({ previews: {} }, { status: 503 });
  }
}
