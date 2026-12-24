"use client";

import PageError from "./error";

export default function GlobalError({ error }: { error: Error }) {
  return (
    <html lang="ko">
      <body style={{ margin: 0, color: "#213958", background: "#f5f8ff" }}>
        <PageError error={error} />
      </body>
    </html>
  );
}
