"use client";

import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type ReactNode } from "react";
import styles from "./pattern-book.module.css";

type TurnDirection = "next" | "prev";

export type PatternPagerTarget = {
  title: string;
  href: string;
};

const TURN_MS = 1080;
const EASING = "cubic-bezier(0.33, 0.02, 0.12, 1)";
let turnBusy = false;
let audioContext: AudioContext | undefined;

function getAudioContext() {
  const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  if (!audioContext || audioContext.state === "closed") audioContext = new AudioCtx();
  return audioContext;
}

function playPageTurnSound() {
  const context = getAudioContext();
  if (!context) return;
  void context.resume().catch(() => undefined);

  const duration = 0.38;
  const sampleRate = context.sampleRate;
  const frameCount = Math.floor(sampleRate * duration);
  const buffer = context.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i += 1) {
    const t = i / sampleRate;
    const attack = 1 - Math.exp(-t * 55);
    const body = Math.exp(-t * 7.2);
    const flutter = 0.55 + 0.45 * Math.sin(t * 62);
    data[i] = (Math.random() * 2 - 1) * attack * body * flutter * 0.42;
  }

  const source = context.createBufferSource();
  source.buffer = buffer;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1650;
  band.Q.value = 0.65;
  const high = context.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 420;
  const gain = context.createGain();
  gain.gain.value = 0.55;
  source.connect(band);
  band.connect(high);
  high.connect(gain);
  gain.connect(context.destination);
  source.start();
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function cleanClone(source: Element) {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.querySelectorAll("a, button, summary, input, textarea, select").forEach((node) => {
    node.setAttribute("tabindex", "-1");
    if (node instanceof HTMLElement) node.style.pointerEvents = "none";
  });
  clone.setAttribute("aria-hidden", "true");
  return clone;
}

function cloneInto(source: Element | null | undefined, target: HTMLElement) {
  target.replaceChildren();
  if (!source) return;
  target.append(cleanClone(source));
}

function pageFromSpread(spread: Element, side: "left" | "right") {
  if (side === "left") {
    return spread.querySelector<HTMLElement>(`:scope > .${styles.paper}, :scope > .${styles.lockedPaper}`);
  }
  const facing = spread.querySelector<HTMLElement>(`.${styles.facingPage}`);
  return facing?.querySelector<HTMLElement>(`.${styles.paper}, .${styles.lockedPaper}`) ?? facing;
}

function liveSpread() {
  return [...document.querySelectorAll<HTMLElement>(`.${styles.spread}`)]
    .find((node) => !node.closest(`.${styles.turnOverlay}`)) ?? null;
}

async function waitForLiveSpread(href: string, timeoutMs = 2400) {
  const targetPath = new URL(href, window.location.origin).pathname;
  const started = performance.now();
  while (performance.now() - started < timeoutMs) {
    if (window.location.pathname === targetPath) {
      const spread = liveSpread();
      if (spread?.querySelector(`.${styles.paper}`)) return spread;
    }
    await wait(24);
  }
  return null;
}

async function fetchDestinationPages(href: string) {
  try {
    const response = await fetch(href, {
      credentials: "same-origin",
      headers: { Accept: "text/html" },
    });
    if (!response.ok) return null;
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const spread = doc.querySelector<HTMLElement>(`.${styles.spread}`);
    if (!spread) return null;
    return {
      left: pageFromSpread(spread, "left"),
      right: pageFromSpread(spread, "right"),
    };
  } catch {
    return null;
  }
}

function relativeBox(parent: DOMRect, child: DOMRect) {
  return {
    left: child.left - parent.left,
    top: child.top - parent.top,
    width: child.width,
    height: child.height,
  };
}

function applyBox(el: HTMLElement, box: { left: number; top: number; width: number; height: number }) {
  el.style.left = `${box.left}px`;
  el.style.top = `${box.top}px`;
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
}

