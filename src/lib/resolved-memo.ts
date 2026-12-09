/**
 * 한 번 다 읽은 값만 요청끼리 나눠 쓴다.
 *
 * Cloudflare Workers 에서는 한 요청이 만든 「아직 안 끝난」 Promise 를 다른 요청이 기다리면,
 * 처음 요청이 먼저 끝났을 때 "This promise was created by a request that has since ended" 로 깨진다
 * (2026-12-09 운영에서 500 30건). 그래서 읽는 중에는 요청마다 따로 읽고, 다 읽은 값만 모듈에 남긴다.
 * Node(Vercel·로컬)에서도 그대로 맞게 돈다(동시에 처음 오는 요청이 한 번 더 읽을 뿐).
 */
export function memoResolved<T>(load: () => Promise<T>): () => Promise<T> {
  let done: { value: T } | undefined;
  return async () => {
    if (done) return done.value;
    const value = await load();
    done = { value };
    return value;
  };
}
