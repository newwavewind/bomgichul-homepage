import "server-only";
import path from "node:path";
import { readDataFile } from "./server-data";

const mediaTypes: Record<string, string> = {
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml",
};

export async function readHistoryLibraryImage(file: string) {
  const type = mediaTypes[path.extname(file).toLowerCase()];
  if (!type || !/^[a-z0-9][a-z0-9_.-]+$/i.test(file)) return null;
  const bytes = await readDataFile(`history-library/media/${file}`);
  return bytes ? { bytes: new Uint8Array(bytes), type } : null;
}
