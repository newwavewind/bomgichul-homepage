"use client";

import { useState } from "react";

type Profile = { id: string; nickname: string; avatar_url: string | null };

export function ContactButton({ profile, className }: { profile: Profile; className: string }) {
  const [waiting, setWaiting] = useState(false);
  function start() {
    const event = new CustomEvent("bomgichul:contact-support", { detail: profile, cancelable: true });
    setWaiting(window.dispatchEvent(event));
  }
  return <>
    <button className={className} type="button" onClick={start}>운영자와 채팅하기</button>
    {waiting && <p role="status" className="mt-2 text-sm">채팅을 준비하고 있어요. 잠시 후 다시 눌러 주세요.</p>}
  </>;
}
