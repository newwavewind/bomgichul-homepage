"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";

type Position = { x: number; y: number };
type Press = Position & { id: number; img: HTMLImageElement; timer?: number; active?: boolean };
const SIZE = 164;
const SCALE = 2.2;

/** Leave scrolling and quick taps to the browser. Cancel on scroll, pinch, or blur. */
export function useReadingLens(src?: string) {
  const press = useRef<Press | null>(null);
  const ignoreClick = useRef(false);
  const [lens, setLens] = useState<(Position & { offsetX: number; offsetY: number; width: number }) | null>(null);
  const reset = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
    setLens(null);
  };
  useEffect(() => {
    const release = () => { if (press.current) reset(); };
    window.addEventListener("blur", release);
    window.addEventListener("resize", release);
    window.addEventListener("scroll", release, true);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.clearTimeout(press.current?.timer);
      press.current = null;
      window.removeEventListener("blur", release);
      window.removeEventListener("resize", release);
      window.removeEventListener("scroll", release, true);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [src]);
  function move(p: Press, x: number, y: number) {
    const box = p.img.getBoundingClientRect();
    if (x < box.left || y < box.top || x > box.right || y > box.bottom) return reset();
    setLens({
      x: Math.max(4, Math.min(window.innerWidth - SIZE - 4, x - SIZE / 2)),
      y: y > SIZE + 36 ? y - SIZE - 26 : Math.min(innerHeight - SIZE - 4, y + 26),
      offsetX: SIZE / 2 - (x - box.left) * SCALE,
      offsetY: SIZE / 2 - (y - box.top) * SCALE,
      width: box.width * SCALE,
    });
  }
  return {
    handlers: {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || press.current) { reset(); return; }
        if (e.button !== 0 || !(e.target instanceof HTMLImageElement)) return;
        ignoreClick.current = false;
        const p: Press = { id: e.pointerId, img: e.target, x: e.clientX, y: e.clientY };
        press.current = p;
        e.currentTarget.setPointerCapture?.(p.id);
        p.timer = window.setTimeout(() => {
          if (press.current !== p) return;
          p.active = ignoreClick.current = true;
          move(p, p.x, p.y);
        }, 330);
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const p = press.current;
        if (!p || e.pointerId !== p.id) return;
        if (p.active) move(p, e.clientX, e.clientY);
        else if (Math.hypot(p.x - e.clientX, p.y - e.clientY) > 9) reset();
      },
      onLostPointerCapture: reset,
      onContextMenu(e: React.MouseEvent) { if (press.current || lens) e.preventDefault(); },
      style: { WebkitTouchCallout: "none", userSelect: "none" } as const,
    },
    ignoreClick,
    overlay: lens && src && createPortal(
      <div aria-hidden="true" className="pointer-events-none fixed overflow-hidden rounded-full bg-white shadow-xl ring-2 ring-white"
        style={{ zIndex: 9999, width: SIZE, height: SIZE, left: lens.x, top: lens.y }}>
        {/* Use the same unscaled original as the exam figure. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} style={{ position: "absolute", maxWidth: "none",
          width: lens.width, height: "auto", left: lens.offsetX, top: lens.offsetY }} />
      </div>, document.body),
  };
}
