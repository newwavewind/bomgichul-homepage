import "server-only";
import { canLinkPcSubject } from "@/lib/pc-access/catalog";
import { hasPcPro } from "@/lib/pc-access/pro";
import { getPcViewer } from "@/lib/pc-access/session";
import type { PatternBookAccess } from "./types";

export async function patternBookAccess(offerIds: readonly string[]): Promise<PatternBookAccess> {
  try {
    const viewer = await getPcViewer();
    if (!viewer) return "login";
    const entitlements = await Promise.allSettled(offerIds.filter(canLinkPcSubject)
      .map(offer => hasPcPro(viewer.id, offer, viewer.beta)));
    if (entitlements.some(result => result.status === "fulfilled" && result.value)) return "granted";
    if (!entitlements.length || entitlements.some(result => result.status === "rejected")) return "unavailable";
    return "connect";
  } catch {
    return "unavailable";
  }
}
