#!/usr/bin/env node
// Cloudflare 빌드용 next build(webpack). Google Fonts 응답이 가끔 어긋나 next/font 가 실패하므로 그때만 세 번까지 다시 한다.
import { spawnSync } from "node:child_process";

for (let attempt = 1; attempt <= 3; attempt++) {
  const result = spawnSync("npx", ["next", "build", "--webpack"], { stdio: ["inherit", "pipe", "pipe"], encoding: "utf8" });
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  if (result.status === 0) {
    const verify = spawnSync("node", ["scripts/verify-release-routes.mjs"], { stdio: "inherit" });
    process.exit(verify.status ?? 1);
  }
  const output = `${result.stdout}\n${result.stderr}`;
  if (!output.includes("An error occurred in `next/font`") || attempt === 3) process.exit(result.status ?? 1);
  console.warn(`next/font 가 Google Fonts 에서 실패 — 다시 빌드(${attempt + 1}/3)`);
}
