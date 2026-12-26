"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const NewYearSymbols = dynamic(() => import("./NewYearSymbols"));

const charms = [
  "sun", "pouch", "book", "star", "clover", "lantern",
  "gift", "mug", "kite", "spark", "bell", "stamp",
] as const;

type CharmName = (typeof charms)[number];

const NewYear = createContext(false);

/** KST 12월 26일 ~ 1월 15일 동안 2027 새해 테마를 켠다(크리스마스 12/24~25와 겹치지 않음). */
function isNewYearKst(nowMs: number): boolean {
  const kst = new Date(nowMs + 9 * 3600000);
  const month = kst.getUTCMonth(); // 0 = Jan, 11 = Dec
  const day = kst.getUTCDate();
  return (month === 11 && day >= 26) || (month === 0 && day <= 15);
}

export function NewYearSeason({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let timer: number;
    const check = () => {
      window.clearTimeout(timer);
      const now = Date.now();
      const on = isNewYearKst(now);
      document.documentElement.toggleAttribute("data-newyear", on);
      setActive(on);
      const kstNow = now + 9 * 3600000;
      timer = window.setTimeout(check, 86400000 - (kstNow % 86400000));
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      document.documentElement.removeAttribute("data-newyear");
    };
  }, []);

  return (
    <NewYear.Provider value={active}>
      {active && <NewYearSymbols />}
      {children}
    </NewYear.Provider>
  );
}

function CharmArt({ name, className = "" }: { name: CharmName; className?: string }) {
  return (
    <svg className={`ny-art ${className}`} aria-hidden="true" focusable="false" viewBox="0 0 100 100">
      <use href={`#ny-${name}`} />
    </svg>
  );
}

const GARLAND_BULBS = [
  { cx: 34, cy: 40, fill: "#f7bf38", glow: "#ffe074", delay: "0s" },
  { cx: 74, cy: 52, fill: "#ec533d", glow: "#ff8c76", delay: "-0.7s" },
  { cx: 118, cy: 57, fill: "#4888d6", glow: "#8ec5ff", delay: "-1.4s" },
  { cx: 162, cy: 55, fill: "#59b589", glow: "#9be5be", delay: "-2.1s" },
  { cx: 204, cy: 46, fill: "#f7bf38", glow: "#ffe074", delay: "-0.4s" },
  { cx: 245, cy: 33, fill: "#f59892", glow: "#ffc9c4", delay: "-1.8s" },
  { cx: 286, cy: 43, fill: "#4888d6", glow: "#8ec5ff", delay: "-1.1s" },
  { cx: 326, cy: 44, fill: "#ec533d", glow: "#ff8c76", delay: "-2.5s" },
  { cx: 364, cy: 35, fill: "#f7bf38", glow: "#ffe074", delay: "-0.9s" },
] as const;

function FestoonGarland({ right = false }: { right?: boolean }) {
  return (
    <div aria-hidden="true" className={right ? "ny-garland ny-garland-right" : "ny-garland"}>
      <svg viewBox="0 0 400 92" fill="none" className="ny-garland-svg" focusable="false">
        {/* Hand-sketched ink festoon wire */}
        <path
          d="M-6 20 C 66 56, 166 58, 250 18 C 294 42, 348 44, 398 12"
          className="ny-ink-wire"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Coral hand-drawn ribbon bow at the inner dip */}
        <g transform="translate(248 18)" className="ny-bow">
          <path d="M0 0 C-10 -9, -19 -2, -13 4 C-8 7, -3 3, 0 0Z" fill="#ec533d" stroke="#252830" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M0 0 C10 -9, 19 -2, 13 4 C8 7, 3 3, 0 0Z" fill="#ec533d" stroke="#252830" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M-2 2 L-8 15 M2 2 L7 15" stroke="#ec533d" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="0" cy="0" r="3.1" fill="#f7bf38" stroke="#252830" strokeWidth="1.5" />
        </g>
        {/* Glowing pastel bulbs */}
        {GARLAND_BULBS.map((b, i) => (
          <g key={i} className="ny-bulb-wrap" style={{ animationDelay: b.delay }}>
            <circle cx={b.cx} cy={b.cy} r="13" fill={b.glow} className="ny-bulb-halo" style={{ animationDelay: b.delay }} />
            <path d={`M${b.cx} ${b.cy - 10} v4`} stroke="#252830" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx={b.cx} cy={b.cy + 1} rx="6.5" ry="8" fill={b.fill} stroke="#252830" strokeWidth="1.8" />
            <circle cx={b.cx - 2} cy={b.cy - 2} r="1.8" fill="#ffffff" opacity=".78" />
          </g>
        ))}
        {/* Hand-drawn twinkling stars */}
        <path d="M96 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f7bf38" className="ny-star-twinkle" />
        <path d="M306 66l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ec533d" className="ny-star-twinkle" style={{ animationDelay: "-1.5s" }} />
        <circle cx="182" cy="76" r="3" fill="#4888d6" opacity=".75" className="ny-star-twinkle" style={{ animationDelay: "-0.8s" }} />
      </svg>
    </div>
  );
}

