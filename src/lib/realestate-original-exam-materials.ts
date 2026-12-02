import images from "@/data/realestate-original-exam-materials.json";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { ExamTrackMaterial } from "@/lib/exam-track/types";

type ImageEntry = {
  file: string;
  width: number;
  height: number;
  promptSuffix?: string;
  includesItemLabels?: boolean;
  /** 선지가 그림인 문항(2026 부동산학개론 33번의 수식 선지) — 선지 번호별 원본 그림 */
  choiceImages?: Record<string, { file: string; width: number; height: number }>;
};

export type RealestateOriginalMaterial = {
  figure: ExamTrackMaterial;
  promptSuffix?: string;
  includesItemLabels?: boolean;
  /** 선지 번호 → 원본 선지 그림 주소 */
  choiceImages?: Record<string, string>;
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
    ...(image.choiceImages
      ? { choiceImages: Object.fromEntries(Object.entries(image.choiceImages).map(([key, row]) => [key, `/exam-materials/${row.file}`])) }
      : {}),
  };
}

/** 선지가 그림인 문항은 보기마다 원본 그림을 붙인다 — 글(옮겨 적은 식)은 화면 읽기·검색용으로 남는다 */
export function withOriginalChoiceImages<T extends { key: string }>(
  items: readonly T[],
  original: RealestateOriginalMaterial | undefined,
): (T & { image?: string })[] {
  const images = original?.choiceImages;
  if (!images) return [...items];
  return items.map((item) => (images[item.key] ? { ...item, image: images[item.key] } : item));
}
