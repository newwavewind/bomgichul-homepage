"use client";
/* eslint-disable react-hooks/set-state-in-effect, @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { randomId } from "@/lib/random-id";
import { ChatGlyph } from "@/components/chat/ChatUiKit";
import {
  isBrokenAvatarUrl,
  markBrokenAvatarUrl,
  normalizeAvatarUrl,
} from "@/lib/chat/avatar-cache";

type Profile = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  status_message: string | null;
  profile_background_url: string | null;
};
type Media = {
  id: string;
  kind: "avatar" | "background";
  file_path: string;
  created_at: string;
};

export function ChatProfileModal({
  profileId,
  myUserId,
  onClose,
}: {
  profileId: string;
  myUserId: string;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const [failedBg, setFailedBg] = useState<string | null>(null);
  const [failedGalleryIds, setFailedGalleryIds] = useState<Record<string, boolean>>({});
  const avatarInput = useRef<HTMLInputElement>(null);
  const backgroundInput = useRef<HTMLInputElement>(null);
  const isMine = profileId === myUserId;

  const load = useCallback(async () => {
    const s = createClient();
    const [{ data: p }, { data: m }, { data: admin }, followRes] = await Promise.all([
      s
        .from("profiles")
        .select("id,nickname,avatar_url,status_message,profile_background_url")
        .eq("id", profileId)
        .single(),
      s
        .from("profile_media")
        .select("id,kind,file_path,created_at")
        .eq("user_id", profileId)
        .order("created_at", { ascending: false })
        .limit(32),
      s.rpc("is_profile_admin", { p_user_id: profileId }),
      profileId !== myUserId
        ? s
            .from("profile_follows")
            .select("following_id")
            .eq("follower_id", myUserId)
            .eq("following_id", profileId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (p) {
      setProfile(p as Profile);
      setStatus(p.status_message ?? "");
    }
    setMedia((m ?? []) as Media[]);
    setIsAdmin(Boolean(admin));
    setFollowing(Boolean(followRes.data));
  }, [profileId, myUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFollow = async () => {
    if (isMine || followBusy) return;
    setFollowBusy(true);
    setError(null);
    const { data, error: followError } = await createClient().rpc(
      "toggle_profile_follow",
      { p_following_id: profileId },
    );
    if (followError) setError(followError.message);
    else setFollowing(Boolean(data));
    setFollowBusy(false);
  };

  const upload = async (file: File, kind: "avatar" | "background") => {
    if (
      !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
        file.type,
      )
    ) {
      setError("JPG, PNG, WebP, GIF 사진만 사용할 수 있어요.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("사진은 10MB 이하로 선택해주세요.");
      return;
    }
    setBusy(true);
    setError(null);
    const s = createClient(),
      ext =
        file.name
          .split(".")
          .pop()
          ?.replace(/[^a-z0-9]/gi, "") || "jpg",
      path = `${myUserId}/${kind}-${randomId()}.${ext}`;
    const { error: u } = await s.storage
      .from("profile-media")
      .upload(path, file, { contentType: file.type });
    if (!u) {
      const { data: row, error: i } = await s
        .from("profile_media")
        .insert({ user_id: myUserId, kind, file_path: path })
        .select("id")
        .single();
      if (!i && row) {
        const url = `/api/profile-media/${row.id}`;
        await s
          .from("profiles")
          .update(
            kind === "avatar"
              ? { avatar_url: url }
              : { profile_background_url: url },
          )
          .eq("id", myUserId);
        if (kind === "avatar") {
          const avatars = media.filter((x) => x.kind === "avatar");
          if (avatars.length >= 30) {
            const old = avatars.slice(29);
            await s.storage
              .from("profile-media")
              .remove(old.map((x) => x.file_path));
            await s
              .from("profile_media")
              .delete()
              .in(
                "id",
                old.map((x) => x.id),
              );
          }
        }
        await load();
      }
    } else setError(u.message);
    setBusy(false);
  };

  const saveStatus = async () => {
    setBusy(true);
    await createClient()
      .from("profiles")
      .update({ status_message: status.trim().slice(0, 80) || null })
      .eq("id", myUserId);
    await load();
    setEditing(false);
    setBusy(false);
  };

  const removePhoto = async (item: Media) => {
    if (!isMine) return;
    const s = createClient();
    await s.storage.from("profile-media").remove([item.file_path]);
    await s.from("profile_media").delete().eq("id", item.id);
    const mediaUrl = `/api/profile-media/${item.id}`;
    markBrokenAvatarUrl(mediaUrl);
    if (profile?.avatar_url === mediaUrl)
      await s.from("profiles").update({ avatar_url: null }).eq("id", myUserId);
    if (profile?.profile_background_url === mediaUrl)
      await s.from("profiles").update({ profile_background_url: null }).eq("id", myUserId);
    await load();
  };

  const avatars = media.filter((x) => x.kind === "avatar" && !failedGalleryIds[x.id]);
  const avatarUrl = normalizeAvatarUrl(profile?.avatar_url);
  const bgUrl = normalizeAvatarUrl(profile?.profile_background_url);
  const showAvatarImg = Boolean(avatarUrl && !isBrokenAvatarUrl(avatarUrl) && failedAvatar !== avatarUrl);
  const showBgImg = Boolean(bgUrl && !isBrokenAvatarUrl(bgUrl) && failedBg !== bgUrl);
  const tone = (profile?.nickname?.codePointAt(0) ?? 0) % 8;

  return (
    <div
      className="chat-sheet-backdrop fixed inset-0 z-[95] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <section
        className="chat-sheet chat-profile-sheet max-h-[92dvh] w-full max-w-md overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 overflow-hidden bg-gradient-to-br from-sky-200/80 via-indigo-200/75 to-violet-200/80 dark:from-sky-900/60 dark:via-indigo-900/60 dark:to-violet-900/60">
          {showBgImg ? (
            <img
              src={bgUrl!}
              alt="프로필 배경"
              referrerPolicy="no-referrer"
              onError={() => {
                markBrokenAvatarUrl(bgUrl);
                setFailedBg(bgUrl);
              }}
              className="h-full w-full object-cover"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-black/15" />
          <button
            type="button"
            onClick={onClose}
            aria-label="프로필 닫기"
            className="chat-focus absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/50"
          >
            <ChatGlyph name="close" className="h-4 w-4" />
          </button>
          {isMine ? (
            <button
              type="button"
              onClick={() => backgroundInput.current?.click()}
              className="chat-focus absolute bottom-3.5 right-3.5 rounded-full bg-black/40 px-3.5 py-1.5 text-[11.5px] font-semibold text-white backdrop-blur-md transition hover:bg-black/55"
            >
              배경 꾸미기
            </button>
          ) : null}
        </div>
        <div className="relative px-6 pb-6 text-center">
          <button
            type="button"
            disabled={!isMine || busy}
            onClick={() => avatarInput.current?.click()}
            data-tone={tone}
            className="chat-avatar -mt-12 inline-flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--chat-surface)] text-3xl font-bold shadow-lg"
          >
            {showAvatarImg ? (
              <img
                src={avatarUrl!}
                alt="프로필 사진"
                referrerPolicy="no-referrer"
                onError={() => {
                  markBrokenAvatarUrl(avatarUrl);
                  setFailedAvatar(avatarUrl);
                }}
                onLoad={(e) => {
                  if (e.currentTarget.naturalWidth === 0) {
                    markBrokenAvatarUrl(avatarUrl);
                    setFailedAvatar(avatarUrl);
                  }
                }}
                className="h-full w-full object-cover"
              />
            ) : (
              (profile?.nickname || "?").slice(0, 1).toUpperCase()
            )}
          </button>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <h2 className="text-[19px] font-bold tracking-tight text-ink">
              {profile?.nickname}
            </h2>
            {isAdmin ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm"
                style={{ background: "var(--chat-accent-grad)" }}
                title="봄기출 공식 운영자 계정"
              >
                <ChatGlyph name="check" className="h-3 w-3" />
                운영자
              </span>
            ) : null}
          </div>
          {editing ? (
            <div className="mt-3 flex gap-2">
              <input
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                maxLength={80}
                className="min-w-0 flex-1 px-3.5 py-2 text-[13.5px]"
                placeholder="상태 메시지"
              />
              <button
                type="button"
                onClick={() => void saveStatus()}
                className="chat-primary px-4 text-[13px]"
              >
                저장
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!isMine}
              onClick={() => setEditing(true)}
              className="mt-1.5 min-h-7 text-[13px] text-smoke hover:text-ink"
            >
              {profile?.status_message ||
                (isMine
                  ? "상태 메시지를 입력해 보세요"
                  : "상태 메시지가 없어요")}
            </button>
          )}
          {error ? <p className="mt-2 text-[12px] text-[var(--chat-danger)]">{error}</p> : null}
          {!isMine ? (
            <button
              type="button"
              disabled={busy || followBusy}
              onClick={() => void toggleFollow()}
              className={`mt-4 w-full ${
                following
                  ? "chat-pill-btn chat-pill-btn--ghost h-10 text-[13px]"
                  : "chat-primary text-[13.5px]"
              }`}
            >
              {followBusy ? "…" : following ? "팔로잉 중" : "팔로우"}
            </button>
          ) : null}
          <div className="mt-6 border-t border-[var(--chat-border)] pt-5 text-left">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-bold text-ink">
                사진첩 <span className="font-semibold text-fog">{avatars.length}/30</span>
              </h3>
              <p className="text-[11px] text-fog">회원에게만 공개</p>
            </div>
            {avatars.length ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {avatars.map((x) => (
                  <div key={x.id} className="group relative overflow-hidden rounded-xl">
                    <img
                      src={`/api/profile-media/${x.id}`}
                      alt="이전 프로필"
                      onError={() =>
                        setFailedGalleryIds((prev) => ({ ...prev, [x.id]: true }))
                      }
                      className="aspect-square w-full object-cover"
                    />
                    {isMine ? (
                      <button
                        type="button"
                        onClick={() => void removePhoto(x)}
                        aria-label="사진 삭제"
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75"
                      >
                        <ChatGlyph name="close" className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-[12.5px] text-fog">
                저장된 프로필 사진이 없어요.
              </p>
            )}
          </div>
        </div>
        <input
          ref={avatarInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f, "avatar");
            e.target.value = "";
          }}
        />
        <input
          ref={backgroundInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f, "background");
            e.target.value = "";
          }}
        />
      </section>
    </div>
  );
}
