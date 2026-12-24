"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { CarolPlayer } from "./CarolPlayer";
import { usePathname } from "next/navigation";

const WinterSymbols = dynamic(() => import("./WinterSymbols"));

const ornaments = [
  "santa", "deer", "fir", "snowman", "bunny", "penguin", "cookie", "cocoa", "bear", "gift",
  "bell", "bauble", "flake", "cane", "mitten", "sock", "star", "heart", "wreath", "holly",
  "candle", "house", "letter", "book", "beanie", "pinecookie", "drum", "globe", "bow", "lantern",
] as const;

type Motif = typeof ornaments[number] | "spray";
const Winter = createContext(false);

// The cached HTML is shared year-round. Only load the sprite on Christmas Eve and Christmas in Korea.
export function ChristmasSeason({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    let timer: number;
    const check = () => {
      window.clearTimeout(timer);
      const now = Date.now() + 9 * 3600000;
      const kst = new Date(now);
      const on = kst.getUTCMonth() === 11 && [24, 25].includes(kst.getUTCDate());
      document.documentElement.toggleAttribute("data-winter", on);
      setActive(on);
      timer = window.setTimeout(check, 86400000 - now % 86400000);
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      document.documentElement.removeAttribute("data-winter");
    };
  }, []);
  return (
    <Winter.Provider value={active}>
      {active && <WinterSymbols />}
      {children}
    </Winter.Provider>
  );
}

function Art({ name, className = "" }: { name: Motif; className?: string }) {
  return (
    <svg className={`noel-art ${className}`} aria-hidden="true" focusable="false" viewBox={name === "spray" ? "0 0 420 110" : "0 0 100 100"}>
      <use href={`#noel-${name}`} />
    </svg>
  );
}

function Glints() {
  return <span className="noel-glints"><i /><i /><i /><i /><i /></span>;
}

function Spray({ right = false }: { right?: boolean }) {
  return (
    <div aria-hidden="true" className={right ? "noel-spray noel-right" : "noel-spray"}>
      <Art name="spray" />
      <Glints />
    </div>
  );
}

export function ChristmasTrim() {
  const active = useContext(Winter);
  const [still, setStill] = useState(() => {
    try { return localStorage.getItem("bom-winter-still") === "1"; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.toggleAttribute("data-winter-still", still);
    return () => document.documentElement.removeAttribute("data-winter-still");
  }, [still]);
  if (!active) return <div className="noel-trim noel-reserve" aria-hidden="true" />;

  const label = still ? "크리스마스 장식 움직이기" : "크리스마스 장식 멈추기";
  return (
    <div className="noel-trim">
      <Spray />
      <span className="noel-greeting" aria-hidden="true">Merry Christmas</span>
      <div className="noel-controls">
        <CarolPlayer />
        <button className="noel-motion" type="button" aria-label={label} title={label} onClick={() => {
          setStill(!still);
          try { localStorage.setItem("bom-winter-still", still ? "0" : "1"); } catch {}
        }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <path key={angle} transform={`rotate(${angle} 12 12)`} d="M12 12V2M9 4L12 7L15 4" />
            ))}
            {still && <path d="M2 2L22 22" strokeWidth="2.5" />}
          </svg>
        </button>
      </div>
      <Spray right />
    </div>
  );
}

export function ChristmasScene() {
  if (!useContext(Winter)) return <div className="noel-scene noel-reserve" aria-hidden="true" />;
  return (
    <div className="noel-scene" aria-hidden="true">
      <div className="noel-snow"><i /><i /><i /></div>
      <Art name="fir" className="noel-fir" />
      <Art name="house" className="noel-house" />
      <div className="noel-hill" />
      <Art name="snowman" className="noel-snowman" />
      <Art name="deer" className="noel-deer" />
      <Art name="santa" className="noel-santa" />
      <Art name="book" className="noel-book" />
      <Art name="gift" className="noel-gift" />
      <Art name="cocoa" className="noel-cocoa" />
      <Glints />
    </div>
  );
}

function charm(path: string, index: number) {
  let seed = 0;
  for (const char of path) seed = (seed * 31 + char.charCodeAt(0)) % ornaments.length;
  return ornaments[(seed + index) % ornaments.length];
}

export function ChristmasCharm({ index }: { index: number }) {
  const path = usePathname();
  if (!useContext(Winter)) return null;
  return <Art name={charm(path ?? "", index)} className="noel-charm" />;
}

export function ChristmasFooter() {
  const path = usePathname() ?? "";
  if (!useContext(Winter)) return null;
  return (
    <div className="noel-footer" aria-hidden="true">
      <Art name={charm(path, 8)} />
      <Art name={charm(path, 21)} />
      <Art name={charm(path, 3)} />
      <Glints />
    </div>
  );
}
