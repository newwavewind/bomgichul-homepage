import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The published PDF.js assets are verified against the locked package during build.
    "public/pdfjs/**",
    // Standalone built bundles for embedded language web apps.
    "public/japanese/**",
    "public/bible-english/**",
    // Cursor/Claude worktrees (linting unrelated snapshots can fail)
    ".claude/worktrees/**",
    // Separate Capacitor app project living inside this repo folder.
    "ox-quiz-app/**",
    // Cloudflare(OpenNext) 빌드 산출물
    ".open-next/**",
    ".wrangler/**",
    ".r2-shards/**",
  ]),
]);

export default eslintConfig;