function placeOverlay(spread: HTMLElement, direction: TurnDirection, leftPage: HTMLElement | null, rightPage: HTMLElement | null) {
  const spreadRect = spread.getBoundingClientRect();
  const wide = Boolean(rightPage && leftPage
    && Math.abs(rightPage.getBoundingClientRect().left - leftPage.getBoundingClientRect().right) < 40);

  const overlay = document.createElement("div");
  overlay.className = styles.turnOverlay;
  overlay.dataset.direction = direction;
  overlay.dataset.wide = wide ? "true" : "false";
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.top = `${spreadRect.top}px`;
  overlay.style.left = `${spreadRect.left}px`;
  overlay.style.width = `${spreadRect.width}px`;
  overlay.style.height = `${spreadRect.height}px`;

  const stage = document.createElement("div");
  stage.className = styles.turnStage;

  const underLeft = document.createElement("div");
  underLeft.className = `${styles.turnUnder} ${styles.turnUnderLeft}`;
  const underRight = document.createElement("div");
  underRight.className = `${styles.turnUnder} ${styles.turnUnderRight}`;
  const spine = document.createElement("div");
  spine.className = styles.turnSpine;

  const leaf = document.createElement("div");
  leaf.className = styles.turnLeaf;
  const shade = document.createElement("div");
  shade.className = styles.turnShade;
  const front = document.createElement("div");
  front.className = styles.turnFaceFront;
  const back = document.createElement("div");
  back.className = styles.turnFaceBack;
  const gloss = document.createElement("div");
  gloss.className = styles.turnGloss;
  const edge = document.createElement("div");
  edge.className = styles.turnEdge;

  leaf.append(shade, front, back, gloss, edge);
  stage.append(underLeft, underRight, spine, leaf);
  overlay.append(stage);
  document.body.append(overlay);

  const leftBox = leftPage ? relativeBox(spreadRect, leftPage.getBoundingClientRect()) : {
    left: 0, top: 0, width: spreadRect.width, height: spreadRect.height,
  };
  const rightBox = rightPage ? relativeBox(spreadRect, rightPage.getBoundingClientRect()) : leftBox;
  const sourceBox = direction === "next" ? rightBox : leftBox;

  applyBox(underLeft, leftBox);
  applyBox(underRight, rightBox);
  applyBox(leaf, sourceBox);

  if (wide) {
    const gutter = Math.max(0, rightBox.left - (leftBox.left + leftBox.width));
    spine.style.left = `${leftBox.left + leftBox.width}px`;
    spine.style.width = `${Math.max(gutter, 6)}px`;
    spine.style.top = "0";
    spine.style.bottom = "0";
  } else {
    spine.style.display = "none";
    if (direction === "next") underLeft.style.display = "none";
    else underRight.style.display = "none";
  }

  leaf.style.transformOrigin = direction === "next" ? "left center" : "right center";

  return { overlay, leaf, front, back, underLeft, underRight, shade, gloss, edge, wide };
}

function fillDestination(parts: {
  underLeft: HTMLElement;
  underRight: HTMLElement;
  back: HTMLElement;
  direction: TurnDirection;
  left?: Element | null;
  right?: Element | null;
}) {
  const { underLeft, underRight, back, direction, left, right } = parts;
  if (left) cloneInto(left, underLeft);
  if (right) cloneInto(right, underRight);
  cloneInto(direction === "next" ? left : right, back);
}

function animateLeaf(leaf: HTMLElement, direction: TurnDirection) {
  const sign = direction === "next" ? -1 : 1;
  return leaf.animate(
    [
      { transform: "rotateY(0deg) translateZ(0px)", offset: 0 },
      { transform: `rotateY(${sign * 12}deg) translateZ(6px)`, offset: 0.12 },
      { transform: `rotateY(${sign * 48}deg) translateZ(18px)`, offset: 0.34 },
      { transform: `rotateY(${sign * 90}deg) translateZ(26px)`, offset: 0.5 },
      { transform: `rotateY(${sign * 136}deg) translateZ(16px)`, offset: 0.72 },
      { transform: `rotateY(${sign * 168}deg) translateZ(4px)`, offset: 0.9 },
      { transform: `rotateY(${sign * 180}deg) translateZ(0px)`, offset: 1 },
    ],
    { duration: TURN_MS, easing: EASING, fill: "forwards" },
  );
}

function animateLighting(shade: HTMLElement, gloss: HTMLElement, edge: HTMLElement, direction: TurnDirection) {
  const inward = direction === "next" ? 1 : -1;
  shade.animate(
    [
      { opacity: 0.04, transform: `translate3d(${inward * 2}%, 0, -2px) scaleX(.3)` },
      { opacity: 0.34, transform: `translate3d(${inward * -10}%, 0, -2px) scaleX(.95)`, offset: 0.45 },
      { opacity: 0.12, transform: `translate3d(${inward * -28}%, 0, -2px) scaleX(.45)`, offset: 1 },
    ],
    { duration: TURN_MS, easing: EASING, fill: "forwards" },
  );
  gloss.animate(
    [
      { opacity: 0.18, backgroundPosition: "0% 0%" },
      { opacity: 0.42, offset: 0.42 },
      { opacity: 0.08, offset: 1 },
    ],
    { duration: TURN_MS, easing: EASING, fill: "forwards" },
  );
  edge.animate(
    [
      { opacity: 0.15 },
      { opacity: 0.55, offset: 0.48 },
      { opacity: 0.2, offset: 1 },
    ],
    { duration: TURN_MS, easing: EASING, fill: "forwards" },
  );
}

