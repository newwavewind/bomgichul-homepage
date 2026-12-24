"use client";

import { useEffect } from "react";
import { reserveNavigationReload } from "@/lib/navigation-recovery";

export default function PageError({ error }: { error: Error }) {
  useEffect(() => {
    if (reserveNavigationReload(error)) window.location.reload();
  }, [error]);

  return (
    <section role="alert" lang="ko" style={{
      margin: "auto", boxSizing: "border-box", maxWidth: 480, padding: "72px 22px",
      lineHeight: 1.65, fontFamily: "system-ui, sans-serif", wordBreak: "keep-all",
    }}>
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>페이지를 열지 못했어요</h1>
      <p style={{ margin: "10px 0 24px" }}>연결 상태를 확인하고 다시 시도해 주세요.</p>
      <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
        <button type="button" onClick={() => window.location.reload()} style={{
          padding: "12px 20px", border: 0, borderRadius: 12, background: "#1455ce",
          color: "white", font: "inherit", cursor: "pointer",
        }}>다시 불러오기</button>
        <button type="button" onClick={() => window.location.assign("/")} style={{
          border: 0, color: "inherit", background: "none", padding: "12px 0",
          font: "inherit", cursor: "pointer", textDecoration: "underline",
        }}>봄기출 홈</button>
      </div>
    </section>
  );
}
