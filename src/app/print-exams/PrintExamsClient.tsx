"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamPrintPicker } from "@/components/exam/ExamPrintPicker";
import type { ExamPrintEdition } from "@/lib/exam-print-batch";

type AvailableExam = { id: string; title: string };
type LoadedExam = {
  examId: string;
  examLabel: string;
  editions: ExamPrintEdition[];
};

const examCache = new Map<string, LoadedExam>();

export function PrintExamsClient({
  available,
  description,
}: {
  available: readonly AvailableExam[];
  description: string;
}) {
  const searchParams = useSearchParams();
  const examId = searchParams.get("exam") ?? "";
  const subject = searchParams.get("subject") ?? undefined;
  const year = searchParams.get("year") ?? undefined;
  const session = searchParams.get("session") ?? undefined;

  const selectedMeta = available.find((item) => item.id === examId);
  const [loaded, setLoaded] = useState<LoadedExam | null>(() =>
    selectedMeta ? (examCache.get(selectedMeta.id) ?? null) : null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selectedMeta) return;
    const cached = examCache.get(selectedMeta.id);
    if (cached) {
      const frame = window.requestAnimationFrame(() => {
        setLoaded(cached);
        setFailed(false);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    const controller = new AbortController();
    void fetch(`/api/print-exams?exam=${encodeURIComponent(selectedMeta.id)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as LoadedExam;
      })
      .then((data) => {
        examCache.set(selectedMeta.id, data);
        setLoaded(data);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [selectedMeta]);

  const activeData = selectedMeta && loaded?.examId === selectedMeta.id ? loaded : null;
  const initialEdition = activeData?.editions.find(
    (entry) =>
      entry.subject === subject && String(entry.year) === year && entry.session === session,
  );

  return (
    <>
      <h1 className="mt-6 font-display text-heading font-bold text-ink">
        {selectedMeta ? `${selectedMeta.title} 기출문제·해설 출력` : "기출문제·해설 출력"}
      </h1>
      <p className="mb-6 mt-2 text-sm text-fog">{description}</p>
      {selectedMeta ? (
        activeData ? (
          <ExamPrintPicker
            key={
              initialEdition
                ? JSON.stringify([
                    activeData.examId,
                    initialEdition.subject,
                    initialEdition.year,
                    initialEdition.session,
                  ])
                : activeData.examId
            }
            examLabel={activeData.examLabel}
            editions={activeData.editions}
            initialEdition={initialEdition}
          />
        ) : failed ? (
          <div className="rounded-2xl border border-mist bg-paper p-6 text-sm text-smoke">
            출력 목록을 불러오지 못했어요. 새로고침해 다시 시도해 주세요.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-11 w-56 animate-pulse rounded-xl bg-surface" />
            <div className="grid gap-4 rounded-2xl border border-mist bg-paper p-5 sm:grid-cols-3">
              <div className="h-16 animate-pulse rounded-xl bg-surface" />
              <div className="h-16 animate-pulse rounded-xl bg-surface" />
              <div className="h-16 animate-pulse rounded-xl bg-surface" />
            </div>
          </div>
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {available.map(({ id, title }) => (
            <Link
              key={id}
              href={`/print-exams?exam=${id}`}
              className="rounded-xl border border-mist bg-paper px-4 py-3 font-display font-semibold text-ink hover:border-ios-blue"
            >
              {title}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
