import images from "@/data/realestate-original-exam-materials.json";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { ExamTrackMaterial } from "@/lib/exam-track/types";

type ImageEntry = {
  file: string;
  width: number;
  height: number;
  promptSuffix?: string;
  promptLength?: number;
  fullPrompt?: boolean;
  includesItemLabels?: boolean;
  /** 선지가 그림인 문항(2026 부동산학개론 33번의 수식 선지) — 선지 번호별 원본 그림 */
  choiceImages?: Record<string, { file: string; width: number; height: number }>;
};

export type RealestateOriginalMaterial = {
  figure: ExamTrackMaterial;
  promptSuffix?: string;
  promptLength?: number;
  fullPrompt?: boolean;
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
    promptLength: image.promptLength,
    fullPrompt: image.fullPrompt,
    includesItemLabels: image.includesItemLabels,
    ...(image.choiceImages
      ? { choiceImages: Object.fromEntries(Object.entries(image.choiceImages).map(([key, row]) => [key, `/exam-materials/${row.file}`])) }
      : {}),
  };
}

/**
 * 선지가 그림인 문항은 보기마다 원본 그림을 붙인다 — 글(옮겨 적은 식)은 화면 읽기·검색용으로 남는다.
 * 고르기 전에는 발문 아래 원본 식 묶음 그림이 선지를 다 보여 주므로 선지 단추는 번호만 두고,
 * 선지 그림은 채점 뒤에만 보인다(`imageAfterReveal`) — 앱(choicesInImage·choiceImages)과 같다.
 */
export function withOriginalChoiceImages<T extends { key: string }>(
  items: readonly T[],
  original: RealestateOriginalMaterial | undefined,
): (T & { image?: string; imageAfterReveal?: boolean })[] {
  const images = original?.choiceImages;
  if (!images) return [...items];
  return items.map((item) => (images[item.key] ? { ...item, image: images[item.key], imageAfterReveal: true } : item));
}

/** 문제 전체와 자료 부분을 구분해 학습 화면과 매일 10문제에 같은 범위를 쓴다. */
export function realtorReadingSource(original: RealestateOriginalMaterial) {
  const { figure, promptLength, fullPrompt } = original;
  return {
    pictures: [{ ...figure, originalPaper: Boolean(fullPrompt), displayWidth: figure.width }],
    cut: promptLength,
    full: fullPrompt,
  };
}
