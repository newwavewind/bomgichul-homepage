import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pcJson } from "@/lib/pc-access/session";
import { patternBookAccess } from "@/lib/pattern-books/access";
import { isFreePatternVolume, readPatternBook } from "@/lib/pattern-books/content";

const imageFormats: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  avif: "image/avif",
};

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string; book: string; section: string; file: string }> },
) {
  const { site, book: id, section: sectionId, file } = await params;
  if (site !== "firefighter" || !/^[A-Za-z0-9_-]+(?:\.[a-f0-9]{8})?\.(?:webp|png|jpe?g|avif)$/.test(file)) {
    return pcJson({ error: "자료가 없습니다." }, 404);
  }
  const book = await readPatternBook(site, id);
  if (!book) return pcJson({ error: "자료가 없습니다." }, 404);

  const part = book.volumes.findIndex(volume => volume.sections.some(section => section.id === sectionId));
  const section = book.volumes[part]?.sections.find(candidate => candidate.id === sectionId);
  const path = `/api/pc-access/pattern-book-figures/${site}/${id}/${sectionId}/${file}`;
  if (!section || !section.rules.some(rule => rule.figures?.some(figure => figure.src === path))) {
    return pcJson({ error: "자료가 없습니다." }, 404);
  }
  if (!isFreePatternVolume(part)) {
    const access = await patternBookAccess(book.offerIds);
    if (access !== "granted") return pcJson({ error: "PC Pro 열람 권한이 필요합니다." },
      access === "login" ? 401 : access === "connect" ? 403 : 503);
  }

  try {
    const bytes = await readFile(join(process.cwd(), "data", "pattern-books", "media", book.site, book.id, file));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": imageFormats[file.split(".").at(-1)!],
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return pcJson({ error: "자료가 없습니다." }, 404);
    throw error;
  }
}
