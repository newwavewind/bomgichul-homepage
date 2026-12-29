import type { ExamTrackMaterial } from "./types";
import ocrIds from "./reading-ocr.json";
import mapping from "./reading-originals.json";

export type ReadingSource = {
  pictures: ExamTrackMaterial[];
  ocr?: boolean;
  cut?: number;
  text?: string;
  full?: boolean;
};
type Entry = [[string, number, number][], number, string?, boolean?];
const candidates = new Set<string>(ocrIds);
const index = mapping as unknown as Record<string, Entry>;

/** One original for one prompt. A complete original includes its own question number. */
export function readingSource(id?: string, existing?: ExamTrackMaterial): ReadingSource | undefined {
  const ocr = Boolean(id && candidates.has(id));
  const entry = id && Object.hasOwn(index, id) ? index[id] : undefined;
  if (existing?.originalPaper || existing?.pdf || existing?.passageTextIsTranscript) {
    return { ocr, pictures: [existing], full: existing.originalPaper };
  }
  if (!entry) return;
  const [pictures, cut, text, full] = entry;
  return {
    pictures: pictures.map(([key, width, height]) => ({
      image: key.startsWith("/") ? key : `/exam/reading/${key}.webp`,
      width, height, displayWidth: width,
    })),
    cut, text, ocr, full,
  };
}

export function splitReadingStem(stem: string, source: ReadingSource) {
  if (source.full) return ["", stem] as const;
  const end = source.cut || stem.split("\n")[0].length;
  return [stem.slice(0, end).trim(), stem.slice(end).trim()] as const;
}
