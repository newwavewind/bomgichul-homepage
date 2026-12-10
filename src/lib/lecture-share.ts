/** Share cards always use the matching lecture's real opening board. */
export const LECTURE_SHARE_DESCRIPTION = '음성과 판서로 공부하는 공인중개사 칠판 강의.';

/**
 * public/lecture-boards 에 판서 그림이 실제로 있는 강의(소방·경찰 미리보기 강의).
 * 공인중개사 강의는 그림이 없어 예전처럼 주소를 만들면 404 였다(카카오 공유 준비 때 미리 받아 콘솔 404).
 * 폴더와 이 목록이 어긋나면 lecture-share.test.ts 가 깨진다.
 */
export const LECTURE_BOARD_IMAGE_IDS: ReadonlySet<string> = new Set([
  "fire-haU101",
  "fire-haU102",
  "fire-haU103",
  "fire-sbU101_1",
  "fire-sbU101_3",
  "fire-sbU101_4",
  "fire-slU101_1",
  "fire-slU101_2",
  "fire-slU101_3",
  "police-gcU101_1",
  "police-gcU101_2",
  "police-gcU101_3",
  "police-hnU101_1",
  "police-hnU101_2",
  "police-hnU101_3",
  "police-hsU101_1",
  "police-hsU101_2",
  "police-hsU101_3",
]);

/** 그 강의의 판서 그림 주소. 그림이 없으면 undefined — 공유 단추가 사이트 기본 공유 그림을 쓴다. */
export function lectureBoardImage(lectureId: string): string | undefined {
  if (!LECTURE_BOARD_IMAGE_IDS.has(lectureId)) return undefined;
  return `/lecture-boards/${encodeURIComponent(lectureId)}-board-v1.jpg`;
}
