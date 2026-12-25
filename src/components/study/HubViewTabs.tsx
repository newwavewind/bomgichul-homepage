"use client";

export function HubViewTabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (next: T) => void;
  options: readonly { value: T; label: string }[];
  ariaLabel: string;
}) {
  const layout =
    options.length === 3
      ? "inline-grid w-fit grid-cols-3 rounded-full"
      : options.length === 2
        ? "inline-grid w-fit grid-cols-2 rounded-full"
        : "inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-2xl sm:rounded-full";

  return (
    <div
      className={`${layout} border border-mist bg-paper p-1 shadow-[var(--shadow-button)]`}
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`whitespace-nowrap rounded-full px-3.5 py-2 font-display text-body-sm font-semibold transition-colors sm:px-4 ${
            value === option.value
              ? "bg-carbon text-paper"
              : "text-smoke hover:bg-snow hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function HubFavoritesEmpty({ hint }: { hint?: string }) {
  return (
    <p className="rounded-[16px] border border-dashed border-mist bg-snow/60 px-5 py-8 text-center font-display text-body-sm leading-6 text-smoke">
      {hint ?? "별을 눌러 자주 보는 과목을 모아 두세요."}
    </p>
  );
}
