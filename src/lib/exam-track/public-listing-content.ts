import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { CommunityScope } from "@/types/database";

/**
 * Check the public, unfiltered listing. A failed lookup is unknown, not empty,
 * so a temporary database failure must not remove an existing page from search.
 *
 * Community boards exclude resource (duplicated in /archive) and app-only
 * bug/feedback reports, matching getPublicContentUrls() in sitemap.ts so that
 * exams without actual community discussions are not indexed as duplicate lists.
 */
export const hasPublicListingContent = cache(async function hasPublicListingContent(
  scope: CommunityScope,
  kind: "community" | "archive",
): Promise<boolean | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createPublicClient();
    let query = supabase
      .from("posts")
      .select("id")
      .eq("community_scope", scope)
      .limit(1);

    if (kind === "archive") {
      query = query.eq("category", "resource");
    } else {
      query = query.not("category", "in", "(bug,feedback,resource)");
    }

    const { data, error } = await query;
    if (error || data === null) return null;
    return data.length > 0;
  } catch {
    return null;
  }
});

/**
 * Check whether an exam's public study diary has at least one published entry.
 * Confirmed empty diaries are marked noindex until study entries are posted.
 */
export const hasPublicDiaryContent = cache(async function hasPublicDiaryContent(
  scope: CommunityScope,
): Promise<boolean | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("study_diaries")
      .select("id")
      .eq("community_scope", scope)
      .limit(1);

    if (error || data === null) return null;
    return data.length > 0;
  } catch {
    return null;
  }
});
