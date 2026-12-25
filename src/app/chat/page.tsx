import type { Metadata } from "next";
import { FullScreenChatPage } from "@/components/chat/FullScreenChatPage";

export const metadata: Metadata = {
  title: "메신저",
  description: "수험생과 함께 공부하는 봄기출 실시간 메신저 및 과목별 스터디방",
  robots: { index: false, follow: false },
};

export default function ChatPage() {
  return <FullScreenChatPage />;
}
