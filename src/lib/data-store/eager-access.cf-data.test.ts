// Cloudflare 빌드에서 src/data/*.json 은 요청 전에 미리 읽어야 꺼낼 수 있다.
// 모듈을 불러오는 순간(맨 위 코드)에 데이터를 건드리면 워커에서 모듈 자체가 깨지므로, 그런 곳이 없는지 본다.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dataStoreState } from "./state";

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx)$/.test(name) && !/\.test\./.test(name)) out.push(full);
  }
  return out;
}

const dataImport = /['"](?:@\/data\/|(?:\.\.\/)+data\/)[^'"]+\.json['"]|import\(\s*`@\/data\//;
// 페이지·강의 화면은 불러올 때 React 를 그리지 않으니 lib·components 의 데이터 모듈만 본다.
const importers = walk("src")
  .filter(file => !file.startsWith("src/app/") && !file.includes("/lectures/") && !file.endsWith(".worker.ts"))
  .filter(file => dataImport.test(readFileSync(file, "utf8")));

describe("Cloudflare: 모듈을 불러올 때 데이터를 읽지 않는다", () => {
  it.each(importers)("%s", async file => {
    const state = dataStoreState();
    state.mode = "workers";
    state.cache.clear();
    state.cachedBytes = 0;
    try {
      await import(/* @vite-ignore */ `${process.cwd()}/${file}`);
    } finally {
      state.mode = "node";
    }
    expect(true).toBe(true);
  });
});
