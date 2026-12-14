import "server-only";
import { cache } from "react";
import { readDataJsonGzOrThrow } from "../server-data";
import { findPatternBook } from "./catalog";
import type {
  PatternBook, PatternBookContents, PatternEdition, PatternExamReference, PatternRule, PatternSaryo,
  PatternSection, PatternSource, PatternSourceArticle,
} from "./types";

export const readPatternBook = cache(async (site: string, id: string): Promise<PatternBook | null> => {
  const entry = findPatternBook(site, id);
  if (!entry) return null;
  return readDataJsonGzOrThrow<PatternBook>(`pattern-books/${entry.site}--${entry.id}.json.gz`);
});

export function patternEdition(value: string | string[] | undefined): PatternEdition {
  return value === "week" || value === "month" ? value : "basic";
}

export function isFreePatternVolume(volumeIndex: number) {
  return volumeIndex === 0;
}

function primaryExamIds(references: readonly PatternExamReference[] = []) {
  return references.filter(reference => !reference.related).map(reference => reference.id.split("#", 1)[0]);
}

function occurrenceCount(rule: PatternRule) {
  return rule.occurrenceCount ?? new Set(primaryExamIds(rule.references)).size;
}

export function patternBookContents(book: PatternBook, entitled: boolean): PatternBookContents {
  const { site, id, title, examTitle, source, subtitle, preface } = book;
  const sections = book.volumes.flatMap(volume => volume.sections);
  const rules = new Map(sections.flatMap(section => section.rules).map(rule => [rule.id, rule]));
  const examIds = new Set([
    ...Array.from(rules.values()).flatMap(rule => primaryExamIds(rule.references)),
    ...sections.flatMap(section => primaryExamIds(section.references)),
  ]);
  return {
    site, id, title, examTitle, source, subtitle, preface,
    patternCount: rules.size,
    threeStarCount: Array.from(rules.values()).filter(rule => occurrenceCount(rule) >= 3).length,
    examCount: examIds.size,
    sectionCount: sections.length,
    volumes: book.volumes.map((volume, index) => {
      const unique = new Map(volume.sections.flatMap(section => section.rules).map(rule => [rule.id, rule]));
      return {
        id: volume.id,
        title: volume.title,
        patternCount: unique.size,
        frequentCount: Array.from(unique.values()).filter(rule => occurrenceCount(rule) >= 2).length,
        sections: volume.sections.map(section => ({
          id: section.id, title: section.title,
          locked: !entitled && !isFreePatternVolume(index),
          patternCount: section.rules.length,
          frequentCount: section.rules.filter(rule => occurrenceCount(rule) >= 2).length,
        })),
      };
    }),
  };
}

function sampleReferences(references?: PatternExamReference[]) {
  return references?.map(reference => reference.proOnly ? {
    id: reference.id, label: reference.label, href: reference.href, related: reference.related, proOnly: true,
  } : reference);
}

/** 관련 사료 — 정본의 id 를 책 카드 모음에서 풀어 보낸다(앱처럼 볼 수 있는 절이면 누구나) */
function withSaryo(rule: PatternRule, cards?: Record<string, PatternSaryo>): PatternRule {
  if (!rule.saryoIds?.length || !cards) return rule;
  const { saryoIds, ...rest } = rule;
  const saryo = saryoIds.flatMap(id => cards[id] ? [cards[id]] : []);
  return saryo.length ? { ...rest, saryo } : rest;
}

type Articles = Record<string, PatternSourceArticle> | undefined;

function sourcesWithArticles(sources: PatternSource[] | undefined, articles: Articles) {
  return sources?.map(source => {
    const article = source.href ? articles?.[source.href] : undefined;
    return article ? { ...source, summary: article.summary, ...(article.facts?.length ? { facts: article.facts } : {}) } : source;
  });
}

/** 한국사 근거 상자 — 근거 글의 시험 범위 요약·사실(책에 한 번만 둔 sourceArticles)을 그 절 근거에만 풀어 보낸다(앱 12-14 근거 상자) */
function withSourceArticles(section: PatternSection, articles: Articles): PatternSection {
  if (!articles) return section;
  return {
    ...section,
    backgroundSources: sourcesWithArticles(section.backgroundSources, articles),
    rules: section.rules.map(rule => ({
      ...rule,
      sources: sourcesWithArticles(rule.sources, articles),
      terms: rule.terms?.map(term => ({ ...term, sources: sourcesWithArticles(term.sources, articles) })),
    })),
  };
}

export function patternSectionForViewer(book: PatternBook, id: string, entitled: boolean) {
  for (const [index, volume] of book.volumes.entries()) {
    const found = volume.sections.find(entry => entry.id === id);
    if (!found) continue;
    if (!entitled && !isFreePatternVolume(index)) return { title: found.title, section: undefined };
    const section = withSourceArticles(found, book.sourceArticles);
    if (entitled) return { title: section.title, section: { ...section, rules: section.rules.map(rule => withSaryo(rule, book.saryoCards)) } };
    return {
      title: section.title,
      section: {
        ...section,
        references: sampleReferences(section.references),
        rules: section.rules.map(rule => withSaryo({ ...rule, references: sampleReferences(rule.references) }, book.saryoCards)),
      },
    };
  }
  return null;
}
