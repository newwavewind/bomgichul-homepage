// Keep the paint servers in the same document as the symbols for WebKit.
export default function WinterSymbols() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }} focusable="false">
      <defs>
        <linearGradient id="noel-red" x2=".28" y2="1">
          <stop stopColor="#ff8270"/>
          <stop offset=".42" stopColor="#f44149"/>
          <stop offset="1" stopColor="#c3163c"/>
        </linearGradient>
        <linearGradient id="noel-mint" x2=".45" y2="1">
          <stop stopColor="#66d9a6"/>
          <stop offset=".54" stopColor="#159e79"/>
          <stop offset="1" stopColor="#086054"/>
        </linearGradient>
        <linearGradient id="noel-ice" x2=".2" y2="1">
          <stop stopColor="#fff"/>
          <stop offset=".63" stopColor="#fffdfa"/>
          <stop offset="1" stopColor="#bddff4"/>
        </linearGradient>
        <linearGradient id="noel-gold" x2=".32" y2="1">
          <stop stopColor="#fffbb3"/>
          <stop offset=".42" stopColor="#ffcd4d"/>
          <stop offset="1" stopColor="#f38424"/>
        </linearGradient>
        <linearGradient id="noel-berry" x2="0" y2="1">
          <stop stopColor="#ffb5cc"/>
          <stop offset="1" stopColor="#e95f96"/>
        </linearGradient>
        <radialGradient id="noel-glass" cx=".32" cy=".2" r=".84">
          <stop stopColor="#ffabb4"/>
          <stop offset=".4" stopColor="#fc4251"/>
          <stop offset=".8" stopColor="#ca1540"/>
          <stop offset="1" stopColor="#880f32"/>
        </radialGradient>
        <g id="noel-eye">
          <ellipse rx="3.6" ry="4.6" fill="#382638"/>
          <circle cx="-1" cy="-1.6" r="1.35" fill="white"/>
        </g>
        <g id="noel-face" stroke="none">
          <g fill="#ff8490" opacity=".66">
            <ellipse cx="-17" cy="5" rx="5" ry="3"/>
            <ellipse cx="17" cy="5" rx="5" ry="3"/>
          </g>
          <use href="#noel-eye" x="-11"/>
          <use href="#noel-eye" x="11"/>
          <path d="M-4 4q4 6 8 0" stroke="#572a34" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
        </g>
        <g id="noel-spark" fill="#ffca40" stroke="none">
          <path d="M0-11Q1-1 9 0 1 1 0 11-1 1-9 0-1-1 0-11"/>
          <path fill="#fff9c6" d="M0-5 2 0 0 5-2 0Z"/>
        </g>
        <path id="noel-starlet" d="M0-16Q2-17 6-6L16-5Q19-3 10 4L11 14Q10 17 0 11L-10 15Q-13 15-10 4L-17-3Q-18-6-6-6Z" fill="url(#noel-gold)" stroke="#d67a27" strokeWidth="1.8" strokeLinejoin="round"/>
        <g id="noel-hollyleaf">
          <path d="M0 0Q-7-6-14-4L-20-14-31-19Q-23-27-16-22L-9-24Q-10-16-2-16L-4-8Z" fill="url(#noel-mint)" stroke="#12634b" strokeWidth="2"/>
          <path d="M0 0 -22-18" stroke="#a0e2ab" strokeWidth="2"/>
        </g>
        <g id="noel-hollybunch">
          <use href="#noel-hollyleaf"/>
          <use href="#noel-hollyleaf" transform="scale(-1 1)"/>
          <g fill="url(#noel-red)" stroke="#961d37" strokeWidth="1.5">
            <circle cx="6" cy="-4" r="7"/>
            <circle cx="-6" cy="-5" r="7"/>
            <circle cy="5" r="7"/>
          </g>
          <g fill="#fff5db">
            <circle cx="4" cy="-7" r="2"/>
            <circle cx="-8" cy="-8" r="2"/>
            <circle cx="-2" cy="3" r="2"/>
          </g>
        </g>
        <g id="noel-hat">
          <path d="M-30 0Q-26-31 4-31Q29-32 39-10L28-7L16-13L28 0Z" fill="url(#noel-red)" stroke="#962840" strokeWidth="2.4"/>
          <path d="M-19-15Q-12-25 1-25" fill="none" stroke="#ffb599" strokeWidth="3" strokeLinecap="round"/>
          <g fill="url(#noel-ice)" stroke="#90706a" strokeWidth="1.9">
            <circle cx="37" cy="-7" r="8.5"/>
            <path d="M-32 1Q-31-8-23-8Q1-13 24-8Q33-7 33 3T24 10Q1 6-24 10Q-34 11-32 1Z"/>
          </g>
        </g>
        <g id="noel-scarf">
          <path d="M7 2L15 24L27 20L20 1" fill="url(#noel-red)" stroke="#ac1f3b" strokeWidth="2"/>
          <path d="M-20-7Q0-2 20-7Q29-3 22 6Q0 12-22 6Q-29-3-20-7Z" fill="url(#noel-red)" stroke="#a52d37" strokeWidth="2"/>
          <path d="M-12-4L-14 6M-5-3L-7 7M13 16L23 13" stroke="#fff3c9" strokeWidth="3"/>
        </g>
        <g id="noel-ear">
          <circle cx="-24" cy="-19" r="11" fill="#d6955f" stroke="#703a2d" strokeWidth="2.5"/>
          <circle cx="-24" cy="-19" r="6" fill="#fdb59b"/>
        </g>
      </defs>
      <symbol id="noel-santa" viewBox="0 0 100 100">
        <g strokeLinejoin="round">
          <path d="M21 92Q21 62 50 62T79 92Z" fill="url(#noel-red)" stroke="#9c2744" strokeWidth="2.6"/>
          <path d="M20 42Q9 53 18 63Q12 75 28 78Q30 91 42 87Q49 97 59 87Q73 90 74 79Q87 75 82 64Q94 51 79 40Z" fill="url(#noel-ice)" stroke="#b07a60" strokeWidth="2.4"/>
          <ellipse cx="50" cy="50" rx="27" ry="19" fill="#ffc797"/>
          <use href="#noel-face" transform="translate(50 51) scale(1.2 1)"/>
          <path d="M50 60C39 55 34 70 26 64Q31 81 50 69Q69 81 74 64C66 70 61 55 50 60" fill="white" stroke="#e2ac83" strokeWidth="1.8"/>
          <ellipse cx="50" cy="59" rx="7.4" ry="5.5" fill="#fb8171"/>
          <ellipse cx="48" cy="57" rx="2.5" ry="1.4" fill="#ffe1ba"/>
          <use href="#noel-hat" transform="translate(48 36) rotate(-5)"/>
          <use href="#noel-hollybunch" transform="translate(24 34) rotate(-23) scale(.37)"/>
        </g>
      </symbol>
      <symbol id="noel-deer" viewBox="0 0 100 100">
        <g stroke="#75422b" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 36L26 20L27 7M26 21Q12 22 13 11M66 36L74 20L73 7M74 21Q88 22 87 11" strokeWidth="7" fill="none"/>
          <path d="M32 41Q18 23 5 33Q7 54 27 52M68 41Q82 23 95 33Q93 54 73 52" fill="#cc8549" strokeWidth="2.7"/>
          <path d="M23 46 13 37M77 46 87 37" stroke="#ffafa0" strokeWidth="5"/>
          <path d="M20 59Q18 28 50 28T80 59Q89 81 50 84Q11 81 20 59Z" fill="#e59c59" strokeWidth="2.6"/>
        </g>
        <path fill="#ffe9bb" d="M34 40l-4 8 7-3M46 37l4 7 4-7M66 40l4 8-7-3"/>
        <use href="#noel-face" transform="translate(50 56) scale(1.25 1)"/>
        <ellipse cx="50" cy="70" rx="18" ry="12" fill="#fff1cc"/>
        <path d="M46 73Q50 78 54 73" fill="none" stroke="#683129" strokeWidth="2.5" strokeLinecap="round"/>
        <ellipse cx="50" cy="65" rx="10" ry="7.5" fill="url(#noel-glass)"/>
        <ellipse cx="47" cy="62" rx="3.5" ry="1.7" fill="#fff1ed"/>
        <use href="#noel-scarf" transform="translate(50 84) scale(.84 .65)"/>
        <use href="#noel-hollybunch" transform="translate(75 30) rotate(22) scale(.35)"/>
      </symbol>
      <symbol id="noel-snowman" viewBox="0 0 100 100">
        <path d="M28 70L7 54M16 61L16 51M72 70L93 52M85 59L84 49" stroke="#894e36" fill="none" strokeWidth="4" strokeLinecap="round"/>
        <g fill="url(#noel-ice)" stroke="#5389b4" strokeWidth="2.4">
          <ellipse cx="50" cy="75" rx="28" ry="21"/>
          <ellipse cx="50" cy="42" rx="25.5" ry="22"/>
        </g>
        <use href="#noel-face" transform="translate(50 43) scale(.88)"/>
        <path d="M48 44L62 48L49 50Q44 48 48 44" fill="#ff8b2d"/>
        <g transform="rotate(-9 50 29)">
          <path d="M25 25Q28 6 50 6Q72 6 75 25Z" fill="url(#noel-mint)" stroke="#176e62" strokeWidth="2"/>
          <circle cx="51" cy="7" r="6" fill="#ffe392"/>
          <rect x="21" y="21" width="58" height="12" rx="6" fill="#53c8b1" stroke="#146858" strokeWidth="2"/>
          <path d="M28 27h44" stroke="#fff8cf" strokeWidth="4" strokeDasharray="2 5"/>
        </g>
        <use href="#noel-scarf" transform="translate(50 61) rotate(-5) scale(.92)"/>
        <g fill="#315171">
          <circle cx="48" cy="76" r="3"/>
          <circle cx="48" cy="86" r="3"/>
        </g>
      </symbol>
      <symbol id="noel-fir" viewBox="0 0 100 100">
        <rect x="40" y="71" width="20" height="25" rx="4" fill="#a95831"/>
        <g fill="url(#noel-mint)" stroke="#146553" strokeWidth="2.1" strokeLinejoin="round">
          <path d="M50 24L10 78Q8 91 50 87Q92 91 90 78Z"/>
          <path d="M50 18L17 59Q16 69 50 67Q84 69 83 59Z"/>
          <path d="M50 12L24 42Q20 53 50 48Q80 53 76 42Z"/>
        </g>
        <path d="M24 70Q53 70 74 51M34 37Q42 45 61 48" stroke="#ffd86c" strokeWidth="2.6" fill="none"/>
        <g fill="#ff5361" stroke="#fff2d1" strokeWidth="1.3">
          <circle cx="39" cy="46" r="5"/>
          <circle cx="64" cy="67" r="5"/>
          <circle cx="27" cy="77" r="4"/>
        </g>
        <g fill="#ffe05a">
          <circle cx="29" cy="55" r="4"/>
          <circle cx="57" cy="33" r="3.5"/>
          <circle cx="48" cy="78" r="4"/>
        </g>
        <use href="#noel-starlet" transform="translate(50 17) scale(.93)"/>
        <use href="#noel-spark" transform="translate(75 76) scale(.76)"/>
      </symbol>
      <symbol id="noel-bear" viewBox="0 0 100 100">
        <g transform="translate(50 55)">
          <use href="#noel-ear"/>
          <use href="#noel-ear" transform="scale(-1 1)"/>
          <rect x="-33" y="-28" width="66" height="58" rx="28" fill="#e4a364" stroke="#754934" strokeWidth="2.6"/>
          <ellipse cy="10" rx="16" ry="11" fill="#ffe7c4"/>
          <use href="#noel-face" transform="translate(0 -2) scale(1.3 1.1)"/>
          <ellipse cy="5" rx="5" ry="3.6" fill="#492834"/>
          <path d="M-5 12Q0 17 5 12" fill="none" stroke="#753927" strokeWidth="2.4"/>
        </g>
        <use href="#noel-hat" transform="translate(51 28) rotate(12) scale(-.79 .79)"/>
        <use href="#noel-scarf" transform="translate(50 84) scale(.86 .54)"/>
      </symbol>
      <symbol id="noel-bunny" viewBox="0 0 100 100">
        <g stroke="#915870" strokeWidth="2.5" fill="url(#noel-ice)">
          <rect x="24" y="6" width="20" height="44" rx="10" transform="rotate(-12 34 28)"/>
          <rect x="55" y="2" width="21" height="47" rx="11" transform="rotate(13 65 26)"/>
          <rect x="18" y="33" width="64" height="52" rx="25"/>
        </g>
        <path stroke="#ffb0b7" strokeLinecap="round" strokeWidth="7" d="M31 15l3 15M68 12l-4 17"/>
        <use href="#noel-face" transform="translate(50 60) scale(1.23)"/>
        <use href="#noel-hollybunch" transform="translate(72 38) rotate(25) scale(.52)"/>
        <use href="#noel-scarf" transform="translate(50 86) scale(.84 .5)"/>
      </symbol>
      <symbol id="noel-penguin" viewBox="0 0 100 100">
        <path d="M31 90h13M56 90h13" stroke="#f9a02a" strokeWidth="11" strokeLinecap="round"/>
        <path d="M18 64Q12 20 50 19Q88 20 82 64C98 86 89 86 78 77Q72 90 50 90Q28 90 22 77C11 86 2 86 18 64" fill="#214468" stroke="#183453" strokeWidth="2"/>
        <path d="M50 43C27 20 16 64 33 63Q16 88 50 87Q84 88 67 63C84 64 73 20 50 43" fill="url(#noel-ice)"/>
        <use href="#noel-hat" transform="translate(49 29) rotate(-10) scale(.89)"/>
        <use href="#noel-face" transform="translate(50 51)"/>
        <path d="M42 55Q50 51 58 55L50 62Z" fill="#ffa536"/>
        <use href="#noel-scarf" transform="translate(50 66) rotate(6) scale(.89)"/>
      </symbol>
      <symbol id="noel-cookie" viewBox="0 0 100 100">
        <path d="M35 42C16 20 36 5 50 5S84 20 65 42C98 27 102 62 71 60C105 92 63 108 50 74C37 108-5 92 29 60C-2 62 2 27 35 42Z" fill="#cd7938" stroke="#873e2b" strokeWidth="3"/>
        <path d="M32 20Q37 23 42 17T53 17T66 15M18 43l4 7-3 7M82 43l-4 7 3 7M22 79l10 1 5 10M78 79l-10 1-5 10" fill="none" stroke="#fff5d7" strokeWidth="4"/>
        <use href="#noel-face" transform="translate(50 29) scale(.83)"/>
        <use href="#noel-hollybunch" transform="translate(50 49) scale(.44)"/>
        <circle cx="50" cy="61" r="4" fill="#2dab90"/>
        <circle cx="50" cy="70" r="3" fill="#ffdd65"/>
      </symbol>
      <symbol id="noel-cocoa" viewBox="0 0 100 100">
        <path d="M69 41C102 28 103 76 69 70" fill="none" stroke="#c8293f" strokeWidth="10"/>
        <path d="M16 31Q47 22 76 31L73 71Q71 93 46 93Q21 93 19 71Z" fill="url(#noel-red)" stroke="#a72534" strokeWidth="2.5"/>
        <ellipse cx="46" cy="32" rx="29" ry="9" fill="#813924" stroke="#fff0d7" strokeWidth="4"/>
        <path d="M55 30L71 8" stroke="#ee2c38" strokeWidth="9"/>
        <path d="M55 30L71 8" stroke="white" strokeWidth="9" strokeDasharray="5 6"/>
        <path d="M27 32Q19 25 30 22Q24 14 39 13Q48 10 42 4Q63 7 57 18Q69 19 64 29Q61 37 27 32" fill="#fff7e6" stroke="#cf9055" strokeWidth="2"/>
        <use href="#noel-face" transform="translate(46 61)"/>
        <path d="M32 76Q47 82 62 76" stroke="#ffdb9b" strokeWidth="3" strokeDasharray="4 4" fill="none"/>
      </symbol>
      <defs>
        <g id="noel-bowknot" strokeLinejoin="round" strokeLinecap="round">
          <g transform="">
            <path d="M0 4Q-10 27-31 29L-24 39-32 49Q-4 43 3 9Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
            <path d="M2 1C-11-14-38-36-39-14L-44 8Q-44 25 1 6Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
            <path d="M-4 1Q-29-12-38 2Q-40 13-4 4" fill="#ab1536" stroke="none" strokeWidth="2.5"/>
            <path d="M-34-16Q-27-21-10-5" fill="none" stroke="#ffb98c" strokeWidth="3"/>
            <path d="M-32 15Q-22 16-7 8M-6 12Q-12 30-26 33" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          </g>
          <g transform="scale(-1 1)">
            <path d="M0 4Q-10 27-31 29L-24 39-32 49Q-4 43 3 9Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
            <path d="M2 1C-11-14-38-36-39-14L-44 8Q-44 25 1 6Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
            <path d="M-4 1Q-29-12-38 2Q-40 13-4 4" fill="#ab1536" stroke="none" strokeWidth="2.5"/>
            <path d="M-34-16Q-27-21-10-5" fill="none" stroke="#ffb98c" strokeWidth="3"/>
            <path d="M-32 15Q-22 16-7 8M-6 12Q-12 30-26 33" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          </g>
          <rect x="-9" y="-9" width="18" height="20" rx="6" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <circle cx="0" cy="1" r="5" fill="url(#noel-glass)" stroke="none" strokeWidth="2"/>
        </g>
        <g id="noel-crystal">
          <g transform="rotate(0)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(60)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(120)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(180)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(240)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(300)">
            <path d="M0 0V-36M-11-29L0-18 11-29" fill="none" stroke="#f7ffff" strokeWidth="5"/>
            <circle cx="0" cy="-38" r="3" fill="#f7ffff" stroke="none" strokeWidth="2"/>
          </g>
        </g>
      </defs>
      <symbol id="noel-gift" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="15" y="39" width="70" height="52" rx="7" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <rect x="8" y="28" width="84" height="20" rx="5" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <rect x="42" y="29" width="16" height="62" rx="2" fill="url(#noel-gold)" stroke="none" strokeWidth="2.6"/>
          <path d="M46 29C7 21 23-9 46 20L50 27 56 16C80-6 89 27 54 29Z" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.5"/>
          <circle cx="50" cy="27" r="8" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2"/>
          <use href="#noel-spark" transform="translate(27 66) scale(0.8)"/>
          <use href="#noel-spark" transform="translate(72 76) scale(0.65)"/>
        </g>
      </symbol>
      <symbol id="noel-bell" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="82" r="9" fill="#a96127" stroke="none" strokeWidth="2"/>
          <path d="M48 21Q24 22 23 54L12 74Q8 85 50 84T88 74L77 54Q76 20 48 21" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.5"/>
          <path d="M31 53Q31 38 43 34" fill="none" stroke="#fff9e8" strokeWidth="5"/>
          <path d="M17 72Q53 67 83 72" fill="none" stroke="#a96127" strokeWidth="3"/>
          <use href="#noel-bowknot" transform="translate(50 20) scale(.66)"/>
        </g>
      </symbol>
      <symbol id="noel-bauble" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="14" r="9" fill="none" stroke="#a96127" strokeWidth="3"/>
          <rect x="37" y="16" width="26" height="15" rx="3" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <circle cx="50" cy="58" r="36" fill="url(#noel-glass)" stroke="#98253b" strokeWidth="2"/>
          <use href="#noel-crystal" transform="translate(50 58) scale(.67)"/>
          <path d="M24 47Q27 39 36 34" fill="none" stroke="#ffd8ba" strokeWidth="5"/>
          <use href="#noel-spark" transform="translate(80 33) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-flake" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(50 50) rotate(0)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="translate(50 50) rotate(60)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="translate(50 50) rotate(120)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="translate(50 50) rotate(180)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="translate(50 50) rotate(240)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="translate(50 50) rotate(300)">
            <path d="M0 0V-40M-12-32L0-20 12-32" fill="none" stroke="#58bde6" strokeWidth="9"/>
            <circle cx="0" cy="-40" r="5" fill="#8be3fb" stroke="none" strokeWidth="2"/>
          </g>
          <use href="#noel-crystal" transform="translate(50 50)"/>
          <circle cx="50" cy="50" r="8" fill="url(#noel-ice)" stroke="#3575ad" strokeWidth="2"/>
        </g>
      </symbol>
      <symbol id="noel-cane" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <g transform="rotate(25 50 50)">
            <path d="M35 89V27C35 3 69 3 69 29" stroke="#98253b" strokeWidth="22" fill="none"/>
            <path d="M35 89V27C35 3 69 3 69 29" stroke="#fff9e8" strokeWidth="18" fill="none"/>
            <path d="M35 89V27C35 3 69 3 69 29" stroke="#ef3148" strokeWidth="18" strokeDasharray="1 19" fill="none"/>
          </g>
          <use href="#noel-hollybunch" transform="translate(55 62) scale(0.8)"/>
        </g>
      </symbol>
      <symbol id="noel-mitten" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 72C18 68 2 43 12 37Q19 33 29 46C24-14 83-5 81 35Q80 65 66 75Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
          <rect x="23" y="69" width="52" height="21" rx="8" fill="url(#noel-ice)" stroke="#a96127" strokeWidth="2.6"/>
          <use href="#noel-crystal" transform="translate(53 39) scale(.47)"/>
        </g>
      </symbol>
      <symbol id="noel-sock" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M42 24H82V58C82 73 41 94 27 92C0 89 8 56 33 55L42 50Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
          <path d="M24 57Q43 69 35 90C9 100 0 66 24 57M82 47Q60 49 66 77Q84 66 82 47" fill="url(#noel-ice)" stroke="#a96127" strokeWidth="2.5"/>
          <rect x="32" y="9" width="58" height="23" rx="8" fill="url(#noel-ice)" stroke="#a96127" strokeWidth="2.6"/>
          <use href="#noel-hollybunch" transform="translate(46 26) scale(0.48)"/>
        </g>
      </symbol>
      <symbol id="noel-star" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <use href="#noel-starlet" transform="translate(50 49) scale(2.5)"/>
          <use href="#noel-face" transform="translate(50 52) scale(1.06)"/>
          <use href="#noel-spark" transform="translate(81 19) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-heart" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 88C-41 34 34-16 50 32C73-17 139 37 50 88Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="3"/>
          <path d="M20 37Q23 25 33 27" fill="none" stroke="#ffe2d5" strokeWidth="5"/>
          <use href="#noel-face" transform="translate(50 51) scale(1)"/>
          <use href="#noel-spark" transform="translate(84 20) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-wreath" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="52" r="32" fill="none" stroke="#075e54" strokeWidth="19"/>
          <g transform="rotate(0 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(30 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(60 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(90 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(120 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(150 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(180 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(210 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(240 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(270 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(300 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ff5065" stroke="none" strokeWidth="2"/>
          </g>
          <g transform="rotate(330 50 52)">
            <circle cx="50" cy="19" r="10" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
            <circle cx="46" cy="16" r="3" fill="#ffc44a" stroke="none" strokeWidth="2"/>
          </g>
          <use href="#noel-bowknot" transform="translate(50 22) scale(.57)"/>
          <use href="#noel-spark" transform="translate(77 70) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-holly" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <use href="#noel-hollybunch" transform="translate(50 59) scale(1.42)"/>
          <use href="#noel-spark" transform="translate(85 69) scale(0.8)"/>
          <use href="#noel-spark" transform="translate(36 17) scale(0.6)"/>
        </g>
      </symbol>
      <symbol id="noel-candle" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 4C82 45 18 45 50 4" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.5"/>
          <rect x="30" y="34" width="40" height="50" rx="8" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <path d="M30 46Q34 55 40 46T52 53Q59 65 63 48L70 44V35H30Z" fill="url(#noel-ice)" stroke="none" strokeWidth="2.5"/>
          <use href="#noel-hollybunch" transform="translate(50 83) scale(1.05)"/>
        </g>
      </symbol>
      <symbol id="noel-house" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="18" y="41" width="64" height="48" rx="3" fill="#dc8543" stroke="#a96127" strokeWidth="2.6"/>
          <rect x="63" y="14" width="15" height="25" rx="2" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <path d="M6 45L50 9 94 45 88 55 50 28 12 55Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
          <path d="M10 41 50 9 90 41" fill="none" stroke="#f9fcff" strokeWidth="9"/>
          <rect x="41" y="56" width="19" height="33" rx="8" fill="#075e54" stroke="none" strokeWidth="2.6"/>
          <rect x="23" y="53" width="12" height="14" rx="3" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <rect x="66" y="53" width="12" height="14" rx="3" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <use href="#noel-hollybunch" transform="translate(50 49) scale(0.42)"/>
          <path d="M14 90H87" fill="none" stroke="#c9e6f8" strokeWidth="7"/>
        </g>
      </symbol>
      <symbol id="noel-letter" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="7" y="25" width="86" height="59" rx="6" fill="url(#noel-ice)" stroke="#3575ad" strokeWidth="2.6"/>
          <path d="M8 29 50 59 92 29M9 80 37 51M91 80 63 51" fill="none" stroke="#3575ad" strokeWidth="2.5"/>
          <path d="M50 71C20 51 43 39 50 51C57 39 80 51 50 71" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.5"/>
          <use href="#noel-hollybunch" transform="translate(75 25) scale(0.59)"/>
        </g>
      </symbol>
      <symbol id="noel-book" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 30Q27 24 50 37Q73 24 96 30V83Q76 80 50 90Q24 80 4 83Z" fill="#2067d8" stroke="#1a4a92" strokeWidth="3"/>
          <g transform="">
            <path d="M10 20Q30 16 50 30V81Q33 70 10 74Z" fill="url(#noel-ice)" stroke="#3575ad" strokeWidth="2.5"/>
            <path d="M17 35Q29 33 41 40M17 47Q29 45 41 52M17 59Q29 57 41 64" fill="none" stroke="#95b7d7" strokeWidth="3"/>
          </g>
          <g transform="translate(100 0) scale(-1 1)">
            <path d="M10 20Q30 16 50 30V81Q33 70 10 74Z" fill="url(#noel-ice)" stroke="#3575ad" strokeWidth="2.5"/>
            <path d="M17 35Q29 33 41 40M17 47Q29 45 41 52M17 59Q29 57 41 64" fill="none" stroke="#95b7d7" strokeWidth="3"/>
          </g>
          <path d="M69 19 80 17V48L74 42 69 50Z" fill="url(#noel-red)" stroke="#98253b" strokeWidth="1.8"/>
          <use href="#noel-spark" transform="translate(37 15) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-beanie" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 69Q18 19 50 19T84 69" fill="url(#noel-mint)" stroke="#075e54" strokeWidth="2.5"/>
          <path d="M20 51L30 43 40 52 50 43 60 52 70 43 80 51" fill="none" stroke="#fff9e8" strokeWidth="5"/>
          <circle cx="50" cy="15" r="12" fill="url(#noel-ice)" stroke="#3575ad" strokeWidth="2"/>
          <rect x="10" y="62" width="80" height="24" rx="8" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <use href="#noel-hollybunch" transform="translate(69 70) scale(0.5)"/>
        </g>
      </symbol>
      <symbol id="noel-pinecookie" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 6L20 40H30L13 62H25L9 81H42V92H58V81H91L75 62H87L70 40H80Z" fill="#d98a46" stroke="#a96127" strokeWidth="3"/>
          <path d="M50 17L30 37Q57 53 68 37L50 17M28 52Q50 65 72 52M24 69Q50 82 76 69" fill="none" stroke="#fff9e8" strokeWidth="5"/>
          <circle cx="50" cy="33" r="5" fill="url(#noel-red)" stroke="none" strokeWidth="2"/>
          <circle cx="41" cy="66" r="4" fill="url(#noel-mint)" stroke="none" strokeWidth="2"/>
          <circle cx="63" cy="65" r="4" fill="url(#noel-red)" stroke="none" strokeWidth="2"/>
        </g>
      </symbol>
      <symbol id="noel-drum" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="10" y="38" width="80" height="48" rx="8" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <path d="M14 47L27 78 42 47 58 78 73 47 86 78" fill="none" stroke="#ffc44a" strokeWidth="5"/>
          <rect x="8" y="36" width="84" height="10" rx="5" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <rect x="8" y="77" width="84" height="10" rx="5" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <path d="M10 11 46 35M90 11 54 35" fill="none" stroke="#a96127" strokeWidth="6"/>
          <circle cx="44" cy="32" r="8" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2"/>
          <circle cx="56" cy="32" r="8" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2"/>
        </g>
      </symbol>
      <symbol id="noel-globe" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="43" r="38" fill="#b0e5ff" stroke="#3575ad" strokeWidth="3"/>
          <use href="#noel-fir" x="20" y="14" width="60" height="60"/>
          <path d="M23 65Q48 54 77 65L65 78H35Z" fill="url(#noel-ice)" stroke="none" strokeWidth="2.5"/>
          <rect x="18" y="74" width="64" height="18" rx="7" fill="url(#noel-red)" stroke="#98253b" strokeWidth="2.6"/>
          <use href="#noel-spark" transform="translate(29 28) scale(0.7)"/>
          <circle cx="69" cy="32" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <circle cx="23" cy="51" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <use href="#noel-spark" transform="translate(50 83) scale(0.7)"/>
        </g>
      </symbol>
      <symbol id="noel-bow" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <use href="#noel-bowknot" transform="translate(50 42)"/>
          <use href="#noel-spark" transform="translate(78 18) scale(1)"/>
        </g>
      </symbol>
      <symbol id="noel-lantern" viewBox="0 0 100 100">
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="15" r="10" fill="none" stroke="#075e54" strokeWidth="4"/>
          <rect x="25" y="34" width="50" height="47" rx="5" fill="url(#noel-gold)" stroke="#a96127" strokeWidth="2.6"/>
          <path d="M35 36V79M65 36V79" fill="none" stroke="#075e54" strokeWidth="4"/>
          <path d="M13 36L39 16H61L87 36Z" fill="url(#noel-mint)" stroke="#075e54" strokeWidth="2.5"/>
          <rect x="15" y="78" width="70" height="13" rx="5" fill="url(#noel-mint)" stroke="#075e54" strokeWidth="2.6"/>
          <use href="#noel-hollybunch" transform="translate(71 38) scale(0.58)"/>
          <use href="#noel-spark" transform="translate(48 57) scale(1)"/>
        </g>
      </symbol>
      <defs>
        <g id="noel-needle">
          <path d="M0 0Q15 -10 33 0Q17 5 0 0" fill="url(#noel-mint)" stroke="none" strokeWidth="2.5"/>
          <path d="M5 0L28-1" fill="none" stroke="#7ec895" strokeWidth="0.8"/>
        </g>
        <g id="noel-pine">
          <path d="M0 0L55 0" fill="none" stroke="#075e54" strokeWidth="3"/>
          <g transform="translate(0 0)">
            <use href="#noel-needle" transform="rotate(-52)"/>
            <use href="#noel-needle" transform="rotate(52)"/>
          </g>
          <g transform="translate(8 0)">
            <use href="#noel-needle" transform="rotate(-46)"/>
            <use href="#noel-needle" transform="rotate(46)"/>
          </g>
          <g transform="translate(16 0)">
            <use href="#noel-needle" transform="rotate(-40)"/>
            <use href="#noel-needle" transform="rotate(40)"/>
          </g>
          <g transform="translate(24 0)">
            <use href="#noel-needle" transform="rotate(-34)"/>
            <use href="#noel-needle" transform="rotate(34)"/>
          </g>
          <g transform="translate(32 0)">
            <use href="#noel-needle" transform="rotate(-28)"/>
            <use href="#noel-needle" transform="rotate(28)"/>
          </g>
          <use href="#noel-needle" transform="translate(36 0)"/>
        </g>
      </defs>
      <symbol id="noel-spray" viewBox="0 0 420 110">
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M0 0Q90 43 240 26T400 0H0" fill="#075e54" stroke="none" strokeWidth="2.5"/>
          <use href="#noel-pine" transform="translate(0 10) rotate(17) scale(1.25)"/>
          <use href="#noel-pine" transform="translate(22 13) rotate(14.4) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(44 17) rotate(11.8) scale(1.19)"/>
          <use href="#noel-pine" transform="translate(66 20) rotate(9.2) scale(1.16)"/>
          <use href="#noel-pine" transform="translate(88 22) rotate(6.6) scale(1.13)"/>
          <use href="#noel-pine" transform="translate(110 24) rotate(4) scale(1.10)"/>
          <use href="#noel-pine" transform="translate(132 25) rotate(1.3999999999999986) scale(1.07)"/>
          <use href="#noel-pine" transform="translate(154 25) rotate(-1.1999999999999993) scale(1.04)"/>
          <use href="#noel-pine" transform="translate(176 24) rotate(-3.8000000000000007) scale(1.01)"/>
          <use href="#noel-pine" transform="translate(198 23) rotate(-6.400000000000002) scale(0.98)"/>
          <use href="#noel-pine" transform="translate(220 21) rotate(-9) scale(0.95)"/>
          <use href="#noel-pine" transform="translate(242 19) rotate(-11.600000000000001) scale(0.92)"/>
          <use href="#noel-pine" transform="translate(264 16) rotate(-14.200000000000003) scale(0.89)"/>
          <use href="#noel-pine" transform="translate(286 12) rotate(-16.800000000000004) scale(0.86)"/>
          <use href="#noel-pine" transform="translate(308 9) rotate(-19.4) scale(0.83)"/>
          <use href="#noel-pine" transform="translate(330 5) rotate(-22) scale(0.80)"/>
          <use href="#noel-pine" transform="translate(352 2) rotate(-24.6) scale(0.77)"/>
          <use href="#noel-pine" transform="translate(0 0) rotate(28) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(28 0) rotate(25) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(56 0) rotate(22) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(84 0) rotate(19) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(112 0) rotate(16) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(140 0) rotate(13) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(168 0) rotate(10) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(196 0) rotate(7) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(224 0) rotate(4) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(252 0) rotate(1) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(280 0) rotate(-2) scale(1.22)"/>
          <use href="#noel-pine" transform="translate(308 0) rotate(-5) scale(1.22)"/>
          <path d="M0 27Q48 72 98 32Q186 79 245 26Q307 59 379 7" fill="none" stroke="#ffcd5a" strokeWidth="2"/>
          <circle cx="6" cy="32" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="6" cy="32" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="29" cy="45" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="29" cy="45" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="55" cy="50" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="55" cy="50" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="80" cy="43" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="80" cy="43" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="130" cy="45" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="130" cy="45" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="153" cy="51" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="153" cy="51" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="178" cy="53" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="178" cy="53" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="201" cy="49" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="201" cy="49" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="224" cy="41" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="224" cy="41" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="261" cy="33" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="261" cy="33" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="288" cy="38" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="288" cy="38" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="315" cy="37" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="315" cy="37" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="342" cy="28" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="342" cy="28" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <circle cx="364" cy="17" r="7" fill="#ffdc6570" stroke="none" strokeWidth="2"/>
          <circle cx="364" cy="17" r="3.7" fill="#fffac8" stroke="#ffe494" strokeWidth="1.5"/>
          <use href="#noel-hollybunch" transform="translate(21 18) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(71 23) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(121 27) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(171 28) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(221 28) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(271 24) scale(0.68)"/>
          <use href="#noel-hollybunch" transform="translate(321 19) scale(0.68)"/>
          <path d="M38 35V70" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          <rect x="33" y="67" width="10" height="7" rx="2" fill="url(#noel-gold)" stroke="none" strokeWidth="2.6"/>
          <circle cx="38" cy="86" r="14" fill="url(#noel-gold)" stroke="#ffda70" strokeWidth="1.2"/>
          <circle cx="34" cy="80" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <use href="#noel-crystal" transform="translate(38 86) scale(.2)"/>
          <path d="M169 35V73" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          <rect x="164" y="70" width="10" height="7" rx="2" fill="url(#noel-gold)" stroke="none" strokeWidth="2.6"/>
          <circle cx="169" cy="93" r="18" fill="url(#noel-glass)" stroke="#ffda70" strokeWidth="1.2"/>
          <circle cx="165" cy="87" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <use href="#noel-crystal" transform="translate(169 93) scale(.2)"/>
          <path d="M236 35V54" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          <rect x="231" y="51" width="10" height="7" rx="2" fill="url(#noel-gold)" stroke="none" strokeWidth="2.6"/>
          <circle cx="236" cy="68" r="12" fill="url(#noel-gold)" stroke="#ffda70" strokeWidth="1.2"/>
          <circle cx="232" cy="62" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <use href="#noel-crystal" transform="translate(236 68) scale(.2)"/>
          <path d="M316 35V51" fill="none" stroke="#ffc44a" strokeWidth="2"/>
          <rect x="311" y="48" width="10" height="7" rx="2" fill="url(#noel-gold)" stroke="none" strokeWidth="2.6"/>
          <circle cx="316" cy="63" r="10" fill="url(#noel-glass)" stroke="#ffda70" strokeWidth="1.2"/>
          <circle cx="312" cy="57" r="3" fill="#fff9e8" stroke="none" strokeWidth="2"/>
          <use href="#noel-crystal" transform="translate(316 63) scale(.2)"/>
          <use href="#noel-bowknot" transform="translate(96 37) rotate(-8) scale(1.34)"/>
          <use href="#noel-bowknot" transform="translate(267 22) rotate(10) scale(.67)"/>
          <use href="#noel-starlet" transform="translate(200 29) rotate(20) scale(.92)"/>
          <use href="#noel-spark" transform="translate(128 20) scale(1)"/>
          <use href="#noel-spark" transform="translate(31 31) scale(1)"/>
          <use href="#noel-spark" transform="translate(347 14) scale(1)"/>
          <use href="#noel-spark" transform="translate(151 73) scale(0.6)"/>
        </g>
      </symbol>
    </svg>
  );
}
