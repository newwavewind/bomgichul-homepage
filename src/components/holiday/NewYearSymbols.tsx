// Hand-drawn oil-pastel & loose ink sketch SVG symbols for the 2027 New Year theme.
// Keep paint servers in the same document as the symbols for WebKit compatibility.
export default function NewYearSymbols() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }} focusable="false">
      <defs>
        <linearGradient id="ny-sun-grad" x1=".15" y1="0" x2=".85" y2="1">
          <stop offset="0%" stopColor="#ffe57f" />
          <stop offset="55%" stopColor="#f9be3c" />
          <stop offset="100%" stopColor="#f08c2e" />
        </linearGradient>
        <linearGradient id="ny-coral-grad" x1="0" y1="0" x2=".8" y2="1">
          <stop offset="0%" stopColor="#ff8870" />
          <stop offset="52%" stopColor="#ec533d" />
          <stop offset="100%" stopColor="#cf3629" />
        </linearGradient>
        <linearGradient id="ny-cobalt-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#72ace8" />
          <stop offset="55%" stopColor="#3c7ac9" />
          <stop offset="100%" stopColor="#26549a" />
        </linearGradient>
        <linearGradient id="ny-mint-grad" x1="0" y1="0" x2=".9" y2="1">
          <stop offset="0%" stopColor="#9cd9b8" />
          <stop offset="60%" stopColor="#56af83" />
          <stop offset="100%" stopColor="#34845f" />
        </linearGradient>
        <linearGradient id="ny-pink-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe3df" />
          <stop offset="100%" stopColor="#f5b3ad" />
        </linearGradient>
        <linearGradient id="ny-lavender-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d1c3f2" />
          <stop offset="100%" stopColor="#9882cb" />
        </linearGradient>

        {/* 1. Rising golden crayon sun over mint hills */}
        <symbol id="ny-sun" viewBox="0 0 100 100">
          <g fill="none" stroke="#f7be38" strokeWidth="4.2" strokeLinecap="round">
            <path d="M50 11v12M25 19l7 10M75 19l-7 10M11 40l11 4M89 40l-11 4" />
          </g>
          <path d="M22 65c2-18 13-30 28-30s27 12 29 30z" fill="url(#ny-sun-grad)" />
          <path d="M24 63c3-16 12-27 26-27 15 0 25 11 27 27" fill="none" stroke="#252830" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M9 76c14-12 31-14 48-7 12 5 24 3 35-3v17H9z" fill="url(#ny-mint-grad)" opacity=".9" />
          <path d="M10 75c15-11 32-13 48-6 12 5 23 3 33-3" fill="none" stroke="#252830" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M40 53q3-3 6 0M55 53q3-3 6 0" fill="none" stroke="#252830" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="37" cy="58" r="2.6" fill="#ff8470" opacity=".7" />
          <circle cx="64" cy="58" r="2.6" fill="#ff8470" opacity=".7" />
        </symbol>

        {/* 2. Korean coral & gold lucky pouch (복주머니) */}
        <symbol id="ny-pouch" viewBox="0 0 100 100">
          <path d="M36 27c-4-7-1-13 5-12 4 1 6 5 9 5s6-5 11-5c5 0 7 6 3 12z" fill="url(#ny-coral-grad)" />
          <path d="M26 37c-10 14-12 37 2 47 10 7 34 7 44 0 14-10 12-33 2-47-10-4-38-4-48 0z" fill="url(#ny-coral-grad)" />
          <path d="M34 38c-5 18-3 36 4 46h24c7-10 9-28 4-46z" fill="url(#ny-sun-grad)" opacity=".92" />
          <path d="M35 28c-3-6 0-12 5-11 4 1 6 4 10 4s6-4 10-4c5 0 7 6 3 11" fill="none" stroke="#252830" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M27 36c-10 15-11 36 2 46 10 7 32 7 42 0 13-10 12-31 2-46" fill="none" stroke="#252830" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 34c11 4 29 4 40 0" fill="none" stroke="#3c7ac9" strokeWidth="4" strokeLinecap="round" />
          <path d="M31 35c11 4 27 4 38 0" fill="none" stroke="#252830" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M67 35c11-3 18 4 19 14M68 37c9 4 12 12 10 20" fill="none" stroke="#f7be38" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M67 35c11-3 18 4 19 14" fill="none" stroke="#252830" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="86" cy="50" r="3" fill="#3c7ac9" stroke="#252830" strokeWidth="1.5" />
          <circle cx="78" cy="58" r="3" fill="#ec533d" stroke="#252830" strokeWidth="1.5" />
          <path d="M44 59l6-6 6 6-6 6z" fill="#ec533d" stroke="#252830" strokeWidth="1.8" strokeLinejoin="round" />
        </symbol>

        {/* 3. Stacked study books with fresh green sprout */}
        <symbol id="ny-book" viewBox="0 0 100 100">
          <path d="M51 39c0-11 1-18 2-22" fill="none" stroke="#252830" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M52 24c-6-11-18-13-22-9 2 8 10 13 21 11z" fill="url(#ny-mint-grad)" stroke="#252830" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M53 23c7-11 19-12 22-7-3 8-11 12-21 9z" fill="url(#ny-mint-grad)" stroke="#252830" strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="20" y="38" width="60" height="14" rx="4" fill="url(#ny-pink-grad)" transform="rotate(-3 50 45)" />
          <rect x="17" y="53" width="64" height="14" rx="4" fill="url(#ny-cobalt-grad)" transform="rotate(2 49 60)" />
          <rect x="19" y="68" width="62" height="15" rx="4" fill="url(#ny-coral-grad)" transform="rotate(-1.5 50 75)" />
          <path d="M21 40l58-3v13l-58 3zM18 54l63 2-1 12-63-2zM20 69l60-2v14l-60 2z" fill="none" stroke="#252830" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M29 44h18M27 59h24M30 75h20" stroke="#fff8e8" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />
        </symbol>

        {/* 4. Hand-drawn golden crayon star */}
        <symbol id="ny-star" viewBox="0 0 100 100">
          <path d="M52 13l11 23 25 3-18 17 5 25-23-12-22 13 4-25-19-17 25-3z" fill="url(#ny-sun-grad)" />
          <path d="M50 15l10 21 24 3-17 16 4 24-21-11-22 12 4-24-18-16 24-3z" fill="none" stroke="#252830" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <g stroke="#f08c2e" strokeWidth="2.6" strokeLinecap="round">
            <path d="M22 20l5 5M78 19l-5 5M16 74l6-4M83 73l-6-4" />
          </g>
          <circle cx="44" cy="48" r="2.2" fill="#252830" />
          <circle cx="56" cy="48" r="2.2" fill="#252830" />
          <path d="M47 54q3 3 6 0" fill="none" stroke="#252830" strokeWidth="2" strokeLinecap="round" />
        </symbol>

        {/* 5. Lucky four-leaf pastel clover */}
        <symbol id="ny-clover" viewBox="0 0 100 100">
          <path d="M49 52c-2 15-8 26-18 34" fill="none" stroke="#252830" strokeWidth="2.7" strokeLinecap="round" />
          <path d="M50 48c-6-15-21-22-27-12-5 9 4 19 25 14z" fill="url(#ny-mint-grad)" />
          <path d="M51 47c14-9 23-22 14-29-9-6-20 4-15 27z" fill="url(#ny-mint-grad)" />
          <path d="M53 50c15 3 26-3 24-14-2-10-14-9-25 11z" fill="url(#ny-mint-grad)" />
          <path d="M51 53c-2 16 8 26 18 21 9-5 5-17-16-22z" fill="url(#ny-mint-grad)" />
          <g fill="none" stroke="#252830" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M49 48c-7-14-20-21-26-11-5 8 4 17 24 13" />
            <path d="M51 46c13-9 21-21 13-27-8-6-19 4-14 25" />
            <path d="M53 50c14 3 24-3 22-13-2-9-13-8-23 11" />
            <path d="M51 53c-2 14 7 24 17 19 8-4 4-15-15-20" />
          </g>
          <path d="M78 21l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#f7be38" />
        </symbol>

        {/* 6. Festive striped paper lantern */}
        <symbol id="ny-lantern" viewBox="0 0 100 100">
          <path d="M50 7v11" stroke="#252830" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="50" cy="49" rx="28" ry="26" fill="url(#ny-coral-grad)" />
          <ellipse cx="50" cy="49" rx="14" ry="26" fill="url(#ny-sun-grad)" opacity=".9" />
          <ellipse cx="50" cy="49" rx="27" ry="25" fill="none" stroke="#252830" strokeWidth="2.4" />
          <ellipse cx="50" cy="49" rx="13" ry="25" fill="none" stroke="#252830" strokeWidth="1.9" />
          <rect x="38" y="18" width="24" height="7" rx="3" fill="#252830" />
          <rect x="40" y="72" width="20" height="6" rx="3" fill="#252830" />
          <path d="M45 78l-2 13M50 78v15M55 78l2 13" stroke="#ec533d" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M50 78v14" stroke="#252830" strokeWidth="1.4" strokeLinecap="round" />
        </symbol>

        {/* 7. Ribbon-wrapped book gift */}
        <symbol id="ny-gift" viewBox="0 0 100 100">
          <rect x="19" y="38" width="62" height="47" rx="7" fill="url(#ny-pink-grad)" />
          <rect x="44" y="37" width="13" height="49" fill="url(#ny-coral-grad)" />
          <rect x="18" y="54" width="64" height="12" fill="url(#ny-coral-grad)" />
          <path d="M20 40h60v44H20z" fill="none" stroke="#252830" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M50 38c-6-16-24-21-25-11-1 9 11 12 25 11zm0 0c7-16 24-20 25-10 1 9-12 11-25 10z" fill="url(#ny-coral-grad)" stroke="#252830" strokeWidth="2.3" strokeLinejoin="round" />
          <circle cx="50" cy="38" r="5" fill="#f7be38" stroke="#252830" strokeWidth="2" />
        </symbol>

        {/* 8. Warm steaming pastel study mug */}
        <symbol id="ny-mug" viewBox="0 0 100 100">
          <path d="M35 33c-5-7 3-13-1-20M49 31c-4-7 4-13 0-21M63 34c-4-6 3-11 0-18" fill="none" stroke="#252830" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M71 49c13-1 16 18 1 22" fill="none" stroke="#f5b3ad" strokeWidth="7" strokeLinecap="round" />
          <path d="M71 49c12-1 15 17 1 22" fill="none" stroke="#252830" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M23 41h50l-4 39c-1 5-6 8-12 8H39c-6 0-11-3-12-8z" fill="url(#ny-pink-grad)" />
          <ellipse cx="48" cy="41" rx="25" ry="6.5" fill="#7a4c36" stroke="#252830" strokeWidth="2.2" />
          <path d="M24 41l4 38c1 5 5 8 11 8h18c6 0 10-3 11-8l4-38" fill="none" stroke="#252830" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M44 63l4-4 4 4-4 4z" fill="#f7be38" />
        </symbol>

        {/* 9. Traditional Korean kite (방패연) */}
        <symbol id="ny-kite" viewBox="0 0 100 100">
          <path d="M36 74c-4 9-12 13-20 17M56 76c-3 9 2 13 9 16" fill="none" stroke="#ec533d" strokeWidth="3.5" strokeLinecap="round" />
          <g transform="rotate(-14 50 48)">
            <rect x="26" y="18" width="48" height="58" rx="4" fill="#fff7e6" />
            <path d="M26 18h48v24c-14 6-34 6-48 0z" fill="url(#ny-cobalt-grad)" />
            <path d="M26 56h48v20H26z" fill="url(#ny-coral-grad)" />
            <circle cx="50" cy="46" r="9.5" fill="url(#ny-sun-grad)" stroke="#252830" strokeWidth="2" />
            <rect x="26" y="18" width="48" height="58" rx="4" fill="none" stroke="#252830" strokeWidth="2.4" />
            <path d="M26 18l48 58M74 18L26 76" stroke="#252830" strokeWidth="1.4" opacity=".4" />
          </g>
        </symbol>

        {/* 10. Festive crayon confetti firework */}
        <symbol id="ny-spark" viewBox="0 0 100 100">
          <g strokeLinecap="round">
            <path d="M50 14v18M50 68v18M14 50h18M68 50h18" stroke="#ec533d" strokeWidth="5.2" />
            <path d="M24 24l13 13M63 63l13 13M76 24L63 37M37 63L24 76" stroke="#3c7ac9" strokeWidth="4.8" />
            <path d="M50 16v15M50 69v15M16 50h15M69 50h15M26 26l11 11M64 64l11 11M74 26L63 37M36 64L25 75" stroke="#252830" strokeWidth="1.9" />
          </g>
          <circle cx="50" cy="50" r="11" fill="url(#ny-sun-grad)" stroke="#252830" strokeWidth="2.3" />
          <circle cx="28" cy="42" r="3.5" fill="#f7be38" />
          <circle cx="72" cy="59" r="3.5" fill="#56af83" />
          <circle cx="62" cy="21" r="3" fill="#f5b3ad" />
        </symbol>

        {/* 11. Golden New Year bell with coral bow */}
        <symbol id="ny-bell" viewBox="0 0 100 100">
          <circle cx="50" cy="79" r="8" fill="#f08c2e" stroke="#252830" strokeWidth="2.2" />
          <path d="M50 22c-16 0-24 12-26 30-1 10-5 16-9 21h70c-4-5-8-11-9-21-2-18-10-30-26-30z" fill="url(#ny-sun-grad)" />
          <path d="M50 23c-15 0-23 12-25 29-1 10-5 15-9 20h68c-4-5-8-10-9-20-2-17-10-29-25-29z" fill="none" stroke="#252830" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M50 23c-7-10-20-12-20-4 0 6 10 8 20 4zm0 0c7-10 20-12 20-4 0 6-10 8-20 4z" fill="url(#ny-coral-grad)" stroke="#252830" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M16 42c-3 5-3 11 0 16M84 42c3 5 3 11 0 16" fill="none" stroke="#3c7ac9" strokeWidth="2.6" strokeLinecap="round" />
        </symbol>

        {/* 12. Hand-drawn 2027 New Year pastel stamp */}
        <symbol id="ny-stamp" viewBox="0 0 100 100">
          <rect x="13" y="21" width="74" height="58" rx="14" fill="url(#ny-pink-grad)" transform="rotate(-4 50 50)" />
          <rect x="15" y="23" width="70" height="54" rx="12" fill="none" stroke="#252830" strokeWidth="2.4" strokeDasharray="5 3" transform="rotate(-4 50 50)" />
          <text
            x="50"
            y="59"
            textAnchor="middle"
            fill="#252830"
            fontSize="27"
            fontWeight="700"
            fontFamily="var(--font-caveat), cursive"
            transform="rotate(-4 50 50)"
          >
            2027
          </text>
          <path d="M77 18l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" fill="#f7be38" stroke="#252830" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="23" cy="76" r="4" fill="#3c7ac9" />
        </symbol>
      </defs>
    </svg>
  );
}
