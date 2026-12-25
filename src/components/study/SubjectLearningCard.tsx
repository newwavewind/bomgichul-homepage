import type { ReactNode } from "react";
import { PcStudyAction } from "@/components/pc-pro/PcStudyAction";
import type { PcStudyOffer } from "@/lib/pc-access/study-features";
import Link from "next/link";

export type SubjectExtraLink = {
  title: string;
  href: string;
};

export function SubjectLearningCard({
  label,
  badge,
  examCount,
  examHref,
  dailyHref,
  lectureHref,
  cellOffers = [],
  extraLinks = [],
  extraActions,
  favoriteSlot,
}: {
  label: string;
  badge: string;
  examCount: number;
  examHref: string;
  dailyHref?: string;
  lectureHref?: string;
  cellOffers?: PcStudyOffer[];
  extraLinks?: readonly SubjectExtraLink[];
  extraActions?: ReactNode;
  favoriteSlot?: ReactNode;
}) {
  const totalActions =
    1 +
    Number(Boolean(dailyHref)) +
    Number(Boolean(lectureHref)) +
    Number(cellOffers.length > 0) +
    extraLinks.length;

  // 버튼 개수(1~5+)와 카드 너비(@container)에 맞춰 빈 칸 없이 항상 균등 정렬한다.
  // 홀수 개가 2열로 내려갈 때는 대표 버튼(문제 풀기)이 상단 2칸을 채워 아래 보조 버튼이 2×N 대칭을 이룬다.
  const gridColsClass =
    totalActions >= 6
      ? "grid-cols-2 @[520px]:grid-cols-3"
      : totalActions === 5
        ? "grid-cols-2 @[640px]:grid-cols-5"
        : totalActions === 4
          ? "grid-cols-2 @[520px]:grid-cols-4"
          : totalActions === 3
            ? "grid-cols-2 @[360px]:grid-cols-3"
            : totalActions === 2
              ? "grid-cols-2"
              : "grid-cols-1";

  const primarySpanClass =
    totalActions === 5
      ? "col-span-2 @[640px]:col-span-1"
      : totalActions === 3
        ? "col-span-2 @[360px]:col-span-1"
        : totalActions >= 6 && totalActions % 2 === 1
          ? "col-span-2 @[520px]:col-span-1"
          : "";

  const actionClass =
    "flex h-11 w-full min-w-0 items-center justify-center whitespace-nowrap rounded-[12px] px-2 text-center text-[13px] font-semibold transition-colors @[420px]:px-3 @[420px]:text-sm";
  const secondaryActionClass = `${actionClass} border border-[color:light-dark(#9dbbe0,var(--color-mist))] bg-paper text-carbon hover:bg-[color:light-dark(#f4f8fd,color-mix(in_srgb,var(--color-snow)_90%,#f4f8fd))]`;
  return (
    <article className="@container rounded-[20px] border border-[color:light-dark(#d8e3ef,var(--color-mist))] bg-paper p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-colors hover:border-[color:light-dark(#b8cde4,var(--color-mist))]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="font-display text-xs text-fog">{badge}</p>
        {favoriteSlot ? <div className="-mt-1 shrink-0">{favoriteSlot}</div> : null}
      </div>
      <h3 className="font-display text-[22px] font-semibold leading-[1.3] text-ink">
        {label}
      </h3>
      <p className="mt-1.5 font-display text-sm leading-5 text-smoke">
        {examCount > 0 ? `기출 ${examCount}문항` : "연도별 기출과 선지 해설"}
      </p>
      <div className={`mt-5 grid gap-2 ${gridColsClass}`}>
        <Link
          href={examHref}
          className={`${actionClass} ${primarySpanClass} bg-carbon text-paper hover:bg-midnight`}
        >
          문제 풀기
        </Link>
        {dailyHref ? (
          <Link
            href={dailyHref}
            className={secondaryActionClass}
          >
            매일 10문제
          </Link>
        ) : null}
        <PcStudyAction feature="cells" offers={cellOffers} subjectLabel={label}
          className={`${secondaryActionClass} gap-1`} />
        {lectureHref ? (
          <Link
            href={lectureHref}
            aria-label={`${label} 강의 보기`}
            className={secondaryActionClass}
          >
            강의 보기
          </Link>
        ) : null}
        {extraLinks.map(({ title, href }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className={secondaryActionClass}
          >
            {title}
          </Link>
        ))}
      </div>
      {extraActions}
    </article>
  );
}
