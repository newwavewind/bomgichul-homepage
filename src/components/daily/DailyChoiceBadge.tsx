type DailyChoiceBadgeTone = "default" | "selected" | "incorrect";

const toneClasses: Record<DailyChoiceBadgeTone, string> = {
  default: "border-[color:light-dark(#D6E7FA,var(--color-mist))] bg-[color:light-dark(#F7FBFF,var(--color-snow))] text-[color:light-dark(#007AFF,var(--color-carbon))]",
  selected: "border-[#007AFF] bg-[#007AFF] text-white",
  incorrect: "border-[color:light-dark(#C42952,#6D6377)] bg-[color:light-dark(#C42952,#30303D)] text-[color:light-dark(#FFFFFF,#EAD3DF)]",
};

export function DailyChoiceBadge({
  label,
  tone = "default",
}: {
  label: string;
  tone?: DailyChoiceBadgeTone;
}) {
  // Render circled numerals as full-size digits inside the badge's own circle.
  const displayLabel = label.normalize("NFKC");

  return (
    <span
      className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-sm font-semibold leading-none transition-colors ${toneClasses[tone]}`}
    >
      {displayLabel}
    </span>
  );
}
