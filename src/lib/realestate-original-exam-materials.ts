import images from "@/data/realestate-original-exam-materials.json";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { ExamTrackMaterial } from "@/lib/exam-track/types";

type ImageEntry = {
  file: string;
  width: number;
  height: number;
  promptSuffix?: string;
  includesItemLabels?: boolean;
};

export type RealestateOriginalMaterial = {
  figure: ExamTrackMaterial;
  promptSuffix?: string;
  includesItemLabels?: boolean;
};

const index: Record<string, ImageEntry> = images;

export function getRealestateOriginalMaterial(
  question: Pick<ExamQuestion, "subject" | "year" | "questionNo">,
): RealestateOriginalMaterial | undefined {
  const image = index[`${question.subject}-${question.year}-q${question.questionNo}`];
  if (!image) return undefined;
  return {
    figure: {
      image: `/exam-materials/${image.file}`,
      width: image.width,
      height: image.height,
      originalPaper: true,
    },
    promptSuffix: image.promptSuffix,
    includesItemLabels: image.includesItemLabels,
  };
}
