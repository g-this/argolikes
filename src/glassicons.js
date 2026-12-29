// Icons: the site's emoji become small colour illustrations, in the style of the weather icons
// (bigger in icon slots such as strips and tiles, text-sized inline). Unknown emoji stay as they are.

// 24×24 line glyphs (drawn with stroke="currentColor").
const G = {
  bus: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 20l1-3M16 20l-1-3"/><circle cx="8.5" cy="13.5" r=".6"/><circle cx="15.5" cy="13.5" r=".6"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>',
  film: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l16-4 1 3.5M7 8l2.5 1.5M12 6.8l2.5 1.6M10 12.5v5l4.5-2.5z"/>',
  people: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a3.6 3.6 0 0 1 6.5-2"/>',
  landmark: '<path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  tag: '<path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.5"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17v.3"/>',
  mountain: '<path d="M2.5 19.5 9 8l3.5 6 2-3 7 8.5z"/><path d="M7.4 11 9 12.5l1.6-1.4"/>',
  flame: '<path d="M12 21c-4 0-6.5-2.7-6.5-6.3 0-3.7 3.2-5.6 3.6-10.2 2.6 1.6 4.3 4 4.4 6.7.9-.7 1.5-1.8 1.6-3.1 1.9 1.7 3.4 4 3.4 6.6 0 3.6-2.5 6.3-6.5 6.3z"/>',
  boot: '<path d="M7 3h6l-.5 8 6.5 3c1.2.6 2 1.8 2 3.2V19H4V12l3-1z"/><path d="M4 16h17M10 7h2.5M10 10h2.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5 21 7.5v9l-5-3"/>',
  beach: '<path d="M4 12a8 8 0 0 1 16 0z"/><path d="M12 12v8M12 4v-.5M3 20h18"/>',
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  masks: '<path d="M3 5h10v6a5 5 0 0 1-10 0z"/><path d="M5.5 8.5h1.5M9 8.5h1.5M6 12.5q2 1.6 4 0"/><path d="M14.5 9h6.5v5a5 5 0 0 1-8.3 3.7"/><path d="M16 12.3h1M19 12.3h1M16 16q1.5-1.3 3 0"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
  clip: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
  cloudsun: '<path d="M7.5 19h9a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.4A2.9 2.9 0 0 0 7.5 19z"/><path d="M15 5.5V3.5M19.2 7.3l1.4-1.4M20.5 11.5h1.5"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  wave: '<path d="M2.5 9c2 0 2-1.5 4-1.5S8.5 9 10.5 9s2-1.5 4-1.5S16.5 9 18.5 9s2-1.5 3-1.5M2.5 14c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 3-1.5M2.5 19c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 3-1.5"/>',
  news: '<path d="M4 5h12v14H6a2 2 0 0 1-2-2zM16 9h4v8a2 2 0 0 1-2 2h-2"/><path d="M7 9h6M7 12.5h6M7 16h4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z"/>',
  shop: '<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16v.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 10z"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>',
  church: '<path d="M12 2.5v4M10 4.5h4M7 21v-9l5-4.5 5 4.5v9M3.5 21v-5l3.5-2.5M20.5 21v-5L17 13.5M2.5 21h19M10.5 21v-3.5a1.5 1.5 0 0 1 3 0V21"/>',
  megaphone: '<path d="M4 10v4h3l9 5V5L7 10z"/><path d="M7 14l1.5 5.5H11L10 15M19 9.5a3.5 3.5 0 0 1 0 5"/>',
  cake: '<path d="M4 20.5h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 15.5c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0M8 11.5V8.5M12 11.5V8.5M16 11.5V8.5M8 5.8v.2M12 5.3v.2M16 5.8v.2"/>',
  party: '<path d="M4 20 8.5 7.5l8 8z"/><path d="M13 5.5l.5-2.5M17 8l2.5-1M18.5 12h2.5M14 9.5c1.5-1.5 3-1.5 4.5-1"/>',
  frame: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 16 9 10.5l4 4 2.5-2.5 5 5"/><circle cx="15.5" cy="8.5" r="1.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  euro: '<path d="M18 6.3A7 7 0 1 0 18 17.7M4 10h10M4 14h9"/>',
  pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
  phone: '<path d="M5 3.5h3.5l2 5-2.5 1.5a11 11 0 0 0 6 6l1.5-2.5 5 2V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  tools: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2z"/><path d="M4 4l5 5M3 7l4-4"/>',
  umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 1-4 0M12 3v-.5"/>',
  cloud: '<path d="M7 19h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 19z"/>',
  fog: '<path d="M7 13h10a4 4 0 0 0 .5-8M17.5 5A6 6 0 0 0 6 6.5 3.3 3.3 0 0 0 4.5 13"/><path d="M3 16.5h18M5 20h14"/>',
  rain: '<path d="M7 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 15z"/><path d="M8 18l-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5"/>',
  storm: '<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M12.5 14 10.5 18h3l-2 3.5"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7h6L18 16M9.5 9 12 16h2.5M14 6h2.5"/>',
  cable: '<path d="M2.5 4.5l19 4"/><path d="M12 6.5v3"/><rect x="6.5" y="9.5" width="11" height="10" rx="3"/><path d="M6.5 14h11"/>',
  wheel: '<circle cx="12" cy="4.8" r="1.8"/><path d="M8 21l2-7.5h4M8 9.5l3.5 1 2.5 4 3 6.5M7.5 9.5a6 6 0 1 0 8 9"/>',
  sparkles: '<path d="M10 3.5l1.8 4.7 4.7 1.8-4.7 1.8L10 16.5l-1.8-4.7L3.5 10l4.7-1.8z"/><path d="M18 14l.9 2.1 2.1.9-2.1.9L18 20l-.9-2.1L15 17l2.1-.9z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M3 12.5h18"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  tree: '<path d="M12 3 6 11h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 3-1.5 4.5h-5L8 10.5zM12 7.5V3.2M16 10.5l4-1.5M14.5 15l2.5 3.5M9.5 15 7 18.5M8 10.5 4 9"/>',
  wine: '<path d="M7.5 3h9l-.5 5a4 4 0 0 1-8 0z"/><path d="M12 12v8M8.5 20.5h7M7.8 6.5h8.4"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11M7.5 3c0 5 9 6 9 9s-9 4-9 9M16.5 3c0 5-9 6-9 9s9 4 9 9"/>',
  ferry: '<path d="M3 15.5 5 20h14l2-4.5z"/><path d="M6 15.5V11h12v4.5M9 11V7.5h6V11M12 7.5V4"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 15-14-.5 10-6 15-14 15"/><path d="M5 19c3-4 6-6.5 9.5-8.5"/>',
  wheat: '<path d="M12 21V8M12 12.5c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zm0 0c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 17c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zm0 0c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 8c-1.5-1-1.5-3.5 0-5 1.5 1.5 1.5 4 0 5z"/>',
  noentry: '<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>',
  pencil: '<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14 6.5l3.5 3.5"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5V21"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  flower: '<circle cx="12" cy="10" r="2.5"/><path d="M12 7.5a3 3 0 1 1 3-3 3 3 0 1 1 1.5 5.5A3 3 0 1 1 13 13.5 3 3 0 1 1 7.5 12 3 3 0 1 1 9 7a3 3 0 1 1 3 .5zM12 12.5V21M12 18c-2 0-3.5-1-4-3"/>',
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M7 3.5c-.8 1 .8 2 0 3M11 3.5c-.8 1 .8 2 0 3"/>',
  sunrise: '<path d="M6.5 16a5.5 5.5 0 0 1 11 0M2.5 16h19M5 20h14M12 3.5V7M9.5 5.5 12 3l2.5 2.5M4.2 9.7l1.4 1.4M19.8 9.7l-1.4 1.4"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M9 21l2.5-7 3 3V21M11.5 14l1-5.5-3.5 1.5-1.5 3.5M12.5 8.5l2.5 3 3 1"/>',
  train: '<rect x="5.5" y="3" width="13" height="14" rx="3.5"/><path d="M5.5 10h13M9 17l-2 4M15 17l2 4M8.5 13.5h.1M15.5 13.5h.1"/>',
  ski: '<path d="M3 17.5l18-6M14.5 3.8a1.6 1.6 0 1 1 0 .1M7 13l3-5 4 2 3-2M10 8l1.5 5.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.2"/>',
  gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5C10.5 5 7 5 7.2 7 7.4 8.6 12 8.5 12 8.5zm0 0c1.5-3.5 5-3.5 4.8-1.5-.2 1.6-4.8 1.5-4.8 1.5z"/>',
};

