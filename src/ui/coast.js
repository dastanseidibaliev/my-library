// Decorative, scalable landscape. Repeated details use a fixed seed to avoid layout changes.
export function coast() {
  let seed = 721;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const n = (v) => Math.round(v * 10) / 10;
  const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('');
  const stars = repeat(
    115,
    () =>
      `<circle cx="${n(rand() * 845)}" cy="${n(rand() * 228)}" r="${n(0.35 + 1.05 * rand())}" opacity="${n(0.35 + rand() * 0.6)}"/>`,
  );
  const forest = (from, to, base, height, color) =>
    `<g fill="${color}">${repeat(Math.round((to - from) / 4), (i) => {
      const x = from + i * 4;
      const y = base(x);
      return `<use href="#fir" transform="translate(${x} ${n(y)}) scale(${n(((0.24 + rand() * 0.82) * height) / 100)})"/>`;
    })}</g>`;
  const ripples = repeat(220, () => {
    const x = rand() * 770,
      y = 267 + rand() * 150;
    return `<path d="M${n(x)} ${n(y)}h${n(rand() * 34 + 2)}" opacity="${n(rand() * 0.4 + 0.1)}"/>`;
  });
  const glow = repeat(120, () => {
    const d = rand();
    return `<path d="M${n(435 + (rand() - 0.5) * (88 + d * 100))} ${n(268 + d * 141)}h${n(6 + rand() * (42 - d * 18))}" stroke-width="${n(1 + rand() * 2.1)}" opacity="${n((1 - d * 0.78) * rand() + 0.15)}"/>`;
  });
  return `<svg class="coast" viewBox="0 0 860 420" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="sky" x2="0" y2="1">
  <stop stop-color="#102445"/><stop offset=".27" stop-color="#214c71"/><stop offset=".5" stop-color="#7092a6"/><stop offset=".64" stop-color="#ffc390"/>
 </linearGradient>
 <linearGradient id="haze"><stop stop-color="#142b4b"/><stop offset=".28" stop-color="#142b4b" stop-opacity=".84"/><stop offset=".58" stop-color="#142b4b" stop-opacity="0"/></linearGradient>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff4c2"/><stop offset="1" stop-color="#ffb671"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffce93" stop-opacity=".55"/><stop offset="1" stop-color="#ffca79" stop-opacity="0"/></radialGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="#77b6bd"/><stop offset=".28" stop-color="#3784a2"/><stop offset="1" stop-color="#14355b"/></linearGradient>
 <linearGradient id="ray"><stop stop-color="#ffe09a" stop-opacity="0"/><stop offset="1" stop-color="#ffedb7" stop-opacity=".72"/></linearGradient>
 <path id="fir" d="M-1 0V-11L-20-8L-14-14L-18-14L-10-25L-16-23L-9-34L-15-33L-8-44L-13-42L-7-54L-10-52L-5-64L-8-62L-3-76L-5-75L0-100L4-78L3-79L8-63L5-65L11-51L7-53L14-40L8-43L16-29L11-30L19-18L13-21L22-8L2-12L1 0Z"/>
 <path id="bird" d="M-14-4Q-5-4 0 0Q5-6 14-6Q4-3 0 4Q-5-2-14-4"/>
 <path id="shine" d="M0-8L1.5-1.5 6 0 1.5 1.5 0 8-1.5 1.5-6 0-1.5-1.5Z"/>
 <filter id="texture"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter>
 </defs>
 <path fill="url(#sky)" d="M0 0h860v420H0z"/>
 <g fill="#fff0c1">${stars}
 <use href="#shine" x="304" y="55"/><use href="#shine" x="241" y="169"/><use href="#shine" x="542" y="36"/><use href="#shine" x="773" y="81"/><use href="#shine" x="395" y="117"/></g>
 <circle fill="url(#halo)" cx="458" cy="166" r="214"/>
 <g fill="none" stroke="#ffdfab" opacity=".4"><circle cx="458" cy="166" r="105" stroke-width=".7"/><circle cx="458" cy="166" r="113" stroke-width=".4"/></g>
 <circle fill="url(#sun)" cx="458" cy="166" r="93"/>
 <path fill="#ffdfb7" opacity=".57" d="M156 147l99-4 17-6 49 1 7 3 100 6zM472 164l69-4 15-5 36 2 7 3 51 4zM355 124l-45 3H176l94-6zM658 126l73-6 38 2 10 3 76 1z"/>
 <path fill="#6e829a" d="M100 265L226 170 324 219 391 188 469 231 554 184 566 190 590 169 690 228 807 149 860 203V288H0Z"/>
 <path fill="#feb88b" opacity=".65" d="M343 211l48-23 43 24-34-13 10 10-23-12-20 11 16-12zM517 207l37-23 12 6 24-21 20 14-19-6-31 27 6-10z"/>
 <path fill="#405f7d" d="M0 232L205 139 239 154 328 206 355 206 425 237 451 245 509 223 548 216 602 190 704 214 860 155V285H0Z"/>
 <path fill="#274a66" d="M0 199L180 185 283 220 325 229 365 247 466 263H0ZM870 161L783 175 713 194 639 213 593 235 549 243 493 266H870Z"/>
 ${forest(229, 406, (x) => 209 + (x - 229) * 0.31, 22, '#274a66')}
 ${forest(538, 853, (x) => 254 - (x - 538) * 0.27, 19, '#274a66')}
 <path fill="url(#water)" d="M0 265H860V420H0z"/>
 <g stroke="#b7e2df" fill="none">${ripples}</g>
 <g stroke="#ffcd89" fill="none">${glow}</g>
 <path fill="#143552" d="M0 200Q231 193 298 249L332 265 390 278 331 282 300 294 0 311Z"/>
 ${forest(152, 330, (x) => 219 + (x - 152) * 0.32, 52, '#143552')}
 <path fill="#0c293e" d="M0 188Q163 190 237 262L257 273 304 285 325 302 301 308 335 315 357 322 0 341Z"/>
 ${forest(100, 303, (x) => 200 + (x - 100) * 0.5, 86, '#0c293e')}
 <g fill="#192e48">
 <use href="#bird" x="420" y="158"/><use href="#bird" transform="translate(385 173) scale(.65)"/><use href="#bird" transform="translate(455 178) scale(.8)"/><use href="#bird" transform="translate(504 149) scale(.65)"/><use href="#bird" transform="translate(489 138) scale(.42)"/>
 </g>
 <g transform="translate(411 300)"><path fill="#14283d" d="M-30-3Q-1 0 26-4L18 4H-21ZM-3-60h2V0h-2Z"/><path fill="#ffe2ac" d="M-6-52Q-20-20-28-7L-6-6ZM1-56Q22-39 20-7L1-6Z"/><path fill="#fc6a37" d="M-3-58L-16-56-3-53Z"/></g>
 <path opacity=".52" stroke="#102b42" stroke-width="2" d="M393 307h35m-44 4h24m0 4h13m-23 2h8m-3 4h14"/>
 <path fill="url(#ray)" d="M677 83L273-9 262 68 677 92Z"/>
 <g transform="translate(680 90)">
 <path fill="#15283e" d="M-28 148L-16 16H16L30 148Z"/>
 <path fill="#ffdda6" d="M-26 148L-15 16H14L28 148Z"/>
 <path fill="#eb603a" d="M-18 45Q0 42 17 45L20 73Q0 70-20 73ZM-23 101Q0 98 23 101L26 131Q0 127-25 131Z"/>
 <path fill="#142a48" opacity=".6" d="M4 15H15L30 153H7Z"/>
 <path fill="#142a48" d="M-24 12H24L18 22H-18ZM-17-11L-4-20V-23H4V-20L17-11Z"/>
 <path stroke="#142a48" stroke-width="2" d="M0-20V-33"/>
 <path fill="#ffe790" stroke="#172c43" stroke-width="3" d="M-12-10H12V11H-12Z"/>
 <path stroke="#13273c" stroke-width="1.5" fill="none" d="M-23 12V3H23V12M-17 3V12M17 3V12M-6-9V12M6-9V12"/>
 <path fill="#162842" d="M-8 37V28h6v9Zm-2 54V80h7v11Zm-3 55V134h10v12Z"/>
 <circle fill="url(#halo)" r="43"/><circle fill="#fff8c3" r="6"/>
 <path fill="#fff0cb" d="M-94 148v-24l16-16 16 16v24Z"/>
 <path fill="#9d6c54" d="M-62 124H-28V148H-62Z"/>
 <path fill="#bd3924" d="M-102 126L-78 105H-45L-23 126H-62L-78 111L-94 126Z"/>
 <path fill="#ff7945" d="M-78 105H-45L-23 126H-59Z"/>
 <path fill="#192c44" d="M-82 147v-16h8v16ZM-81 124v-6h6v6Z"/>
 <path fill="#ffde8a" d="M-55 139v-9h6v9ZM-42 139v-9h6v9Z"/>
 </g>
 <path fill="#193650" d="M528 291L563 279 580 260 570 258 579 246 617 236 668 232 700 233 749 213 860 210V378L571 307Z"/>
 <path fill="#94574b" d="M571 259L579 246 617 236 693 231 664 238 619 242 613 249 597 249ZM561 286L594 258 612 255 588 265 580 280Z"/>
 <path fill="#0b233a" d="M493 341L560 302 591 296 619 276 644 263 675 260 706 231 747 241 798 175 860 166V420H599L621 391 543 370 593 349Z"/>
 <path fill="#1c4658" d="M543 315L618 276 636 273 604 295 611 294 569 310ZM628 280L645 262 677 259 659 267 642 269ZM674 262L706 230 750 238 716 239Z"/>
 ${forest(716, 866, (x) => 266 - (x - 716) * 0.43, 116, '#0b233a')}
 <g fill="#071d31"><use href="#fir" transform="translate(838 323) scale(2.7)"/><use href="#fir" transform="translate(791 328) scale(1.94)"/><use href="#fir" transform="translate(754 337) scale(1.62)"/>
 <path d="M0 298L184 304 270 356 316 364 365 398 425 420H0ZM860 220L765 293 722 315 658 340 643 359 597 378 574 404 515 420H860Z"/></g>
 ${forest(5, 303, (x) => 274 + x * 0.42, 98, '#071d31')}
 ${forest(611, 850, (x) => 402 - (x - 611) * 0.48, 80, '#071d31')}
 <path filter="url(#texture)" opacity=".115" style="mix-blend-mode:overlay" d="M0 0h860v420H0Z"/>
 <path fill="url(#haze)" d="M0 0h860v420H0Z"/>
 </svg>`;
}
