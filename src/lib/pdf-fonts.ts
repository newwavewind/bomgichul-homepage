import path from "node:path";
import { Font } from "@react-pdf/renderer";
import { readPublicFile, readsDataFromR2 } from "@/lib/server-data";

export const PDF_FONT_FAMILY = "NotoSansKR";

let fontsRegistered: Promise<void> | undefined;

/**
 * PDF 요청이 외부 네트워크 상태에 좌우되지 않도록 배포 자산의 글꼴을 사용한다.
 * Vercel 은 public/ 파일 경로로, Cloudflare Workers 는 파일 시스템이 없어 정적 자산을 읽어 data URL 로 넘긴다.
 */
export function ensurePdfFontsRegistered(): Promise<void> {
  return fontsRegistered ??= register().catch((error) => {
    fontsRegistered = undefined;
    throw error;
  });
}

async function register() {
  const fromAssets = async (file: string) =>
    `data:font/ttf;base64,${Buffer.from(await readPublicFile(`fonts/${file}`)).toString("base64")}`;
  const onWorkers = readsDataFromR2();

  Font.register({
    family: PDF_FONT_FAMILY,
    fonts: [
      {
        src: onWorkers
          ? await fromAssets("NotoSansKR-Regular.ttf")
          : path.join(process.cwd(), "public/fonts/NotoSansKR-Regular.ttf"),
        fontWeight: "normal",
      },
      {
        src: onWorkers
          ? await fromAssets("NotoSansKR-Bold.ttf")
          : path.join(process.cwd(), "public/fonts/NotoSansKR-Bold.ttf"),
        fontWeight: "bold",
      },
    ],
  });
}