// Emoji -> [glyph, colour family].
const MAP = {
  "🚌": ["bus", "blue"], "📍": ["pin", "red"], "📅": ["cal", "teal"], "🗓️": ["cal", "teal"], "🎬": ["film", "pink"],
  "👨‍👩‍👧": ["people", "violet"], "🏛️": ["landmark", "amber"], "❄️": ["snow", "sky"], "🏷️": ["tag", "orange"],
  "🌨️": ["snow", "sky"], "✅": ["check", "green"], "⚠️": ["alert", "orange"], "⛷️": ["ski", "sky"], "🔥": ["flame", "red"],
  "🥾": ["boot", "green"], "📹": ["video", "violet"], "🏖️": ["beach", "sky"], "🗺️": ["map", "teal"], "🛡️": ["shield", "blue"],
  "🎭": ["masks", "pink"], "🧸": ["star", "amber"], "🎵": ["music", "violet"], "⚡": ["bolt", "amber"], "📋": ["clip", "blue"],
  "🌦️": ["cloudsun", "sky"], "🌬️": ["wind", "sky"], "☀️": ["sun", "amber"], "🌊": ["wave", "sky"], "📰": ["news", "blue"],
  "🧭": ["compass", "teal"], "🏪": ["shop", "orange"], "⛪": ["church", "amber"], "📢": ["megaphone", "orange"],
  "🎂": ["cake", "pink"], "🎉": ["party", "pink"], "🖼️": ["frame", "violet"], "🔔": ["bell", "orange"], "💶": ["euro", "green"],
  "💊": ["pill", "green"], "📞": ["phone", "green"], "☎️": ["phone", "green"], "🌐": ["globe", "blue"], "🔎": ["search", "blue"],
  "🛠️": ["tools", "gray"], "☔": ["umbrella", "blue"], "🌤️": ["cloudsun", "sky"], "☁️": ["cloud", "gray"], "🌫️": ["fog", "gray"],
  "🚲": ["bike", "green"], "🚡": ["cable", "sky"], "⭐": ["star", "amber"], "♿": ["wheel", "blue"], "✨": ["sparkles", "violet"],
  "💼": ["briefcase", "blue"], "🗞️": ["news", "blue"], "📣": ["megaphone", "orange"], "🎒": ["bag", "orange"], "🛍️": ["bag", "pink"],
  "🕐": ["clock", "blue"], "🕘": ["clock", "blue"], "🎄": ["tree", "green"], "💃": ["party", "pink"], "🎤": ["music", "violet"],
  "⚽": ["ball", "green"], "🍷": ["wine", "pink"], "⏳": ["hourglass", "amber"], "⛴️": ["ferry", "blue"], "🥬": ["leaf", "green"],
  "🌾": ["wheat", "amber"], "⛔": ["noentry", "red"], "✏️": ["pencil", "orange"], "📦": ["box", "orange"], "✉️": ["mail", "blue"],
  "📊": ["chart", "blue"], "🔌": ["plug", "amber"], "🌧️": ["rain", "blue"], "⛈️": ["storm", "violet"], "🌙": ["moon", "violet"],
  "🌼": ["flower", "amber"], "☕": ["coffee", "orange"], "🌅": ["sunrise", "orange"], "🚶": ["walk", "green"], "🚂": ["train", "blue"],
  "🎁": ["gift", "pink"], "💧": ["drop", "sky"], "🛏️": ["bed", "blue"], "🛏": ["bed", "blue"], "⛱": ["beach", "sky"], "⛱️": ["beach", "sky"], "🚻": ["wc", "blue"], "🚿": ["shower", "sky"], "🛟": ["lifebuoy", "red"], "ℹ️": ["info", "blue"], "🌿": ["leaf", "green"], "🏥": ["pill", "red"], "🚗": ["bus", "blue"],
};


