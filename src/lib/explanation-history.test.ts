import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { explanationHistoryPrefix, loadExplanationHistory, type ExplanationVersion } from "./explanation-history";

const root = process.cwd();
const historyDir = path.join(root, "public", "explanation-history");
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const index: Record<string, string[]> = readJson(path.join(historyDir, "index.json"));
const names = readdirSync(historyDir).filter((file) => file !== "index.json").map((file) => file.replace(/\.json$/, "")).sort();

type Slot = { explanation?: string; explanationVersion?: number };
type Exam = Slot & { id?: string; year: number; questionNo: number; items?: (Slot & { key: string })[]; comboChoices?: ((Slot & { no: number }) | string)[] };

/** 화면이 쓰는 문항 데이터에서 버전이 달린 해설을 모두 모은다 */
function versionedSlots() {
  const found = new Map<string, Slot>();
  const dataDir = path.join(root, "src", "data");
  for (const dir of readdirSync(dataDir, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    for (const file of readdirSync(path.join(dataDir, dir.name)).filter((name) => name.endsWith(".json"))) {
      const text = readFileSync(path.join(dataDir, dir.name, file), "utf8");
      if (!text.includes('"explanationVersion"')) continue;
      const data = JSON.parse(text);
      for (const exam of (Array.isArray(data) ? data : data.exams) as Exam[]) {
        const id = exam.id ?? `${file.replace(/\.json$/, "")}-${exam.year}-${exam.questionNo}`;
        const add = (key: string, slot: Slot) => {
          if (slot.explanationVersion === undefined) return;
          expect(found.has(`${id}::${key}`), `${id}::${key} 겹침`).toBe(false);
          found.set(`${id}::${key}`, slot);
        };
        add("@short", exam);
        exam.items?.forEach((item) => add(item.key, item));
        exam.comboChoices?.forEach((choice) => { if (typeof choice === "object") add(`@combo-${choice.no}`, choice); });
      }
    }
  }
  return found;
}

describe("해설 기록", () => {
  const slots = versionedSlots();
  const histories = new Map<string, { name: string; versions: ExplanationVersion[] }>();
  for (const name of names) {
    for (const [id, versions] of Object.entries(readJson(path.join(historyDir, `${name}.json`)) as Record<string, ExplanationVersion[]>)) {
      expect(histories.has(id), `${id} 겹침`).toBe(false);
      histories.set(id, { name, versions });
    }
  }

  it("버전이 달린 선지와 기록이 하나씩 짝을 이룬다", () => {
    expect(slots.size).toBeGreaterThan(4000);
    expect([...histories.keys()].sort()).toEqual([...slots.keys()].sort());
  });

  it("화면의 해설은 기록의 마지막 글과 같고, 버전은 V1부터 빠짐없이 이어진다", () => {
    const wrong: string[] = [];
    for (const [id, { versions }] of histories) {
      const slot = slots.get(id);
      const last = versions.at(-1);
      if (versions.length < 2 || slot?.explanation !== last?.text || slot?.explanationVersion !== last?.v) wrong.push(id);
      versions.forEach((entry, i) => {
        const complete = entry.v === i + 1 && entry.text.trim() && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(entry.at);
        const explained = i === 0 || (entry.kind && entry.reason && entry.basis);
        if (!complete || !explained) wrong.push(`${id} V${entry.v}`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it("문항 id 앞머리로 기록 파일을 찾을 수 있다", () => {
    const lost = [...histories].filter(([id, { name }]) => !index[explanationHistoryPrefix(id) ?? ""]?.includes(name)).map(([id]) => id);
    expect(lost).toEqual([]);
  });

  describe("불러오기", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("실패한 뒤 다시 부르면 최신 글부터 돌려준다", async () => {
      const [id, { versions }] = [...histories][0];
      const [examId, key] = id.split("::");
      vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
      await expect(loadExplanationHistory(examId, key)).rejects.toThrow();
      vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(readJson(path.join(root, "public", url)))));
      const list = await loadExplanationHistory(examId, key);
      expect(list).toEqual([...versions].reverse());
      expect(await loadExplanationHistory(examId, "없는 선지")).toEqual([]);
    });
  });
});
