import Link from "next/link";

export const englishStudyLinks = [
  { title: "구문 올인원", href: "/english/concepts/gong9" },
  { title: "기출 단어장", href: "/english/wordbook" },
] as const;

export function EnglishStudyLinks() {
  return (
    <nav className="mt-2 grid grid-cols-2 gap-2 @[360px]:grid-cols-3" aria-label="공무원 영어 학습 도구">
      {englishStudyLinks.map(({ title, href }) => (
        <Link key={href} href={href} prefetch={false}
          className="flex h-11 w-full min-w-0 items-center justify-center whitespace-nowrap rounded-[12px] border border-mist bg-paper px-2 text-center text-[12.5px] font-semibold text-carbon transition-colors hover:bg-snow @[420px]:px-3 @[420px]:text-sm">
          {title}
        </Link>
      ))}
    </nav>
  );
}
