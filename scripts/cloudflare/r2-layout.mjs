// Cloudflare 로 옮길 때 R2 에 두는 묶음. 워커(cloudflare/worker.ts)와 동기화 스크립트가 함께 쓴다.
// public/ 아래 이 폴더들은 워커 정적 자산에서 빠지고, 같은 주소로 R2(STATIC_BUCKET)에서 내보낸다.
export const STATIC_PREFIXES = [
  "exam-print",
  "exam-print-answer-pages",
  "exam-figures",
  "exam-materials",
  "exam",
  "audio",
  "lecture-boards",
  "japanese",
  "bible-english",
];

// data/ 전체는 비공개 버킷(DATA_BUCKET)에 같은 상대 경로로 둔다. 유료 자료가 섞여 있어 공개 주소를 열지 않는다.
export const STATIC_BUCKET = "bomgichul-homepage-static";
export const DATA_BUCKET = "bomgichul-homepage-data";

/**
 * 빌드 파일(/_next/static)의 R2 열쇠. [[...section]] 같은 이름의 「...」은 Cloudflare API 방화벽이 막아(12-24) 밑줄로 바꾼다.
 * 올리는 쪽(sync-r2.mjs)과 내주는 쪽(cloudflare/static-r2.ts)이 함께 쓴다.
 * @param {string} key
 */
export const nextStaticKey = key => key.replaceAll("...", "___");
