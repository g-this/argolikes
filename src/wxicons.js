// Weather icons drawn as glossy SVG (sun, moon, clouds, rain, snow, storm, fog), in the Weather App style.
// The gradients live once per page in WX_DEFS (put it in the page, not inside a hidden section).

export function wxKind(code, day = 1, precip = 0) {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || precip >= 0.2) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code === 3) return "cloud";
  if (code === 1 || code === 2) return day ? "sun-cloud" : "moon-cloud";
  return day ? "sun" : "moon";
}

export const WX_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<radialGradient id="wx-sun" cx=".38" cy=".35"><stop offset="0" stop-color="#FFF1C2"/><stop offset="1" stop-color="#FFB83D"/></radialGradient>
<radialGradient id="wx-moon" cx=".35" cy=".35"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D6F2"/></radialGradient>
<linearGradient id="wx-cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#A9C2EE"/></linearGradient>
<linearGradient id="wx-dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C7D3EA"/><stop offset="1" stop-color="#7D8FB3"/></linearGradient>
<linearGradient id="wx-drop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8CC4FF"/><stop offset="1" stop-color="#3577E8"/></linearGradient>
</defs></svg>`;

const CLOUD = (fill, dx = 0, dy = 0) => `<path transform="translate(${dx} ${dy})" d="M18 52a14 14 0 1 1 4-27.5A18 18 0 0 1 56 30a11 11 0 0 1-3 22z" fill="url(#${fill})"/>`;
const SUN = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#FFB83D" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#wx-sun)"/>`;
const MOON = (cx, cy, r) => `<path d="M${cx + r * 0.3} ${cy - r}a${r} ${r} 0 1 0 ${r * 0.7} ${r * 1.6}A${r * 0.85} ${r * 0.85} 0 0 1 ${cx + r * 0.3} ${cy - r}z" fill="url(#wx-moon)"/>`;
const DROPS = `<g fill="url(#wx-drop)"><path d="M22 56c0 3-4 3-4 0l2-5z"/><path d="M34 60c0 3-4 3-4 0l2-5z"/><path d="M46 56c0 3-4 3-4 0l2-5z"/></g>`;

const SHAPES = {
  sun: SUN(32, 32, 16),
  moon: MOON(30, 32, 16),
  "sun-cloud": SUN(42, 22, 12) + CLOUD("wx-cloud", 0, 6),
  "moon-cloud": MOON(40, 22, 11) + CLOUD("wx-cloud", 0, 6),
  cloud: CLOUD("wx-dark", 6, -2) + CLOUD("wx-cloud", -2, 6),
  fog: CLOUD("wx-cloud", 0, -4) + `<g stroke="#C9D6F2" stroke-width="3" stroke-linecap="round"><path d="M12 54h40M18 60h28"/></g>`,
  rain: CLOUD("wx-dark", 0, -6) + DROPS,
  snow: CLOUD("wx-cloud", 0, -6) + `<g fill="#FFFFFF"><circle cx="20" cy="56" r="3"/><circle cx="32" cy="60" r="3"/><circle cx="44" cy="56" r="3"/></g>`,
  storm: CLOUD("wx-dark", 0, -6) + `<path d="M34 44l-8 12h6l-4 9 11-14h-6l4-7z" fill="#FFD166"/>`,
};

export function wxIcon(code, day = 1, size = 32, precip = 0) {
  return `<svg width="${size}" height="${size}" viewBox="-2 -2 72 70" aria-hidden="true" class="wxi">${SHAPES[wxKind(code, day, precip)]}</svg>`;
}
