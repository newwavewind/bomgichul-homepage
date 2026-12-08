import 'server-only';
import { readDataJsonGz, readDataJsonGzOrThrow, readDataShard, readsDataFromR2 } from '@/lib/server-data';
import { getPcStudyCounts } from './study-context';
import type { GlossaryBook, PcGlossary, PcNotebook, StudyTrap } from './study';

// 큰 묶음은 Cloudflare 에서 조각으로 읽는다(scripts/cloudflare/build-data-shards.mjs 의 SHARD_COUNTS 와 같아야 한다).
const GLOSSARY_SHARDS = 16;
const LABEL_SHARDS = 32;
const TRAP_SHARDS = 64;

export async function readPcNotebook(scope: string, href: string): Promise<PcNotebook | null> {
  if (!getPcStudyCounts(scope)) return null;
  const notes = await readDataJsonGz<Record<string, PcNotebook>>(`pc-pro-notes/${scope}.json.gz`);
  if (!notes) return null;
  return Object.hasOwn(notes, href) ? notes[href] : null;
}

export async function readPcGlossary(scope: string, href: string): Promise<PcGlossary | null> {
  if (!getPcStudyCounts(scope)) return null;
  if (readsDataFromR2()) {
    const shard = await readDataShard<PcGlossary>(`pc-pro-glossary/${scope}`, href, GLOSSARY_SHARDS);
    return shard && Object.hasOwn(shard, href) ? shard[href] : null;
  }
  const book = await readDataJsonGz<GlossaryBook>(`pc-pro-glossary/${scope}.json.gz`);
  if (!book) return null;
  const terms = book.entries[href];
  if (!terms) return null;
  const entries = Object.values(terms).flat();
  const urls = new Set(entries.flatMap(term => term.references?.map(reference => reference.url) ?? []));
  return {
    terms,
    sources: Object.fromEntries([...urls].map(url => [url, book.sources[url] ?? null])),
    related: Object.fromEntries(entries.flatMap(entry =>
      Object.hasOwn(book.related, entry.term) ? [[entry.term, book.related[entry.term]]] : [])),
  };
}

type GlossaryLabels = Record<string, string[]>;
let glossaryLabels: Promise<Record<string, GlossaryLabels>> | undefined;

export async function readPcGlossaryLabels(href: string): Promise<GlossaryLabels> {
  if (readsDataFromR2()) {
    const shard = await readDataShard<GlossaryLabels>('pc-pro-glossary-labels', href, LABEL_SHARDS);
    return shard && Object.hasOwn(shard, href) ? shard[href] : {};
  }
  glossaryLabels ??= readDataJsonGz<Record<string, GlossaryLabels>>('pc-pro-glossary/labels.json.gz')
    .then(value => value ?? {})
    .catch(error => {
      glossaryLabels = undefined;
      throw error;
    });
  const catalog = await glossaryLabels;
  return Object.hasOwn(catalog, href) ? catalog[href] : {};
}

let contextualTraps: Promise<Record<string, Record<string, StudyTrap[]>>> | undefined;

export async function readPcQuestionTraps(scope: string, href: string): Promise<StudyTrap[]> {
  if (readsDataFromR2()) {
    const key = `${scope}|${href}`;
    const shard = await readDataShard<StudyTrap[]>('pc-pro-question-traps', key, TRAP_SHARDS);
    return shard && Object.hasOwn(shard, key) ? shard[key] : [];
  }
  contextualTraps ??= readDataJsonGzOrThrow<Record<string, Record<string, StudyTrap[]>>>('pc-pro-question-traps.json.gz')
    .catch(error => {
      contextualTraps = undefined;
      throw error;
    });
  const catalog = await contextualTraps;
  return catalog[scope]?.[href] ?? [];
}