// Illustrated icons: each object in its own colours (like the weather icons), no tile, no gloss.
// Gradients once per page (in layout).
const P = {
  yellow: ["#FFE68A", "#FFB21E"], orange: ["#FFC07A", "#F2651C"], red: ["#FF9A94", "#E0303F"], blue: ["#93C8FF", "#2F6FE0"],
  sky: ["#D4EFFF", "#5AB4FF"], green: ["#A3F2BF", "#1FA45F"], white: ["#FFFFFF", "#C9D6F2"], gray: ["#DCE2EE", "#7D8FB3"],
  violet: ["#D3C2FF", "#6B46E0"], pink: ["#FFBCDD", "#D6337F"], brown: ["#E8B884", "#9A5B25"], teal: ["#93F2E2", "#119A9A"],
  dark: ["#6A7898", "#2A3550"], sand: ["#FFE9B8", "#E8B65C"],
};
export const GI_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(P).map(([k, [a, b]]) =>
  `<linearGradient id="ii-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
  <radialGradient id="ii-sun" cx=".38" cy=".35"><stop offset="0" stop-color="#FFF1C2"/><stop offset="1" stop-color="#FFB83D"/></radialGradient></defs></svg>`;
const f = (c) => `url(#ii-${c})`;
const CLOUD = (c = "white", dx = 0, dy = 0, k = 1) => `<path transform="translate(${dx} ${dy}) scale(${k})" d="M11 31a8 8 0 1 1 2.4-15.6A10.5 10.5 0 0 1 33 18.5a6.5 6.5 0 0 1-1.5 12.5z" fill="${f(c)}"/>`;

// 40×40 illustrations.
const ART = {
  bus: `<rect x="7" y="5" width="26" height="26" rx="5" fill="${f("yellow")}"/><rect x="10" y="9" width="20" height="10" rx="2" fill="${f("sky")}"/><rect x="7" y="22" width="26" height="3" fill="#F29A1C"/><circle cx="12" cy="27.5" r="1.8" fill="#fff"/><circle cx="28" cy="27.5" r="1.8" fill="#fff"/><rect x="9" y="31" width="5" height="4" rx="1.5" fill="${f("dark")}"/><rect x="26" y="31" width="5" height="4" rx="1.5" fill="${f("dark")}"/>`,
  pin: `<path d="M20 36s-11-10.5-11-18.5a11 11 0 0 1 22 0C31 25.5 20 36 20 36z" fill="${f("red")}"/><circle cx="20" cy="17" r="4.5" fill="#fff"/>`,
  cal: `<rect x="6" y="8" width="28" height="26" rx="5" fill="${f("white")}"/><path d="M6 13a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v3H6z" fill="${f("red")}"/><rect x="12" y="5" width="3" height="6" rx="1.5" fill="${f("dark")}"/><rect x="25" y="5" width="3" height="6" rx="1.5" fill="${f("dark")}"/><g fill="${f("blue")}"><rect x="11" y="20" width="5" height="4" rx="1"/><rect x="18" y="20" width="5" height="4" rx="1"/><rect x="25" y="20" width="4" height="4" rx="1"/><rect x="11" y="27" width="5" height="4" rx="1"/></g>`,
  film: `<rect x="5" y="15" width="30" height="19" rx="3" fill="${f("dark")}"/><path d="M5 9.5 33 4l1.5 6.5L6.5 16z" fill="${f("white")}"/><path d="M10 8.5l4 6M17 7l4 6M24 5.6l4 6" stroke="#2A3550" stroke-width="2.4"/><path d="M17 20v9l8-4.5z" fill="${f("pink")}"/>`,
  masks: `<path d="M4 7h16v10a8 8 0 0 1-16 0z" fill="${f("yellow")}"/><circle cx="9" cy="12" r="1.6" fill="#2A3550"/><circle cx="15" cy="12" r="1.6" fill="#2A3550"/><path d="M8.5 17q3.5 3 7 0" stroke="#2A3550" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M20 15h16v10a8 8 0 0 1-16 0z" fill="${f("pink")}"/><circle cx="25" cy="20" r="1.6" fill="#fff"/><circle cx="31" cy="20" r="1.6" fill="#fff"/><path d="M24.5 27.5q3.5-3 7 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  pill: `<g transform="rotate(-40 20 20)"><rect x="6" y="13" width="28" height="14" rx="7" fill="${f("white")}"/><path d="M13 13h7v14h-7a7 7 0 0 1 0-14z" fill="${f("red")}"/></g><path d="M27 6h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="${f("green")}" transform="translate(1 1) scale(.75)"/>`,
  bolt: `<path d="M23 3 8 22h10l-3 15 17-21H21z" fill="${f("yellow")}"/>`,
  flame: `<path d="M20 37c-7.5 0-12-5-12-11.5 0-7 6-10.5 7-19 5 3 8 7.5 8.3 12.5 1.6-1.3 2.8-3.3 3-5.8 3.6 3.2 5.7 7.4 5.7 12.3C32 32 27.5 37 20 37z" fill="${f("orange")}"/><path d="M20 37c-3.8 0-6-2.6-6-5.8 0-3.6 3-5.4 3.6-9.6 2.6 1.5 4.6 4 4.8 6.8.8-.6 1.4-1.6 1.6-2.8C25.8 27.3 26 29 26 31.2 26 34.4 23.8 37 20 37z" fill="${f("yellow")}"/>`,
  alert: `<path d="M20 5 3 34h34z" fill="${f("yellow")}" stroke="#F2A21C" stroke-width="2" stroke-linejoin="round"/><rect x="18.3" y="15" width="3.4" height="10" rx="1.7" fill="#2A3550"/><circle cx="20" cy="29.5" r="2" fill="#2A3550"/>`,
  wave: `<path d="M3 20c4 0 4-3 8.5-3s4.5 3 8.5 3 4.5-3 8.5-3S33 20 37 20v17H3z" fill="${f("sky")}"/><path d="M3 27c4 0 4-3 8.5-3s4.5 3 8.5 3 4.5-3 8.5-3S33 27 37 27v10H3z" fill="${f("blue")}"/>`,
  beach: `<path d="M3 33c6-3 28-3 34 0v4H3z" fill="${f("sand")}"/><path d="M20 10v24" stroke="#9A5B25" stroke-width="2.2"/><path d="M5 18a15 13 0 0 1 30 0z" fill="${f("red")}"/><path d="M15 18a5 13 0 0 1 10 0z" fill="#fff"/><circle cx="31" cy="8" r="4" fill="url(#ii-sun)"/>`,
  snow: `<g stroke="${f("sky")}" stroke-width="3" stroke-linecap="round"><path d="M20 4v32M6.2 12l27.6 16M6.2 28l27.6-16"/></g><g stroke="#5AB4FF" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M16 7l4 4 4-4M16 33l4-4 4 4"/></g>`,
  mountain: `<path d="M2 35 15 11l7 11 4-6 12 19z" fill="${f("gray")}"/><path d="M15 11l4.2 6.6-2.2-1.4-2 2.2-2-2-2 1.8z" fill="#fff"/><path d="M26 16l3 4.6-1.6-1-1.4 1.4-1.4-1.2-1 .8z" fill="#fff"/>`,
  boot: `<path d="M10 4h11l-1 13 9 4c3 1.3 5 4 5 7v3H6V18l4-2z" fill="${f("brown")}"/><rect x="6" y="31" width="28" height="5" rx="2" fill="${f("dark")}"/><path d="M13 9h5M13 13h5" stroke="#FFE9B8" stroke-width="2" stroke-linecap="round"/>`,
  news: `<rect x="5" y="6" width="25" height="28" rx="3" fill="${f("white")}"/><rect x="30" y="12" width="6" height="22" rx="3" fill="${f("gray")}"/><rect x="9" y="10" width="17" height="6" rx="1.5" fill="${f("blue")}"/><g fill="#A9B6D3"><rect x="9" y="19" width="17" height="2.2" rx="1"/><rect x="9" y="24" width="17" height="2.2" rx="1"/><rect x="9" y="29" width="11" height="2.2" rx="1"/></g>`,
  phone: `<path d="M9 5h6l3.5 8.5-4 2.5a18 18 0 0 0 9.5 9.5l2.5-4 8.5 3.5v6a3 3 0 0 1-3 3C18.5 34 6 21.5 6 8a3 3 0 0 1 3-3z" fill="${f("green")}"/>`,
  euro: `<circle cx="20" cy="20" r="15" fill="${f("yellow")}"/><circle cx="20" cy="20" r="11.5" fill="none" stroke="#F2A21C" stroke-width="1.5"/><path d="M25.5 14a7 7 0 1 0 0 12M12 18h10M12 22h9" stroke="#B8650F" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  shield: `<path d="M20 4 7 9v9c0 8 5.6 14 13 17 7.4-3 13-9 13-17V9z" fill="${f("blue")}"/><path d="M14 19.5l4 4 8-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  compass: `<circle cx="20" cy="20" r="15" fill="${f("white")}" stroke="#A9B6D3" stroke-width="1.5"/><path d="M20 8l4 12h-8z" fill="${f("red")}"/><path d="M20 32l-4-12h8z" fill="${f("blue")}"/><circle cx="20" cy="20" r="2" fill="#2A3550"/>`,
  map: `<path d="M4 9l10-4 12 4 10-4v26l-10 4-12-4-10 4z" fill="${f("green")}"/><path d="M14 5v26M26 9v26" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/><path d="M26 24s-5-4.8-5-8.5a5 5 0 0 1 10 0c0 3.7-5 8.5-5 8.5z" fill="${f("red")}"/><circle cx="26" cy="15.5" r="1.8" fill="#fff"/>`,
  shop: `<rect x="7" y="17" width="26" height="18" rx="2" fill="${f("white")}"/><path d="M5 10h30l-2-5H7z" fill="${f("red")}"/><g><path d="M5 10h6v4a3 3 0 0 1-6 0z" fill="${f("red")}"/><path d="M11 10h6v4a3 3 0 0 1-6 0z" fill="#fff"/><path d="M17 10h6v4a3 3 0 0 1-6 0z" fill="${f("red")}"/><path d="M23 10h6v4a3 3 0 0 1-6 0z" fill="#fff"/><path d="M29 10h6v4a3 3 0 0 1-6 0z" fill="${f("red")}"/></g><rect x="17" y="24" width="7" height="11" rx="1" fill="${f("brown")}"/><rect x="10" y="21" width="5" height="5" rx="1" fill="${f("sky")}"/>`,
  briefcase: `<rect x="5" y="12" width="30" height="21" rx="4" fill="${f("brown")}"/><path d="M15 12V9a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" stroke="#9A5B25" stroke-width="2.5" fill="none"/><rect x="5" y="19" width="30" height="3" fill="#7A4318" opacity=".5"/><rect x="17.5" y="18" width="5" height="5" rx="1" fill="${f("yellow")}"/>`,
  star: `<path d="M20 4l4.6 9.6 10.4 1.4-7.6 7.2 1.9 10.3L20 27.6l-9.3 4.9 1.9-10.3L5 15l10.4-1.4z" fill="${f("yellow")}"/>`,
  people: `<circle cx="14" cy="13" r="6" fill="${f("violet")}"/><path d="M3 34a11 11 0 0 1 22 0z" fill="${f("violet")}"/><circle cx="28" cy="16" r="4.6" fill="${f("pink")}"/><path d="M20 34a8.5 8.5 0 0 1 17 0z" fill="${f("pink")}"/>`,
  landmark: `<path d="M4 14 20 5l16 9z" fill="${f("yellow")}"/><g fill="${f("gray")}"><rect x="7" y="16" width="4" height="15"/><rect x="14" y="16" width="4" height="15"/><rect x="22" y="16" width="4" height="15"/><rect x="29" y="16" width="4" height="15"/></g><rect x="4" y="31" width="32" height="4" rx="1" fill="${f("gray")}"/>`,
  wheat: `<path d="M20 37V10" stroke="#C98A1E" stroke-width="2"/><g fill="${f("yellow")}"><ellipse cx="15.5" cy="15" rx="3" ry="5" transform="rotate(-30 15.5 15)"/><ellipse cx="24.5" cy="15" rx="3" ry="5" transform="rotate(30 24.5 15)"/><ellipse cx="15.5" cy="23" rx="3" ry="5" transform="rotate(-30 15.5 23)"/><ellipse cx="24.5" cy="23" rx="3" ry="5" transform="rotate(30 24.5 23)"/><ellipse cx="20" cy="8" rx="3" ry="5"/></g>`,
  leaf: `<path d="M7 33C7 16 17 6 34 5c-1 17-11 27-27 28z" fill="${f("green")}"/><path d="M7 33C13 25 19 19 27 13" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  check: `<circle cx="20" cy="20" r="15" fill="${f("green")}"/><path d="M13 20.5l5 5 9.5-10" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  noentry: `<circle cx="20" cy="20" r="15" fill="${f("red")}"/><rect x="10" y="17.5" width="20" height="5" rx="2" fill="#fff"/>`,
  megaphone: `<path d="M6 16v8h5l17 9V7l-17 9z" fill="${f("orange")}"/><rect x="5" y="15" width="7" height="10" rx="2" fill="${f("white")}"/><path d="M12 24l2 9h4l-1.5-8" fill="${f("gray")}"/><path d="M32 15a6 6 0 0 1 0 10" stroke="#F2651C" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  bell: `<path d="M10 28V18a10 10 0 0 1 20 0v10l3 3H7z" fill="${f("yellow")}"/><circle cx="20" cy="34" r="3.4" fill="${f("orange")}"/><circle cx="20" cy="6" r="2" fill="${f("orange")}"/>`,
  video: `<rect x="4" y="11" width="23" height="18" rx="4" fill="${f("violet")}"/><path d="M27 17l9-5v16l-9-5z" fill="${f("violet")}"/><circle cx="10" cy="16.5" r="2.4" fill="${f("red")}"/>`,
  tag: `<path d="M5 20V7a2 2 0 0 1 2-2h13l15 15-15 15z" fill="${f("orange")}"/><circle cx="12" cy="12" r="2.8" fill="#fff"/>`,
  clip: `<rect x="8" y="6" width="24" height="30" rx="3" fill="${f("brown")}"/><rect x="11" y="10" width="18" height="23" rx="1.5" fill="${f("white")}"/><rect x="15" y="4" width="10" height="5" rx="2" fill="${f("gray")}"/><g fill="#A9B6D3"><rect x="14" y="15" width="12" height="2" rx="1"/><rect x="14" y="20" width="12" height="2" rx="1"/><rect x="14" y="25" width="8" height="2" rx="1"/></g>`,
  hourglass: `<rect x="9" y="4" width="22" height="4" rx="2" fill="${f("brown")}"/><rect x="9" y="32" width="22" height="4" rx="2" fill="${f("brown")}"/><path d="M12 8h16c0 7-6 8.5-6 12s6 5 6 12H12c0-7 6-8.5 6-12s-6-5-6-12z" fill="${f("sky")}" opacity=".85"/><path d="M15 31c1-3.5 4-4 5-6 1 2 4 2.5 5 6z" fill="${f("yellow")}"/><path d="M16 12h8c-1 2-3 3-4 5-1-2-3-3-4-5z" fill="${f("yellow")}"/>`,
  sun: `<circle cx="20" cy="20" r="15" fill="#FFB83D" opacity=".22"/><circle cx="20" cy="20" r="11" fill="url(#ii-sun)"/>`,
  cloudsun: `<circle cx="26" cy="13" r="8" fill="url(#ii-sun)"/>${CLOUD("white", 0, 5)}`,
  cloud: `${CLOUD("gray", 5, -2)}${CLOUD("white", -1, 4)}`,
  rain: `${CLOUD("gray", 0, -4)}<g fill="${f("blue")}"><path d="M13 34c0 2-3 2-3 0l1.5-3.5z"/><path d="M21 37c0 2-3 2-3 0l1.5-3.5z"/><path d="M29 34c0 2-3 2-3 0l1.5-3.5z"/></g>`,
  storm: `${CLOUD("gray", 0, -5)}<path d="M21 26l-5 8h4l-2.5 6 7.5-9h-4l2.5-5z" fill="${f("yellow")}"/>`,
  fog: `${CLOUD("white", 0, -5)}<g stroke="#C9D6F2" stroke-width="2.6" stroke-linecap="round"><path d="M7 32h26M11 37h18"/></g>`,
  moon: `<path d="M27 6a14 14 0 1 0 8 22A12 12 0 0 1 27 6z" fill="${f("white")}"/>`,
  wind: `<g stroke="${f("sky")}" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M5 15h18a5 5 0 1 0-5-5"/><path d="M5 22h25a5 5 0 1 1-5 5"/><path d="M5 29h12"/></g>`,
  umbrella: `<path d="M4 20a16 15 0 0 1 32 0z" fill="${f("blue")}"/><path d="M20 20v11a3 3 0 0 1-6 0" stroke="#2A3550" stroke-width="2.2" fill="none" stroke-linecap="round"/><g fill="${f("sky")}"><circle cx="11" cy="33" r="1.3"/><circle cx="29" cy="30" r="1.3"/></g>`,
  church: `<rect x="10" y="18" width="20" height="17" fill="${f("white")}"/><path d="M10 18 20 10l10 8z" fill="${f("blue")}"/><path d="M14 13a6 6 0 0 1 12 0" fill="${f("blue")}"/><path d="M20 3v6M17.5 5.5h5" stroke="#F2A21C" stroke-width="2" stroke-linecap="round"/><path d="M17 35v-6a3 3 0 0 1 6 0v6z" fill="${f("brown")}"/>`,
  cake: `<rect x="7" y="20" width="26" height="15" rx="3" fill="${f("pink")}"/><path d="M7 24c3 2 5 2 8.5 0s5.5-2 8.5 0 5.5 2 9 0" stroke="#fff" stroke-width="2" fill="none"/><g fill="${f("sky")}"><rect x="12" y="12" width="2.6" height="8" rx="1"/><rect x="19" y="10" width="2.6" height="10" rx="1"/><rect x="26" y="12" width="2.6" height="8" rx="1"/></g><g fill="${f("orange")}"><ellipse cx="13.3" cy="9.5" rx="1.6" ry="2.4"/><ellipse cx="20.3" cy="7.5" rx="1.6" ry="2.4"/><ellipse cx="27.3" cy="9.5" rx="1.6" ry="2.4"/></g>`,
  party: `<path d="M6 35 13 14l13 13z" fill="${f("violet")}"/><path d="M9.5 25l6.5 6.5M11.5 19l9.5 9.5" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><g fill="${f("pink")}"><circle cx="27" cy="9" r="2"/><circle cx="33" cy="18" r="2"/></g><g fill="${f("yellow")}"><circle cx="21" cy="7" r="1.6"/><circle cx="32" cy="10" r="1.6"/><circle cx="30" cy="25" r="1.6"/></g>`,
  frame: `<rect x="4" y="6" width="32" height="28" rx="3" fill="${f("brown")}"/><rect x="8" y="10" width="24" height="20" rx="1" fill="${f("sky")}"/><path d="M8 27l7-8 5 5 4-4 8 7v3H8z" fill="${f("green")}"/><circle cx="25" cy="15" r="2.4" fill="url(#ii-sun)"/>`,
  globe: `<circle cx="20" cy="20" r="15" fill="${f("blue")}"/><path d="M11 12c3 1 4 4 3 6s-4 2-4 6 3 5 2 8M24 6c-1 3 1 5 4 5s4 4 2 6-5 1-5 5 3 4 4 7" stroke="none" fill="none"/><path d="M10 12c3-1 6 1 6 4s-4 3-4 7 4 4 3 8a15 15 0 0 1-5-19zM25 6a15 15 0 0 1 10 14c-2 1-5 0-6-3s-4-3-4-6 2-3 0-5z" fill="${f("green")}"/>`,
  search: `<circle cx="17" cy="17" r="10" fill="${f("sky")}" stroke="${f("blue")}" stroke-width="3.5"/><path d="M25 25l9 9" stroke="#2A3550" stroke-width="5" stroke-linecap="round"/>`,
  tools: `<path d="M24 6a7 7 0 0 0-6.5 9.5L6.5 26.5a3.5 3.5 0 0 0 5 5l11-11A7 7 0 0 0 33 14l-4 4-4-1-1-4 4-4a7 7 0 0 0-4-3z" fill="${f("gray")}"/>`,
  bike: `<circle cx="10" cy="26" r="7" fill="none" stroke="${f("dark")}" stroke-width="3"/><circle cx="30" cy="26" r="7" fill="none" stroke="${f("dark")}" stroke-width="3"/><path d="M10 26l6-12h10l4 12M16 14l4 12h3" stroke="${f("green")}" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
  cable: `<path d="M2 7l36 8" stroke="#7D8FB3" stroke-width="2"/><path d="M20 11v5" stroke="#7D8FB3" stroke-width="2"/><rect x="10" y="16" width="20" height="18" rx="5" fill="${f("red")}"/><rect x="13" y="19" width="14" height="7" rx="2" fill="${f("sky")}"/>`,
  wheel: `<circle cx="20" cy="20" r="16" fill="${f("blue")}"/><circle cx="20" cy="10" r="2.6" fill="#fff"/><path d="M14 15h12M20 15v8l5 7M20 23h-4l-3 7" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  sparkles: `<path d="M16 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="${f("yellow")}"/><path d="M30 22l1.8 4.2L36 28l-4.2 1.8L30 34l-1.8-4.2L24 28l4.2-1.8z" fill="${f("violet")}"/>`,
  bag: `<path d="M8 14h24l-2 21H10z" fill="${f("pink")}"/><path d="M14 17v-5a6 6 0 0 1 12 0v5" stroke="#B8236F" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  clock: `<circle cx="20" cy="20" r="15" fill="${f("white")}" stroke="${f("blue")}" stroke-width="3"/><path d="M20 11v9l6 4" stroke="#2A3550" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  tree: `<path d="M20 3 8 18h6L6 29h28l-8-11h6z" fill="${f("green")}"/><rect x="17.5" y="29" width="5" height="7" fill="${f("brown")}"/><g fill="${f("red")}"><circle cx="15" cy="22" r="1.6"/><circle cx="25" cy="16" r="1.6"/></g><circle cx="20" cy="4" r="2" fill="${f("yellow")}"/>`,
  ball: `<circle cx="20" cy="20" r="15" fill="${f("white")}"/><path d="M20 13l6 4.5-2.3 7h-7.4L14 17.5z" fill="#2A3550"/><path d="M20 13V6M26 17.5l6-2M23.7 24.5l4 5M16.3 24.5l-4 5M14 17.5l-6-2" stroke="#2A3550" stroke-width="1.6"/>`,
  wine: `<path d="M12 4h16l-1 9a7 7 0 0 1-14 0z" fill="${f("white")}" opacity=".9"/><path d="M12.6 9h14.8l-.4 4a7 7 0 0 1-14 0z" fill="${f("pink")}"/><path d="M20 20v12M14 34h12" stroke="#A9B6D3" stroke-width="2.6" stroke-linecap="round"/>`,
  ferry: `<path d="M4 25h32l-4 9H8z" fill="${f("blue")}"/><rect x="9" y="17" width="22" height="8" rx="1" fill="${f("white")}"/><rect x="14" y="11" width="12" height="6" rx="1" fill="${f("white")}"/><rect x="18" y="6" width="4" height="5" fill="${f("red")}"/><g fill="${f("sky")}"><circle cx="14" cy="21" r="1.4"/><circle cx="20" cy="21" r="1.4"/><circle cx="26" cy="21" r="1.4"/></g><path d="M2 37c3 0 3-1.5 6-1.5s3 1.5 6 1.5 3-1.5 6-1.5 3 1.5 6 1.5 3-1.5 6-1.5 3 1.5 6 1.5" stroke="#5AB4FF" stroke-width="1.8" fill="none"/>`,
  pencil: `<path d="M8 32l2-8L27 7a3 3 0 0 1 5 0l1 1a3 3 0 0 1 0 5L16 30z" fill="${f("yellow")}"/><path d="M8 32l2-8 6 6z" fill="${f("sand")}"/><path d="M8 32l.8-3.2 2.4 2.4z" fill="#2A3550"/><path d="M24 10l6 6" stroke="${f("pink")}" stroke-width="4"/>`,
  box: `<path d="M5 12 20 5l15 7v16l-15 7-15-7z" fill="${f("brown")}"/><path d="M5 12l15 7 15-7M20 19v16" stroke="#7A4318" stroke-width="1.5" fill="none"/><path d="M12 8.5l15 7v5" stroke="${f("sand")}" stroke-width="3" fill="none"/>`,
  mail: `<rect x="4" y="9" width="32" height="23" rx="3" fill="${f("white")}"/><path d="M5 11l15 11 15-11" stroke="${f("red")}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>`,
  chart: `<rect x="6" y="20" width="6" height="14" rx="1.5" fill="${f("sky")}"/><rect x="17" y="12" width="6" height="22" rx="1.5" fill="${f("blue")}"/><rect x="28" y="6" width="6" height="28" rx="1.5" fill="${f("violet")}"/><path d="M4 35h32" stroke="#7D8FB3" stroke-width="2"/>`,
  plug: `<rect x="13" y="4" width="3.5" height="9" rx="1.5" fill="${f("gray")}"/><rect x="23.5" y="4" width="3.5" height="9" rx="1.5" fill="${f("gray")}"/><path d="M10 12h20v6a10 10 0 0 1-20 0z" fill="${f("yellow")}"/><path d="M20 28v8" stroke="#2A3550" stroke-width="3" stroke-linecap="round"/>`,
  flower: `<g fill="${f("pink")}"><circle cx="20" cy="10" r="5"/><circle cx="28" cy="16" r="5"/><circle cx="25" cy="25" r="5"/><circle cx="15" cy="25" r="5"/><circle cx="12" cy="16" r="5"/></g><circle cx="20" cy="18" r="4" fill="${f("yellow")}"/><path d="M20 28v9" stroke="#1FA45F" stroke-width="2.4"/>`,
  coffee: `<path d="M6 14h22v8a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" fill="${f("white")}"/><path d="M28 16h2.5a4 4 0 0 1 0 8H28" stroke="${f("gray")}" stroke-width="2.6" fill="none"/><ellipse cx="17" cy="14.5" rx="10" ry="2" fill="${f("brown")}"/><path d="M12 5c-1 2 1 3 0 5M18 4c-1 2 1 3 0 5" stroke="#C9D6F2" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  sunrise: `<path d="M8 28a12 12 0 0 1 24 0z" fill="url(#ii-sun)"/><path d="M3 28h34" stroke="${f("orange")}" stroke-width="2.6" stroke-linecap="round"/><path d="M8 34h24" stroke="#FFC07A" stroke-width="2.4" stroke-linecap="round"/><path d="M20 6v6M15.5 9.5 20 5l4.5 4.5" stroke="#F2651C" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  walk: `<circle cx="22" cy="7" r="3.6" fill="${f("green")}"/><path d="M15 36l4-12 5 5v7M19 24l2-10-6 3-3 6M21 14l4 5 5 2" stroke="${f("green")}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  train: `<rect x="9" y="4" width="22" height="25" rx="6" fill="${f("blue")}"/><rect x="12" y="8" width="16" height="9" rx="2" fill="${f("sky")}"/><circle cx="14.5" cy="23" r="2" fill="#fff"/><circle cx="25.5" cy="23" r="2" fill="#fff"/><path d="M13 30l-3 6M27 30l3 6" stroke="#7D8FB3" stroke-width="2.4" stroke-linecap="round"/>`,
  info: `<circle cx="20" cy="20" r="15" fill="${f("blue")}"/><rect x="18" y="17" width="4" height="12" rx="2" fill="#fff"/><circle cx="20" cy="12" r="2.4" fill="#fff"/>`,
  gift: `<rect x="6" y="15" width="28" height="7" rx="1.5" fill="${f("red")}"/><rect x="8" y="22" width="24" height="13" rx="1.5" fill="${f("red")}"/><rect x="18" y="15" width="4" height="20" fill="${f("yellow")}"/><path d="M20 15c-2-5-8-6-8-2.5 0 2.5 8 2.5 8 2.5zm0 0c2-5 8-6 8-2.5 0 2.5-8 2.5-8 2.5z" fill="${f("yellow")}"/>`,
  drop: `<path d="M20 4C14 13 9 19 9 25a11 11 0 0 0 22 0c0-6-5-12-11-21z" fill="${f("sky")}"/><path d="M14 25a6 6 0 0 0 4 6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>`,
  wc: `<circle cx="12" cy="8" r="3.4" fill="${f("blue")}"/><path d="M8 14h8l-1 10h-2l-.5 11h-1l-.5-11H9z" fill="${f("blue")}"/><circle cx="28" cy="8" r="3.4" fill="${f("pink")}"/><path d="M28 13l6 13h-3.5l-.5 9h-4l-.5-9H22z" fill="${f("pink")}"/><path d="M20 5v30" stroke="#A9B6D3" stroke-width="1.5"/>`,
  shower: `<path d="M10 36V12a6 6 0 0 1 12 0" stroke="#5A6888" stroke-width="3" fill="none"/><path d="M15 15h14a7 7 0 0 0-14 0z" fill="${f("dark")}"/><g fill="${f("sky")}"><circle cx="18" cy="20" r="1.4"/><circle cx="22" cy="20" r="1.4"/><circle cx="26" cy="20" r="1.4"/><circle cx="17" cy="25" r="1.4"/><circle cx="22" cy="26" r="1.4"/><circle cx="27" cy="25" r="1.4"/><circle cx="18" cy="31" r="1.4"/><circle cx="26" cy="31" r="1.4"/></g>`,
  lifebuoy: `<circle cx="20" cy="20" r="15" fill="${f("white")}"/><circle cx="20" cy="20" r="7" fill="var(--bg, #eef3fc)"/><g fill="${f("red")}"><path d="M20 5a15 15 0 0 1 10.6 4.4l-5.6 5.6A7 7 0 0 0 20 13z"/><path d="M35 20a15 15 0 0 1-4.4 10.6l-5.6-5.6A7 7 0 0 0 27 20z"/><path d="M20 35a15 15 0 0 1-10.6-4.4l5.6-5.6A7 7 0 0 0 20 27z"/><path d="M5 20a15 15 0 0 1 4.4-10.6l5.6 5.6A7 7 0 0 0 13 20z"/></g>`,
  bed: `<rect x="4" y="18" width="32" height="10" rx="3" fill="${f("blue")}"/><rect x="7" y="12" width="11" height="7" rx="3" fill="${f("white")}"/><path d="M4 14v20M36 22v12" stroke="#2A3550" stroke-width="3" stroke-linecap="round"/><rect x="18" y="14" width="18" height="6" rx="3" fill="${f("sky")}"/>`,
  ski: `<path d="M3 31l34-11" stroke="${f("red")}" stroke-width="3" stroke-linecap="round"/><circle cx="25" cy="7" r="3.4" fill="${f("blue")}"/><path d="M12 23l5-8 7 3 5-4M17 15l3 9" stroke="${f("blue")}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 36h36" stroke="#DCE2EE" stroke-width="2.4" stroke-linecap="round"/>`,
};
const KEYS = Object.keys(MAP).sort((a, b) => b.length - a.length);
const norm = (e) => (MAP[e] ? e : MAP[e + "\uFE0F"] ? e + "\uFE0F" : MAP[e.replace(/\uFE0F/g, "")] ? e.replace(/\uFE0F/g, "") : null);

export function glassTile(emoji) {
  const k = norm(emoji);
  return k ? art(MAP[k][0], "gi") : null;
}

export function glassInline(emoji) {
  const k = norm(emoji);
  return k ? art(MAP[k][0], "gi-i") : null;
}

// The illustration of a glyph; glyphs without one are drawn as a line icon in its family colour.
function art(g, cls) {
  if (ART[g]) return `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true">${ART[g]}</svg>`;
  const c = Object.values(MAP).find(([x]) => x === g)?.[1] || "blue";
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="url(#ii-${P[c] ? c : c === "amber" ? "yellow" : "blue"})" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${G[g]}</g></svg>`;
}

const EMOJI = new RegExp(`(${KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\uFE0F?`, "gu");

// Rewrites a rendered page: emoji alone in an icon slot (strip, tile, card icon) become glass tiles; an emoji that
// starts a text (chips, headings, labels, rows) becomes an inline glyph. Text inside <script>/<style>/attributes is untouched.
export function glassify(html) {
  // empty states: a picture above the message (words → images)
  html = html.replace(/<p class="empty">/g, '<p class="empty"><span class="empty-icon">📦</span>');
  return html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/).map((part, i, arr) => {
    if (i % 2 === 1 || !part) return part;
    const prev = arr[i - 1] || "";
    const t = part.trim();
    if (/class="[^"]*(strip-icon|tile-icon|ev-icon|row-icon|card-icon|empty-icon)[^"]*"|^<span>$/.test(prev) && EMOJI.test(t) && t.replace(EMOJI, "") === "") {
      EMOJI.lastIndex = 0;
      return part.replace(EMOJI, (m) => glassTile(m) || m);
    }
    EMOJI.lastIndex = 0;
    return part.replace(EMOJI, (m) => glassInline(m) || m);
  }).join("");
}