export function NewYearTrim() {
  const active = useContext(NewYear);
  const [still, setStill] = useState(() => {
    try {
      return localStorage.getItem("bom-newyear-still") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.toggleAttribute("data-newyear-still", still);
    return () => document.documentElement.removeAttribute("data-newyear-still");
  }, [still]);

  if (!active) return <div className="ny-trim ny-reserve" aria-hidden="true" />;

  const label = still ? "새해 모션 켜기" : "새해 모션 멈추기";

  return (
    <div className="ny-trim">
      <FestoonGarland />
      <div className="ny-trim-center">
        <div className="ny-trim-title-row">
          <span className="ny-trim-spark" aria-hidden="true">✦</span>
          <span className="ny-greeting" aria-hidden="true">Happy New Year 2027</span>
          <span className="ny-trim-spark ny-trim-spark-b" aria-hidden="true">✦</span>
        </div>
        <div className="ny-trim-sub-row">
          <span className="ny-trim-sub">2027년, 합격의 봄을 함께 열어요</span>
          <button
            className="ny-motion-btn"
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={still}
            onClick={() => {
              const next = !still;
              setStill(next);
              try {
                localStorage.setItem("bom-newyear-still", next ? "1" : "0");
              } catch {}
            }}
          >
            {still ? (
              <svg aria-hidden="true" viewBox="0 0 20 20" width="13" height="13" fill="currentColor">
                <path d="M6.5 4.7a1 1 0 0 1 1.5-.86l7.5 4.8a1 1 0 0 1 0 1.72l-7.5 4.8A1 1 0 0 1 6.5 14.3V4.7Z" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 20 20" width="13" height="13" fill="currentColor">
                <rect x="5" y="4" width="3.5" height="12" rx="1.2" />
                <rect x="11.5" y="4" width="3.5" height="12" rx="1.2" />
              </svg>
            )}
            <span>{still ? "모션 켜기" : "모션 끄기"}</span>
          </button>
        </div>
      </div>
      <FestoonGarland right />
    </div>
  );
}

// Pixel-aligned glowing light halos matched to hero-2027.webp (1344x756)
const HERO_BULB_GLOWS = [
  // Top-left sky arc 1
  { cx: 24, cy: 134, fill: "#ffd966", r: 22, delay: "0s" },
  { cx: 65, cy: 136, fill: "#9ae3be", r: 20, delay: "-0.8s" },
  { cx: 110, cy: 134, fill: "#ffd966", r: 22, delay: "-1.6s" },
  { cx: 152, cy: 123, fill: "#8ec5ff", r: 20, delay: "-2.3s" },
  { cx: 195, cy: 110, fill: "#ff9b82", r: 22, delay: "-0.4s" },
  { cx: 232, cy: 91, fill: "#9ae3be", r: 20, delay: "-1.2s" },
  { cx: 266, cy: 67, fill: "#ff9b82", r: 22, delay: "-2.0s" },
  { cx: 294, cy: 41, fill: "#ffd966", r: 20, delay: "-2.8s" },
  // Top-left sky arc 2
  { cx: 341, cy: 38, fill: "#ff9b82", r: 20, delay: "-0.6s" },
  { cx: 376, cy: 56, fill: "#8ec5ff", r: 20, delay: "-1.5s" },
  { cx: 419, cy: 70, fill: "#ff9b82", r: 22, delay: "-2.2s" },
  { cx: 464, cy: 78, fill: "#ffd966", r: 22, delay: "-0.9s" },
  { cx: 512, cy: 74, fill: "#8ec5ff", r: 20, delay: "-1.9s" },
  { cx: 558, cy: 66, fill: "#ff9b82", r: 22, delay: "-0.2s" },
  { cx: 596, cy: 50, fill: "#9ae3be", r: 20, delay: "-1.3s" },
  { cx: 628, cy: 28, fill: "#ffd966", r: 20, delay: "-2.6s" },
  // Bookshop sign & awning string lights
  { cx: 701, cy: 316, fill: "#ff9b82", r: 16, delay: "-0.5s" },
  { cx: 805, cy: 296, fill: "#ffd966", r: 16, delay: "-1.7s" },
  { cx: 856, cy: 294, fill: "#8ec5ff", r: 16, delay: "-2.4s" },
  { cx: 1174, cy: 294, fill: "#ff9b82", r: 16, delay: "-1.0s" },
  { cx: 1227, cy: 290, fill: "#9ae3be", r: 16, delay: "-2.1s" },
  { cx: 806, cy: 413, fill: "#ffd966", r: 16, delay: "-0.3s" },
  { cx: 886, cy: 400, fill: "#ff9b82", r: 16, delay: "-1.4s" },
  { cx: 1018, cy: 418, fill: "#ffd966", r: 17, delay: "-2.5s" },
  { cx: 1098, cy: 402, fill: "#9ae3be", r: 16, delay: "-0.8s" },
  { cx: 1232, cy: 412, fill: "#ffd966", r: 16, delay: "-1.8s" },
] as const;

const HERO_SPARKLES = [
  { x: 148, y: 204, scale: 1.0, fill: "#f7be38", delay: "0s" },
  { x: 382, y: 150, scale: 0.85, fill: "#ffffff", delay: "-1.3s" },
  { x: 540, y: 186, scale: 1.15, fill: "#f7be38", delay: "-2.2s" },
  { x: 656, y: 132, scale: 0.9, fill: "#ff9b82", delay: "-0.7s" },
  { x: 794, y: 74, scale: 1.05, fill: "#fff2a8", delay: "-1.9s" },
  { x: 1188, y: 88, scale: 1.0, fill: "#fff2a8", delay: "-0.5s" },
  { x: 1278, y: 182, scale: 0.85, fill: "#ffffff", delay: "-2.7s" },
  { x: 1008, y: 660, scale: 0.85, fill: "#f7be38", delay: "-1.1s" },
  { x: 1200, y: 584, scale: 0.9, fill: "#ff8c76", delay: "-2.0s" },
] as const;

export function NewYearHeroBackdrop() {
  if (!useContext(NewYear)) return null;

  return (
    <div className="ny-hero-stage" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/holiday/newyear/hero-2027.webp"
        alt=""
        width={1344}
        height={756}
        decoding="async"
        fetchPriority="high"
        className="ny-hero-img"
      />
      <svg
        viewBox="0 0 1344 756"
        preserveAspectRatio="xMaxYMid slice"
        className="ny-hero-fx"
        focusable="false"
      >
        <defs>
          <radialGradient id="ny-hero-sun-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff7bf" stopOpacity="0.82" />
            <stop offset="45%" stopColor="#ffd25a" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#ffd25a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ny-hero-window-warm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffea99" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#ffca57" stopOpacity="0" />
          </radialGradient>
          <filter id="ny-soft-blur" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        {/* Breathing golden sunrise halo behind the painted sun */}
        <g className="ny-sun-halo-group">
          <circle cx="1002" cy="224" r="245" fill="url(#ny-hero-sun-halo)" />
        </g>

        {/* Subtle golden rays softly rotating over the sunrise */}
        <g className="ny-sun-rays" stroke="#fff2a8" strokeLinecap="round" opacity="0.55">
          <path d="M1002 36v54M898 62l28 46M1108 60l-28 46M816 126l46 28M1192 126l-46 28" strokeWidth="5" />
        </g>

        {/* Cozy warm glow inside the 2027 bookshop windows */}
        <ellipse cx="838" cy="482" rx="95" ry="74" fill="url(#ny-hero-window-warm)" className="ny-window-glow" />
        <ellipse cx="1046" cy="472" rx="102" ry="70" fill="url(#ny-hero-window-warm)" className="ny-window-glow" style={{ animationDelay: "-2.1s" }} />

        {/* Live twinkling light halos over the painted fairy-light bulbs */}
        <g filter="url(#ny-soft-blur)">
          {HERO_BULB_GLOWS.map((bulb, i) => (
            <circle
              key={i}
              cx={bulb.cx}
              cy={bulb.cy}
              r={bulb.r}
              fill={bulb.fill}
              className="ny-hero-bulb"
              style={{ animationDelay: bulb.delay }}
            />
          ))}
        </g>

        {/* Floating golden crayon stars & sparkles */}
        {HERO_SPARKLES.map((sp, i) => (
          <g key={i} transform={`translate(${sp.x} ${sp.y}) scale(${sp.scale})`}>
            <path
              d="M0 -13 Q2 -2 12 0 Q2 2 0 13 Q-2 2 -12 0 Q-2 -2 0 -13Z"
              fill={sp.fill}
              className="ny-hero-sparkle"
              style={{ animationDelay: sp.delay }}
            />
          </g>
        ))}

        {/* Drifting confetti motes across the dawn sky */}
        <g className="ny-confetti-drift">
          <circle cx="220" cy="280" r="4" fill="#f7bf38" opacity=".68" />
          <circle cx="486" cy="240" r="3.5" fill="#ec533d" opacity=".55" />
          <circle cx="622" cy="310" r="4" fill="#4888d6" opacity=".52" />
          <circle cx="712" cy="196" r="3.5" fill="#59b589" opacity=".62" />
          <circle cx="1138" cy="166" r="4" fill="#f59892" opacity=".68" />
        </g>
      </svg>
      <div className="ny-hero-scrim" />
    </div>
  );
}

export function NewYearHeroBadge() {
  if (!useContext(NewYear)) return null;

  return (
    <div className="ny-hero-badge">
      <CharmArt name="sun" className="ny-hero-badge-icon" />
      <span>2027 새해 복 많이 받으세요</span>
    </div>
  );
}

function charmForCard(path: string, index: number): CharmName {
  let seed = 0;
  for (const ch of path) seed = (seed * 31 + ch.charCodeAt(0)) % charms.length;
  return charms[(seed + index) % charms.length];
}

export function NewYearCharm({ index }: { index: number }) {
  const path = usePathname() ?? "";
  if (!useContext(NewYear)) return null;
  return <CharmArt name={charmForCard(path, index)} className="ny-charm" />;
}

export function NewYearPdfAccent() {
  if (!useContext(NewYear)) return null;

  return (
    <div className="ny-pdf-accent" aria-hidden="true">
      <svg viewBox="0 0 210 74" fill="none" className="ny-pdf-svg" focusable="false">
        <path d="M8 8 C 58 40, 134 44, 204 12" className="ny-ink-wire" strokeWidth="1.9" strokeLinecap="round" />
        <g className="ny-bulb-wrap">
          <circle cx="46" cy="29" r="9" fill="#ffe074" className="ny-bulb-halo" />
          <ellipse cx="46" cy="30" rx="5" ry="6.4" fill="#f7bf38" stroke="#252830" strokeWidth="1.6" />
        </g>
        <g className="ny-bulb-wrap" style={{ animationDelay: "-0.9s" }}>
          <circle cx="92" cy="36" r="9" fill="#ff8c76" className="ny-bulb-halo" style={{ animationDelay: "-0.9s" }} />
          <ellipse cx="92" cy="37" rx="5" ry="6.4" fill="#ec533d" stroke="#252830" strokeWidth="1.6" />
        </g>
        <g className="ny-bulb-wrap" style={{ animationDelay: "-1.7s" }}>
          <circle cx="138" cy="34" r="9" fill="#8ec5ff" className="ny-bulb-halo" style={{ animationDelay: "-1.7s" }} />
          <ellipse cx="138" cy="35" rx="5" ry="6.4" fill="#4888d6" stroke="#252830" strokeWidth="1.6" />
        </g>
        <g className="ny-bulb-wrap" style={{ animationDelay: "-2.3s" }}>
          <circle cx="178" cy="24" r="9" fill="#9be5be" className="ny-bulb-halo" style={{ animationDelay: "-2.3s" }} />
          <ellipse cx="178" cy="25" rx="5" ry="6.4" fill="#59b589" stroke="#252830" strokeWidth="1.6" />
        </g>
        <path d="M114 55l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f7bf38" className="ny-star-twinkle" />
        <path d="M162 49l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#ec533d" className="ny-star-twinkle" style={{ animationDelay: "-1.2s" }} />
      </svg>
      <CharmArt name="book" className="ny-pdf-book" />
    </div>
  );
}

export function NewYearOverviewAccent() {
  if (!useContext(NewYear)) return null;

  return (
    <span className="ny-overview-accent" aria-hidden="true">
      <CharmArt name="stamp" className="ny-overview-stamp" />
    </span>
  );
}

const FOOTER_LANTERNS = [
  { cx: 400, cy: 114, fill: "#ff9b82", delay: "0s" },
  { cx: 450, cy: 108, fill: "#ffd966", delay: "-0.7s" },
  { cx: 497, cy: 83, fill: "#8ec5ff", delay: "-1.5s" },
  { cx: 575, cy: 65, fill: "#ff9b82", delay: "-2.2s" },
  { cx: 641, cy: 61, fill: "#ffd966", delay: "-0.4s" },
  { cx: 724, cy: 92, fill: "#8ec5ff", delay: "-1.2s" },
  { cx: 770, cy: 104, fill: "#ffc4be", delay: "-2.0s" },
  { cx: 816, cy: 106, fill: "#ff9b82", delay: "-0.9s" },
] as const;

export function NewYearFooter() {
  if (!useContext(NewYear)) return null;

  return (
    <div className="ny-footer" aria-hidden="true">
      <p className="ny-footer-caption">
        <span className="ny-footer-script">Happy 2027</span>
        <span className="ny-footer-dot">·</span>
        <span>새해에도 봄기출이 합격의 순간까지 함께할게요</span>
      </p>
      <div className="ny-footer-frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/holiday/newyear/footer-2027.webp"
          alt=""
          width={1200}
          height={354}
          loading="lazy"
          decoding="async"
          className="ny-footer-img"
        />
        <svg
          viewBox="0 0 1200 354"
          className="ny-footer-fx"
          focusable="false"
        >
          <defs>
            <radialGradient id="ny-footer-sun-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffe57a" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#ffd25a" stopOpacity="0" />
            </radialGradient>
            <filter id="ny-footer-blur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          {/* Soft morning glow behind the rising sun */}
          <circle cx="604" cy="218" r="145" fill="url(#ny-footer-sun-glow)" className="ny-footer-sun" />
          {/* Gentle lantern glows */}
          <g filter="url(#ny-footer-blur)">
            {FOOTER_LANTERNS.map((l, i) => (
              <circle
                key={i}
                cx={l.cx}
                cy={l.cy}
                r="22"
                fill={l.fill}
                className="ny-footer-lantern"
                style={{ animationDelay: l.delay }}
              />
            ))}
          </g>
          {/* Rising steam wisps above the mug */}
          <g className="ny-steam-group" stroke="#8a7468" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".38">
            <path d="M312 178 c-8 -16, 10 -24, 2 -42" />
            <path d="M336 172 c-6 -14, 12 -22, 4 -38" />
          </g>
          {/* Twinkling crayon stars near waving friends & bokjumeoni */}
          <path d="M898 108 l3 11 11 3 -11 3 -3 11 -3 -11 -11 -3 11 -3z" fill="#f7bf38" className="ny-star-twinkle" />
          <path d="M1003 112 l2.2 8 8 2.2 -8 2.2 -2.2 8 -2.2 -8 -8 -2.2 8 -2.2z" fill="#4888d6" className="ny-star-twinkle" style={{ animationDelay: "-1.3s" }} />
          <path d="M1107 146 l2.5 9 9 2.5 -9 2.5 -2.5 9 -2.5 -9 -9 -2.5 9 -2.5z" fill="#f7bf38" className="ny-star-twinkle" style={{ animationDelay: "-2.1s" }} />
        </svg>
      </div>
    </div>
  );
}
