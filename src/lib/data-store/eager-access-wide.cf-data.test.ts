// 넓게 훑기: src 아래 서버 모듈을 Cloudflare 모드로 불러 보고, 불러오는 순간 src/data 를 읽는 곳을 찾는다.
// 다른 이유(브라우저 전용 API 등)로 못 불러오는 모듈은 건너뛴다. 데이터 때문에 깨지는 것만 실패로 본다.
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DataNotLoadedError, dataStoreState } from "./state";

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.|\.d\.ts$|\.worker\./.test(name)) out.push(full);
  }
  return out;
}

const modules = [...walk("src/lib"), ...walk("src/app"), ...walk("src/components")]
  .filter(file => !file.includes("/lectures/"));

function isDataError(error: unknown): boolean {
  for (let current = error; current; current = (current as { cause?: unknown }).cause) {
    if (current instanceof DataNotLoadedError || (current as Error).name === "DataNotLoadedError") return true;
  }
  return false;
}

describe("Cloudflare: 불러오는 순간 데이터를 읽는 모듈이 없다(넓게)", () => {
  it.each(modules)("%s", async file => {
    const state = dataStoreState();
    state.mode = "workers";
    state.cache.clear();
    state.cachedBytes = 0;
    let failure: unknown;
    try {
      await import(/* @vite-ignore */ `${process.cwd()}/${file}`);
    } catch (error) {
      failure = error;
    } finally {
      state.mode = "node";
    }
    expect(isDataError(failure) ? String(failure) : null).toBeNull();
  });
});
