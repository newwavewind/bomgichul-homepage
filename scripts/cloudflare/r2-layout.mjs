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
];

// data/ 전체는 비공개 버킷(DATA_BUCKET)에 같은 상대 경로로 둔다. 유료 자료가 섞여 있어 공개 주소를 열지 않는다.
export const STATIC_BUCKET = "bomgichul-homepage-static";
export const DATA_BUCKET = "bomgichul-homepage-data";