async function runRealisticTurn(options: {
  direction: TurnDirection;
  href: string;
  spread: HTMLElement;
  navigate: (href: string) => void;
  prefetch: (href: string) => void;
}) {
  const { direction, href, spread, navigate, prefetch } = options;
  const leftPage = pageFromSpread(spread, "left");
  const rightPage = pageFromSpread(spread, "right");
  const source = direction === "next" ? (rightPage ?? leftPage) : leftPage;
  if (!source) {
    navigate(href);
    return;
  }

  prefetch(href);
  const destinationPromise = fetchDestinationPages(href);
  const {
    overlay, leaf, front, back, underLeft, underRight, shade, gloss, edge,
  } = placeOverlay(spread, direction, leftPage, rightPage);

  // Freeze the current spread visually under the overlay.
  if (direction === "next") {
    cloneInto(leftPage, underLeft);
    underRight.style.background = "var(--paper)";
  } else {
    cloneInto(rightPage, underRight);
    underLeft.style.background = "var(--paper)";
  }
  cloneInto(source, front);
  // Blank verso until destination arrives — same paper, no fake tint.
  back.style.background = "var(--paper)";

  let active = true;
  const hiddenSpreads = new Set<HTMLElement>();
  const hideSpread = (node: HTMLElement | null | undefined) => {
    if (!node || !active) return;
    if (!hiddenSpreads.has(node)) {
      hiddenSpreads.add(node);
      node.style.visibility = "hidden";
    }
  };
  const showHiddenSpreads = () => {
    hiddenSpreads.forEach((node) => {
      node.style.visibility = "";
    });
    hiddenSpreads.clear();
  };

  hideSpread(spread);

  const leafAnim = animateLeaf(leaf, direction);
  animateLighting(shade, gloss, edge, direction);

  // Start routing while the leaf is still mostly covering the old page.
  window.setTimeout(() => {
    if (active) navigate(href);
  }, Math.round(TURN_MS * 0.18));

  let filled = false;
  const applyPages = (left?: Element | null, right?: Element | null) => {
    if (!active || filled || (!left && !right)) return;
    filled = true;
    fillDestination({ underLeft, underRight, back, direction, left, right });
  };

  void destinationPromise.then((pages) => {
    if (pages) applyPages(pages.left, pages.right);
  });

  // Prefer the live React tree once it mounts, but never leave it hidden after the turn ends.
  void waitForLiveSpread(href).then((nextSpread) => {
    if (!nextSpread || !active || !overlay.isConnected) return;
    applyPages(pageFromSpread(nextSpread, "left"), pageFromSpread(nextSpread, "right"));
    hideSpread(nextSpread);
  });

  try {
    await leafAnim.finished.catch(() => undefined);
    await wait(16);
  } finally {
    active = false;
    showHiddenSpreads();
    // Safety net for a spread that mounted after cleanup started.
    const next = liveSpread();
    if (next) next.style.visibility = "";
    overlay.remove();
  }
}

function ReaderPager({ previous, next, spreads = false, onTurn }: {
  previous?: PatternPagerTarget;
  next?: PatternPagerTarget;
  spreads?: boolean;
  onTurn: (href: string, direction: TurnDirection) => void;
}) {
  if (!previous && !next) return null;

  function handleClick(event: MouseEvent<HTMLAnchorElement>, href: string, direction: TurnDirection) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onTurn(href, direction);
  }

  return <nav className={`${styles.pager} ${spreads ? styles.spreadPager : styles.singlePager}`} aria-label={spreads ? "펼침면 넘기기" : "절 넘기기"}>
    {previous && <a href={previous.href} onClick={(event) => handleClick(event, previous.href, "prev")}>
      <span>‹ {spreads ? "앞 펼침면" : "앞 절"}</span>
      <strong>{previous.title}</strong>
    </a>}
    {next && <a className={styles.nextPage} href={next.href} onClick={(event) => handleClick(event, next.href, "next")}>
      <span>{spreads ? "다음 펼침면" : "다음 절"} ›</span>
      <strong>{next.title}</strong>
    </a>}
  </nav>;
}

export function PatternBookReadingSurface({
  children,
  previous,
  next,
  previousSpread,
  nextSpread,
}: {
  children: ReactNode;
  previous?: PatternPagerTarget;
  next?: PatternPagerTarget;
  previousSpread?: PatternPagerTarget;
  nextSpread?: PatternPagerTarget;
}) {
  const router = useRouter();
  const spreadRef = useRef<HTMLDivElement>(null);

  async function onTurn(href: string, direction: TurnDirection) {
    if (turnBusy) return;
    turnBusy = true;
    playPageTurnSound();

    try {
      if (prefersReducedMotion() || !spreadRef.current) {
        router.push(href);
        return;
      }
      await runRealisticTurn({
        direction,
        href,
        spread: spreadRef.current,
        navigate: (to) => router.push(to),
        prefetch: (to) => router.prefetch(to),
      });
    } finally {
      turnBusy = false;
    }
  }

  return <>
    <div ref={spreadRef} className={styles.spread}>
      {children}
    </div>
    <ReaderPager previous={previous} next={next} onTurn={onTurn} />
    <ReaderPager previous={previousSpread} next={nextSpread} spreads onTurn={onTurn} />
  </>;
}
