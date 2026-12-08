import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";

/**
 * 서버가 읽는 data/ 파일과 public/ 자산을 한곳에서 읽는다.
 *
 * - Cloudflare Workers: data/ 는 R2 비공개 버킷(DATA_BUCKET), public/ 은 정적 자산(ASSETS)에서 읽는다.
 *   파일 시스템이 없기 때문이다. data/ 키는 data/ 아래 상대 경로 그대로다(scripts/cloudflare/sync-r2.mjs).
 * - Vercel·next dev·빌드 중 미리 그리기: 바인딩이 없으니 예전처럼 저장소 파일을 fs 로 읽는다.
 *
 * data/ 에는 유료 자료가 있어 공개 주소로 받아 오는 길은 두지 않는다.
 */

type R2ObjectLike = { arrayBuffer(): Promise<ArrayBuffer> };
type R2BucketLike = { get(key: string): Promise<R2ObjectLike | null> };
type FetcherLike = { fetch(input: string): Promise<Response> };
type CloudflareEnvLike = { DATA_BUCKET?: R2BucketLike; ASSETS?: FetcherLike };

const unzip = promisify(gunzip);

/**
 * 저장소 뿌리. process.cwd() 를 바로 쓰면 빌드 추적(nft)이 data/·public/ 전체를 모든 경로에 끌어넣는다
 * (Vercel 함수 크기 초과·scripts/verify-release-routes.mjs 실패). 필요한 파일은 next.config.ts 의
 * outputFileTracingIncludes 에 경로별로 적는다.
 */
function projectRoot(): string {
  return (globalThis as { process?: { cwd(): string } }).process?.cwd() ?? ".";
}

function cloudflareEnv(): CloudflareEnvLike | undefined {
  const context = (globalThis as Record<symbol, { env?: CloudflareEnvLike } | undefined>)[
    Symbol.for("__cloudflare-context__")
  ];
  return context?.env;
}

/** Cloudflare 에서 돌고 있고 data/ 를 R2 에서 읽을 수 있는가 */
export function readsDataFromR2(): boolean {
  return Boolean(cloudflareEnv()?.DATA_BUCKET);
}

function normalize(relativePath: string): string {
  const key = relativePath.split(path.sep).join("/").replace(/^\/+/, "");
  if (!key || key.split("/").some(part => part === ".." || part === "")) {
    throw new Error(`잘못된 data 경로: ${relativePath}`);
  }
  return key;
}

/** data/ 아래 파일을 읽는다. 없으면 null. */
export async function readDataFile(relativePath: string): Promise<Uint8Array | null> {
  const key = normalize(relativePath);
  const bucket = cloudflareEnv()?.DATA_BUCKET;
  if (bucket) {
    const object = await bucket.get(key);
    return object ? new Uint8Array(await object.arrayBuffer()) : null;
  }
  try {
    return await readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ projectRoot(), "data", key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** 없으면 ENOENT 오류를 던지는 판(예전 readFile 과 같은 동작). */
export async function readDataFileOrThrow(relativePath: string): Promise<Uint8Array> {
  const bytes = await readDataFile(relativePath);
  if (bytes) return bytes;
  const error = new Error(`ENOENT: data/${relativePath}`) as NodeJS.ErrnoException;
  error.code = "ENOENT";
  throw error;
}

export async function readDataText(relativePath: string): Promise<string | null> {
  const bytes = await readDataFile(relativePath);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

/** data/ 아래 .json.gz 를 풀어 JSON 으로. 없으면 null. */
export async function readDataJsonGz<T>(relativePath: string): Promise<T | null> {
  const bytes = await readDataFile(relativePath);
  if (!bytes) return null;
  return JSON.parse((await unzip(bytes)).toString("utf8")) as T;
}

/** 없으면 ENOENT 오류를 던지는 판. */
export async function readDataJsonGzOrThrow<T>(relativePath: string): Promise<T> {
  const bytes = await readDataFileOrThrow(relativePath);
  return JSON.parse((await unzip(bytes)).toString("utf8")) as T;
}

/**
 * 큰 묶음을 Cloudflare 에서 조각(shard)으로 읽는다. 워커 메모리(128MB)에 40MB 짜리 JSON 을 통째로 풀지 않기 위해서다.
 * 조각은 scripts/cloudflare/build-data-shards.mjs 가 만들어 R2 의 shards/<name>/<번호>.json.gz 에 둔다.
 * 같은 해시를 그 스크립트에서도 쓴다.
 */
export function shardOf(key: string, count: number): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return String(hash % count).padStart(3, "0");
}

export async function readDataShard<T>(name: string, key: string, count: number): Promise<Record<string, T> | null> {
  return readDataJsonGz<Record<string, T>>(`shards/${name}/${shardOf(key, count)}.json.gz`);
}

/** public/ 아래 파일(정적 자산)을 읽는다. 예: "brand/whale-og-background.png" */
export async function readPublicFile(relativePath: string): Promise<Uint8Array> {
  const key = normalize(relativePath);
  const assets = cloudflareEnv()?.ASSETS;
  if (assets) {
    const response = await assets.fetch(`https://assets.local/${key.split("/").map(encodeURIComponent).join("/")}`);
    if (!response.ok) throw new Error(`public/${key} 를 읽지 못함(${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  }
  return readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ projectRoot(), "public", key));
}
