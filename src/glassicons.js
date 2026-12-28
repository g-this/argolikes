// Glass icons: the site's emoji become line glyphs on a glowing gradient tile (in strips and tiles) or
// coloured glyphs inline (chips, headings, rows), in the style of the weather icons. Unknown emoji stay as they are.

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
  "🎁": ["gift", "pink"], "ℹ️": ["info", "blue"], "🌿": ["leaf", "green"], "🏥": ["pill", "red"], "🚗": ["bus", "blue"],
};

// Three stops per colour (light, main, deep) for a weather-icon-like depth.
const COLORS = {
  blue: ["#9fd0ff", "#4b8dff", "#1f45c9"], sky: ["#bff0ff", "#4fb6ff", "#1f6fd1"], teal: ["#a6fff0", "#2fd1bd", "#0b7f86"],
  green: ["#b8ffcf", "#3fd47e", "#11804a"], amber: ["#fff1a8", "#ffc23d", "#e8740f"], orange: ["#ffd9a0", "#ff8f45", "#d9461e"],
  red: ["#ffc2bb", "#ff5a5f", "#c41d3a"], pink: ["#ffd0ea", "#ff5fae", "#b8236f"], violet: ["#ddd2ff", "#8d6bff", "#4e2bc4"],
  gray: ["#eef1f8", "#a3adc6", "#566079"],
};

// Gradients once per page (in layout).
export const GI_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(COLORS).map(([k, [a, b, c]]) =>
  `<linearGradient id="gi-${k}" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("")}
  <linearGradient id="gi-shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="gi-glow" cx=".3" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="gi-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".15"/></linearGradient>
  <filter id="gi-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#000" flood-opacity=".28"/></filter></defs></svg>`;

const KEYS = Object.keys(MAP).sort((a, b) => b.length - a.length);
const norm = (e) => (MAP[e] ? e : MAP[e + "\uFE0F"] ? e + "\uFE0F" : MAP[e.replace(/\uFE0F/g, "")] ? e.replace(/\uFE0F/g, "") : null);

export function glassTile(emoji) {
  const k = norm(emoji);
  if (!k) return null;
  const [g, c] = MAP[k];
  return tile(g, c, "gi");
}

// A gradient tile with gloss, a soft light spot and a bright rim; the glyph is filled with translucent white
// under a white outline and a small shadow, so it reads as an object rather than a line drawing.
function tile(g, c, cls) {
  return `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="12" fill="url(#gi-${c})"/>`
    + `<rect x="1" y="1" width="38" height="38" rx="12" fill="url(#gi-glow)"/><path d="M2 13a11 11 0 0 1 11-11h14a11 11 0 0 1 11 11v3c-6 3-30 3-36 0z" fill="url(#gi-shine)"/>`
    + `<rect x="1.5" y="1.5" width="37" height="37" rx="11.5" fill="none" stroke="#fff" stroke-opacity=".55"/>`
    + `<g transform="translate(8 8)" fill="url(#gi-fill)" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" filter="url(#gi-sh)">${G[g]}</g></svg>`;
}

export function glassInline(emoji) {
  const k = norm(emoji);
  if (!k) return null;
  const [g, c] = MAP[k];
  return tile(g, c, "gi-i");
}

const EMOJI = new RegExp(`(${KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\uFE0F?`, "gu");

// Rewrites a rendered page: emoji alone in an icon slot (strip, tile, card icon) become glass tiles; an emoji that
// starts a text (chips, headings, labels, rows) becomes an inline glyph. Text inside <script>/<style>/attributes is untouched.
export function glassify(html) {
  return html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/).map((part, i, arr) => {
    if (i % 2 === 1 || !part) return part;
    const prev = arr[i - 1] || "";
    const t = part.trim();
    if (/class="[^"]*(strip-icon|tile-icon|ev-icon|row-icon|card-icon)[^"]*"|^<span>$/.test(prev) && EMOJI.test(t) && t.replace(EMOJI, "") === "") {
      EMOJI.lastIndex = 0;
      return part.replace(EMOJI, (m) => glassTile(m) || m);
    }
    EMOJI.lastIndex = 0;
    return part.replace(EMOJI, (m) => glassInline(m) || m);
  }).join("");
}
