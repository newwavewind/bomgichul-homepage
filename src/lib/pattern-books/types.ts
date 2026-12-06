export type PatternSource = {
  label: string;
  href?: string;
  body?: string;
};

export type PatternVisual =
  | { type: "table"; title?: string; headers: string[]; rows: string[][] }
  | { type: "flow" | "timeline"; title?: string; steps: { label: string; text: string }[] };

export type PatternExamReference = {
  id: string;
  label: string;
  href?: string;
  stem?: string;
  material?: string;
  images?: { src: string; alt?: string }[];
  choices?: string[];
  answer?: string;
  explanation?: string;
  related?: boolean;
  proOnly?: boolean;
};

export type PatternTerm = {
  label: string;
  hanja?: string;
  description?: string;
  tip?: string;
  sources?: PatternSource[];
};

export type PatternFigure = {
  src: string;
  alt: string;
  caption?: string;
  credit?: string;
  href?: string;
  width?: number;
  height?: number;
};

export type PatternRule = {
  id: string;
  number: number;
  title: string;
  statement: string;
  highlight?: string;
  trap?: string;
  concept: string[];
  visual?: PatternVisual;
  visuals?: PatternVisual[];
  figures?: PatternFigure[];
  sources?: PatternSource[];
  references?: PatternExamReference[];
  occurrenceCount?: number;
  primaryReferenceId?: string;
  terms?: PatternTerm[];
};

export type PatternSection = {
  id: string;
  title: string;
  intro: string[];
  examFocus: string[];
  visual?: PatternVisual;
  visuals?: PatternVisual[];
  background?: string[];
  backgroundSources?: PatternSource[];
  references?: PatternExamReference[];
  rules: PatternRule[];
};

export type PatternPreface = {
  title: string;
  intro: string[];
  sections: { title: string; paragraphs: string[] }[];
};

export type PatternBook = {
  site: string;
  id: string;
  title: string;
  examTitle: string;
  subtitle?: string;
  source?: string;
  preface?: PatternPreface;
  offerIds: string[];
  volumes: { id: string; title: string; sections: PatternSection[] }[];
};

export type PatternSectionSummary = {
  id: string;
  title: string;
  patternCount: number;
  frequentCount: number;
  locked: boolean;
};

export type PatternBookContents = Omit<PatternBook, "volumes" | "offerIds"> & {
  patternCount: number;
  threeStarCount: number;
  examCount: number;
  sectionCount: number;
  volumes: { id: string; title: string; patternCount: number; frequentCount: number; sections: PatternSectionSummary[] }[];
};

export type PatternEdition = "basic" | "month" | "week";

export type PatternBookAccess = "granted" | "login" | "connect" | "unavailable";
