import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  isExamFavoriteTarget,
  isHubExamId,
  isHubFavoriteTargetType,
} from "@/lib/hub-favorites";
import type { HubFavorite } from "@/types/database";

export const runtime = "nodejs";

const PRIVATE_HEADERS = { "cache-control": "private, no-store" };

export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get("scope") ?? "";
  const examId = request.nextUrl.searchParams.get("examId") ?? "";

  if (scope !== "exams" && !isHubExamId(examId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }

  const user = await getUser();
  if (!user) {
    return NextResponse.json({ favorites: [] as HubFavorite[] }, { headers: PRIVATE_HEADERS });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ favorites: [] as HubFavorite[] }, { headers: PRIVATE_HEADERS });
  }

  const supabase = await createClient();
  let query = supabase
    .from("hub_favorites")
    .select("id,user_id,exam_id,target_type,target_id,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (scope === "exams") {
    query = query.eq("target_type", "exam");
  } else {
    query = query.eq("exam_id", examId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: "query_failed" }, { status: 500, headers: PRIVATE_HEADERS });
  }

  return NextResponse.json(
    { favorites: (data ?? []) as HubFavorite[] },
    { headers: PRIVATE_HEADERS },
  );
}

export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: PRIVATE_HEADERS });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: PRIVATE_HEADERS });
  }

  let body: { examId?: string; targetType?: string; targetId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }

  const examId = body.examId ?? "";
  const targetType = body.targetType ?? "";
  const targetId = (body.targetId ?? "").trim();
  if (!isHubExamId(examId) || !isHubFavoriteTargetType(targetType) || !targetId) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }
  if (targetType === "exam" && !isExamFavoriteTarget(examId, targetId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hub_favorites")
    .upsert(
      {
        user_id: user.id,
        exam_id: examId,
        target_type: targetType,
        target_id: targetId,
      },
      { onConflict: "user_id,exam_id,target_type,target_id", ignoreDuplicates: true },
    )
    .select("id,user_id,exam_id,target_type,target_id,created_at")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "insert_failed" }, { status: 500, headers: PRIVATE_HEADERS });
  }

  return NextResponse.json(
    { favorite: data as HubFavorite | null },
    { headers: PRIVATE_HEADERS },
  );
}

export async function DELETE(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: PRIVATE_HEADERS });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: PRIVATE_HEADERS });
  }

  const params = request.nextUrl.searchParams;
  const examId = params.get("examId") ?? "";
  const targetType = params.get("targetType") ?? "";
  const targetId = (params.get("targetId") ?? "").trim();
  if (!isHubExamId(examId) || !isHubFavoriteTargetType(targetType) || !targetId) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }
  if (targetType === "exam" && !isExamFavoriteTarget(examId, targetId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: PRIVATE_HEADERS });
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("hub_favorites")
    .delete()
    .eq("user_id", user.id)
    .eq("exam_id", examId)
    .eq("target_type", targetType)
    .eq("target_id", targetId);

  if (error) {
    return NextResponse.json({ error: "delete_failed" }, { status: 500, headers: PRIVATE_HEADERS });
  }

  return NextResponse.json({ ok: true }, { headers: PRIVATE_HEADERS });
}
