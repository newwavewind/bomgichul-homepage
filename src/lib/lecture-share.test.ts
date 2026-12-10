import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LECTURE_BOARD_IMAGE_IDS, lectureBoardImage } from "./lecture-share";

describe("칠판 강의 공유 그림", () => {
  it("목록이 public/lecture-boards 폴더와 같다", () => {
    const files = readdirSync(path.join(process.cwd(), "public/lecture-boards"))
      .filter((name) => name.endsWith("-board-v1.jpg"))
      .map((name) => name.slice(0, -"-board-v1.jpg".length))
      .sort();
    expect([...LECTURE_BOARD_IMAGE_IDS].sort()).toEqual(files);
  });

  it("그림이 있는 강의만 주소를 낸다", () => {
    expect(lectureBoardImage("police-gcU101_1")).toBe("/lecture-boards/police-gcU101_1-board-v1.jpg");
    expect(lectureBoardImage("fire-haU101")).toBe("/lecture-boards/fire-haU101-board-v1.jpg");
    // 공인중개사 강의는 그림이 없어 예전 주소(…-board-v1.png)가 404 였다 — 이제 기본 공유 그림을 쓴다.
    expect(lectureBoardImage("civilRightsChange")).toBeUndefined();
    expect(lectureBoardImage("police-gcU101_4")).toBeUndefined();
  });
});
