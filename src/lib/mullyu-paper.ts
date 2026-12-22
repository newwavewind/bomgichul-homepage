import index from "@/data/mullyuPaperIndex.json";
import type { ExamTrackMaterial } from "@/lib/exam-track/types";

export function mullyuPaper(id?: string): ExamTrackMaterial | undefined {
  if (!id || !Object.hasOwn(index, id)) return;
  const [name, width, height, page] = index[id as keyof typeof index];
  const folder = "/exam/mullyu/original/";
  return { image: folder + name, width: Number(width), height: Number(height),
    displayWidth: Number(width), pdf: folder + "materials.pdf#page=" + page };
}
