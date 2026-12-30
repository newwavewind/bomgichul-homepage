import Link from "next/link";

export const historyLibraryLinks = [
  { key: "sources", title: "사료 모음집", href: "/history/library?view=sources" },
  { key: "people", title: "인물 사전", href: "/history/library?view=people" },
  { key: "map", title: "역사 지도", href: "/history/map" },
  { key: "flow", title: "흐름·비교 노트", href: "/history/flow" },
] as const;

export function HistoryLibraryLinks() {
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 @[360px]:grid-cols-3">
      {historyLibraryLinks.map(({ key, title, href }) => (
        <Link key={key} href={href} prefetch={false}
          className="flex h-11 w-full min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[12px] border border-mist bg-paper px-2 text-center text-[12.5px] font-semibold text-carbon transition-colors hover:bg-snow @[420px]:px-3 @[420px]:text-sm">
          {title}
        </Link>
      ))}
    </div>
  );
}
