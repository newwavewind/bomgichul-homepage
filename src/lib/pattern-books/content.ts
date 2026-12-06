import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { cache } from "react";
import { findPatternBook } from "./catalog";
import type {
  PatternBook, PatternBookContents, PatternEdition, PatternExamReference, PatternRule, PatternSection,
} from "./types";

const decompress = promisify(gunzip);

export const readPatternBook = cache(async (site: string, id: string): Promise<PatternBook | null> => {
  const entry = findPatternBook(site, id);
  if (!entry) return null;
  const file = join(process.cwd(), "data", "pattern-books", `${entry.site}--${entry.id}.json.gz`);
  return JSON.parse((await decompress(await readFile(file))).toString("utf8"));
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

export function patternSectionForViewer(book: PatternBook, id: string, entitled: boolean) {
  for (const [index, volume] of book.volumes.entries()) {
    const section = volume.sections.find(entry => entry.id === id);
    if (!section) continue;
    if (entitled) return { title: section.title, section };
    if (!isFreePatternVolume(index)) return { title: section.title, section: undefined };
    return {
      title: section.title,
      section: {
        ...section,
        references: sampleReferences(section.references),
        rules: section.rules.map(rule => ({ ...rule, references: sampleReferences(rule.references) })),
      },
    };
  }
  return null;
}
