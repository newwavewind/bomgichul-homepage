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
  const cols =
    options.length === 3 ? "grid-cols-3" : options.length === 2 ? "grid-cols-2" : "grid-cols-1";

  return (
    <div
      className={`inline-grid w-fit ${cols} rounded-full border border-mist bg-paper p-1 shadow-[var(--shadow-button)]`}
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-full px-4 py-2 font-display text-body-sm font-semibold transition-colors sm:px-5 ${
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
