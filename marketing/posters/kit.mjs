// The parts of every poster. One headline, one footer, one kind of card: a poster only chooses a colour and a scene.
import { readFileSync } from "node:fs";

const INK = "#16302A";
/** The colour of a group. `deep` lies behind a scene, `soft` is for quiet words. */
export const GROUPS = {
  buy: { bg: "#0A6B43", deep: "#08563A", soft: "#CFEBDC", two: "#FFD21F" },
  sell: { bg: "#C2185B", deep: "#9B1048", soft: "#FBD9E6", two: "#FFD21F" },
  shop: { bg: "#0E2B20", deep: "#1D4A37", soft: "#BFD6CA", two: "#FFD21F" },
  chat: { bg: "#1B4F8A", deep: "#143C6B", soft: "#D3E4F6", two: "#FFD21F" },
  app: { bg: "#0F5C6E", deep: "#0A4654", soft: "#CDE8EE", two: "#FFD21F" },
  category: { bg: "#FFD21F", deep: "#F2BC00", soft: "#5A4A00", two: "#C2185B", ink: true },
  collection: { bg: "#B93A0E", deep: "#932C08", soft: "#FFDCCD", two: "#FFD21F" },
  day: { bg: "#0E2B20", deep: "#1D4A37", soft: "#BFD6CA", two: "#FFD21F" },
  community: { bg: "#7A1040", deep: "#5E0A30", soft: "#F6CFDF", two: "#FFD21F" },
};

/** A Lucide icon, the same ones as on the site. */
export function icon(name, size = 46, color = "currentColor", stroke = 1.9, style = "") {
  const read = (file) => readFileSync(new URL(`../../frontend/node_modules/lucide-react/dist/esm/icons/${file}.mjs`, import.meta.url), "utf8");
  let file = read(name);
  // An old name only points to the new one.
  const other = !file.includes("__iconData = ") && file.match(/from '\.\/([\w-]+)\.mjs'/);
  if (other) file = read(other[1]);
  const nodes = [...file.matchAll(/\[\s*"(path|circle|rect|line|polyline|ellipse|polygon)",\s*\{([^}]*)\}/g)];
  if (!nodes.length) throw new Error(`no icon ${name}`);
  const parts = nodes.map(([, tag, attrs]) => `<${tag} ${[...attrs.matchAll(/(\w+): "([^"]*)"/g)].filter(([, k]) => k !== "key").map(([, k, v]) => `${k}="${v}"`).join(" ")}/>`);
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" style="flex:none;${style}">${parts.join("")}</svg>`;
}

// Things in the outline of the category drawings, on a grid of 64.
const o = (inner) => `<g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</g>`;
export const THINGS = {
  shirt: o('<path d="M24 12L10 20l5 13 6-3v24h22V30l6 3 5-13-14-8c-2 5-14 5-16 0z" fill="#C2185B"/><path d="M26 33h12M26 39h12" stroke="#FFD21F"/>'),
  shirtBlue: o('<path d="M24 12L10 20l5 13 6-3v24h22V30l6 3 5-13-14-8c-2 5-14 5-16 0z" fill="#7CC4DA"/><path d="M32 17v37M35 26h1M35 34h1M35 42h1"/>'),
  panjabi: o('<path d="M25 8L12 16 8 38l7 2 4-14v32h26V26l4 14 7-2-4-22-13-8c-2 5-12 5-14 0z" fill="#fff"/><path d="M32 13v17M29 13v17h6V13M35 18h0M35 24h0"/><path d="M19 52h26" stroke="#C2185B"/>'),
  saree: o('<path d="M24 8h16l4 20-4 4 8 26H16l8-26-4-4z" fill="#C2185B"/><path d="M40 8L20 40l-3 14M44 28L22 58" stroke="#FFD21F"/>'),
  bag: o('<path d="M14 24h36l4 32H10z" fill="#F2C879"/><path d="M22 30v-9a10 10 0 0 1 20 0v9"/><path d="M26 40h12v7H26z" fill="#C2185B"/>'),
  shoes: o('<path d="M8 40V26l8-2c4 7 11 9 20 10 9 1 19 3 19 11v4H8z" fill="#FF8F6B"/><path d="M8 49h47v5H8z" fill="#fff"/><path d="M20 29l4-4M26 32l4-4M32 34l3-4"/>'),
  watch: o('<path d="M24 6h16l2 14H22zM22 44h20l-2 14H24z" fill="#B4783A"/><circle cx="32" cy="32" r="15" fill="#fff"/><path d="M32 23v9l6 4"/>'),
  earring: o('<path d="M20 14c0-8 8-8 8-2M44 14c0-8 8-8 8-2"/><circle cx="20" cy="19" r="4" fill="#FFD21F"/><circle cx="44" cy="19" r="4" fill="#FFD21F"/><path d="M11 38a9 11 0 0 1 18 0zM35 38a9 11 0 0 1 18 0z" fill="#0F7F50"/><path d="M12 38v5M20 38v7M28 38v5M36 38v5M44 38v7M52 38v5"/><path d="M15 34h10M39 34h10" stroke="#FFD21F"/><g fill="#F7BBD0"><circle cx="12" cy="46" r="2.600"/><circle cx="20" cy="48" r="2.600"/><circle cx="28" cy="46" r="2.600"/><circle cx="36" cy="46" r="2.600"/><circle cx="44" cy="48" r="2.600"/><circle cx="52" cy="46" r="2.600"/></g>'),
  bangles: o('<ellipse cx="32" cy="22" rx="20" ry="9" fill="#F7BBD0"/><ellipse cx="32" cy="22" rx="14" ry="5" fill="#CFE4E8"/><path d="M12 22v8c0 5 9 9 20 9s20-4 20-9v-8" fill="#C2185B"/><path d="M12 30v8c0 5 9 9 20 9s20-4 20-9v-8" fill="#FFD21F"/><path d="M12 38v7c0 5 9 9 20 9s20-4 20-9v-7" fill="#0F7F50"/>'),
  ring: o('<circle cx="32" cy="41" r="16" fill="#FFD21F"/><circle cx="32" cy="41" r="10" fill="#F8CBDB"/><path d="M24 10h16l6 7-14 13-14-13z" fill="#7CC4DA"/><path d="M18 17h28M27 17l5 13 5-13"/>'),
  necklace: o('<path d="M12 8c0 26 8 34 20 34S52 34 52 8"/><g fill="#FFD21F"><circle cx="14" cy="21" r="3"/><circle cx="19" cy="32" r="3"/><circle cx="45" cy="32" r="3"/><circle cx="50" cy="21" r="3"/></g><path d="M32 40c9 8 9 17 0 17s-9-9 0-17z" fill="#C2185B"/>'),
  cake: o('<path d="M12 34h40v22H12z" fill="#F7BBD0"/><path d="M12 36c0 8 8 8 8 2 0 8 8 8 8 2 0 8 8 8 8 2 0 8 8 8 8 2 0 6 8 6 8-2v-4a4 4 0 0 0-4-4H16a4 4 0 0 0-4 4z" fill="#fff"/><path d="M32 30V18"/><path d="M32 7c5 5 4 10 0 10s-5-5 0-10z" fill="#FFD21F"/><path d="M6 56h52"/>'),
  cupcake: o('<path d="M18 36h28l-4 21H22z" fill="#7CC4DA"/><path d="M26 37l2 19M38 37l-2 19"/><path d="M14 36c-2-9 5-11 7-11 0-7 6-10 11-10s11 3 11 10c2 0 9 2 7 11z" fill="#F7BBD0"/><circle cx="32" cy="11" r="4.500" fill="#C2185B"/>'),
  honey: o('<path d="M15 20h34v32a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5z" fill="#F2A93B"/><path d="M12 11h40v9H12z" fill="#fff"/><path d="M21 30h22v15H21z" fill="#fff"/><path d="M32 33l4 2.500v4L32 42l-4-2.500v-4z" fill="#FFD21F"/>'),
  coin: o('<circle cx="32" cy="32" r="23" fill="#C9D3D1"/><circle cx="32" cy="32" r="17" fill="#E6ECED"/><path d="M27 25h7M31 25v14M27 32h9M31 39c5 1 7-1 7-4"/>'),
  coinGold: o('<circle cx="32" cy="32" r="23" fill="#F2A93B"/><circle cx="32" cy="32" r="17" fill="#FFD21F"/><path d="M32 22l3 6.500 7 .800-5 4.800 1.400 7L32 37.600l-6.400 3.500 1.400-7-5-4.800 7-.800z" fill="#fff"/>'),
  note: o('<path d="M6 18h52v28H6z" fill="#8FD3B0"/><path d="M11 23h42v18H11z"/><circle cx="32" cy="32" r="7" fill="#fff"/><path d="M15 32h4M45 32h4"/>'),
  stamp: o('<path d="M14 10h36v44H14z" fill="#fff" stroke-dasharray="3 4"/><path d="M20 17h24v24H20z" fill="#7CC4DA"/><path d="M20 41l9-12 6 7 4-4 5 9z" fill="#0F7F50"/><path d="M21 47h14"/>'),
  lipstick: o('<path d="M25 27V13l14-7v21z" fill="#FF8F6B"/><path d="M23 27h18v10H23z" fill="#FFD21F"/><path d="M19 37h26v21H19z" fill="#C2185B"/>'),
  cream: o('<path d="M12 28h40v22a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7z" fill="#F7BBD0"/><path d="M9 16h46v12H9z" fill="#fff"/><path d="M24 42h16"/>'),
  shampoo: o('<path d="M20 24h24v28a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="#7CC4DA"/><path d="M26 15h12v9H26z" fill="#fff"/><path d="M32 15V9h10"/><path d="M26 35h12v11H26z" fill="#fff"/>'),
  book: o('<path d="M8 15c8-3 17-3 24 2v37c-7-5-16-5-24-2z" fill="#fff"/><path d="M56 15c-8-3-17-3-24 2v37c7-5 16-5 24-2z" fill="#F7BBD0"/><path d="M14 24c4-1 8-1 12 1M14 32c4-1 8-1 12 1M14 40c4-1 8-1 12 1"/>'),
  notes: o('<path d="M16 8h34v48H16z" fill="#fff"/><path d="M12 16h8M12 26h8M12 36h8M12 46h8"/><path d="M26 20h17M26 28h17M26 36h11"/>'),
  gift: o('<path d="M11 30h42v27H11z" fill="#C2185B"/><path d="M8 20h48v10H8z" fill="#F7BBD0"/><path d="M28 20h8v37h-8z" fill="#FFD21F"/><path d="M32 20c-5-12-17-12-15-4 1 4 9 4 15 4zM32 20c5-12 17-12 15-4-1 4-9 4-15 4z" fill="#FFD21F"/>'),
  crochet: o('<g fill="#FFD21F"><circle cx="32" cy="16" r="8"/><circle cx="46" cy="27" r="8"/><circle cx="41" cy="43" r="8"/><circle cx="23" cy="43" r="8"/><circle cx="18" cy="27" r="8"/></g><circle cx="32" cy="31" r="8" fill="#B4783A"/><path d="M29 30h0M35 30h0"/>'),
  socks: o('<path d="M20 8h16v24l12 12c4 5-2 13-9 10L22 42c-2-2-2-4-2-6z" fill="#7CC4DA"/><path d="M20 15h16M36 32c-5 0-8 3-8 7" /><path d="M41 54c-1-5 2-9 7-9" fill="#FFD21F"/>'),
  lamp: o('<path d="M18 57h28" /><path d="M32 57V34"/><path d="M20 12h24l7 22H13z" fill="#FFD21F"/><path d="M42 34v8"/><circle cx="42" cy="44" r="1.800" fill="#C2185B"/>'),
  bucket: o('<path d="M12 22h40l-5 33a3 3 0 0 1-3 2H20a3 3 0 0 1-3-2z" fill="#7CC4DA"/><path d="M12 22c0-20 40-20 40 0"/><path d="M15 33h34"/>'),
  kettle: o('<path d="M16 26h30v26a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5z" fill="#FF8F6B"/><path d="M46 30h6a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-6M16 32L7 27"/><path d="M19 26c0-9 24-9 24 0" fill="#fff"/><path d="M31 19v-5"/>'),
  chair: o('<path d="M18 8h28v24H18z" fill="#F2C879"/><path d="M14 32h36v8H14z" fill="#C2185B"/><path d="M18 40v18M46 40v18M18 50h28"/>'),
  box: o('<path d="M8 22l24-10 24 10v26L32 58 8 48z" fill="#F2C879"/><path d="M8 22l24 10 24-10M32 32v26"/><path d="M20 17l24 10v9l-6-3v-4L14 19.500z" fill="#C2185B"/>'),
  moon: o('<path d="M40 8a25 25 0 1 0 14 37A21 21 0 0 1 40 8z" fill="#FFD21F"/>'),
};
/** Backgrounds of the small pictures. */
const PAPER = ["#CFE4E8", "#F8CBDB", "#D3E8D4", "#FFE9A8", "#FFD3C2", "#DCE6E4"];

export const at = (x, y, inner, style = "") => `<div class="a" style="left:${x}px;top:${y}px;${style}">${inner}</div>`;
export const thing = (name, size, style = "") => {
  if (!THINGS[name]) throw new Error(`no thing ${name}`);
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" style="display:block;${style}">${THINGS[name]}</svg>`;
};
/** A thing of THINGS, or a file in img/. */
export const picture = (what, height, paper = 0) =>
  what.includes(".")
    ? `<div class="pic" style="height:${height}px;background-image:url(img/${what})"></div>`
    : `<div class="pic" style="height:${height}px;background-color:${PAPER[paper % 6]}">${thing(what, height * 0.74)}</div>`;
export const tag = (words, size = 52, style = "") => `<div class="tag" style="font-size:${size}px;${style}">${words}</div>`;
/** A card with a picture, a name, a line, and a price tag that hangs over its edge. */
export const card = (x, y, { what, name, sub, price, width = 306, turn = 0, paper = 0, peg = false, more = "", tagSize = 48 }) =>
  at(x, y, `${peg ? '<i class="peg"></i>' : ""}<div class="card">${picture(what, width - 30, paper)}${price ? tag(price, tagSize, `position:absolute;right:-16px;top:${width - 72}px`) : ""}<div class="name">${name}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${more}`, `width:${width}px;transform:rotate(${turn}deg);transform-origin:50% 0`);
/** The rope, and up to three cards on it. */
export const line = (y, cards, width = 306) => {
  const gap = (1080 - cards.length * width) / (cards.length + 1);
  const turns = [1.8, -1.2, 1.4];
  return `<svg class="a" style="left:0;top:${y - 30}px;stroke:var(--rope)" width="1080" height="110" fill="none" stroke-width="7"><path d="M-10 10Q540 90 1090 10"/></svg>${cards
    .map((c, i) => card(gap + i * (width + gap), y + (cards.length === 3 && i !== 1 ? 12 : 34), { width, turn: turns[i % 3], paper: i, peg: true, ...c }))
    .join("")}`;
};
/** A row with an icon and words, the first in bold. */
export const row = (x, y, name, head, sub, { width = 952, color = "#FFD21F", tile = "var(--deep)", size = 42 } = {}) =>
  at(x, y, `<i class="tile" style="background:${tile};color:${color}">${icon(name, 50)}</i><div><b style="font-size:${size}px">${head}</b>${sub ? `<span>${sub}</span>` : ""}</div>`, `width:${width}px;display:flex;align-items:center;gap:28px`).replace('class="a"', 'class="a row"');
/** A message. `me` sits on the right. */
export const bubble = (y, words, { me = false, x = 90, size = 42, width = 760, style = "" } = {}) =>
  `<div class="a bub ${me ? "me" : ""}" style="top:${y}px;${me ? "right" : "left"}:${x}px;max-width:${width}px;font-size:${size}px;${style}">${words}</div>`;
export const panel = (x, y, width, height, inner = "", style = "") => at(x, y, inner, `width:${width}px;height:${height}px;background:#fff;color:#0F211A;border-radius:34px;box-shadow:0 30px 50px -18px #0007;${style}`);
/** A strip of words at the foot of a scene. */
export const strip = (words, y = 1096, style = "") => at(60, y, words, `width:960px;background:var(--deep);border-radius:26px;padding:24px 30px 14px;font-size:38px;font-weight:650;line-height:1.3;text-align:center;${style}`);
export const chip = (words, on = false, style = "") => `<span class="chip ${on ? "on" : ""}" style="${style}">${words}</span>`;
export const avatar = (size, skin, hair, top, woman = false) => `<svg viewBox="-100 -490 200 200" width="${size}" height="${size}" style="border-radius:50%;background:#CFE4E8;flex:none;display:block">${person({ skin, hair, top, topShade: top, woman })}</svg>`;

const arm = (x, c, skin, up) => (up ? `<path d="M${x} -268 Q${x * 1.9} -300 ${x * 1.75} -372" fill="none" stroke="${c}" stroke-width="40" stroke-linecap="round"/><circle cx="${x * 1.72}" cy="-398" r="19" fill="${skin}"/>` : `<g transform="translate(${x} -276)"><path d="M0 4 Q${x > 0 ? 9 : -9} 58 0 104" fill="none" stroke="${c}" stroke-width="42" stroke-linecap="round"/><circle cx="0" cy="130" r="19" fill="${skin}"/></g>`);
/** A friendly flat person, as in our films. The feet are at 0 0, about 490 high. */
export const person = ({ skin = "#B9794F", shade = "#9C6240", hair = "#1E1713", top = "#C2185B", topShade = "#9E0F47", legs = "#22384A", woman = false, scarf = "#FFD21F", wave = false }) => `
  ${woman ? `<path d="M-78 -392 q0 -96 78 -96 q78 0 78 96 v120 q-20 26 -40 20 h-76 q-22 4 -40 -20z" fill="${hair}"/>` : ""}
  <path d="M-46 -150 h40 v146 h-40z M6 -150 h40 v146 h-40z" fill="${legs}"/><path d="M-58 -14 h54 v14 h-54z M4 -14 h54 v14 h-54z" fill="#16302A"/>
  <path d="M-84 ${woman ? -104 : -138} V-236 Q-84 -304 -28 -304 H28 Q84 -304 84 -236 V${woman ? -104 : -138} ${woman ? "Q0 -86 -84 -104" : "Q0 -126 -84 -138"}Z" fill="${top}"/>
  ${arm(-66, topShade, skin)}${arm(66, topShade, skin, wave)}
  <path d="M-20 -330 h40 v30 q-20 24 -40 0z" fill="${shade}"/>
  ${woman ? `<path d="M-44 -304 Q0 -262 44 -304 Q66 -300 74 -286 Q30 -226 -16 -240 Q-60 -252 -74 -286 Q-62 -302 -44 -304Z" fill="${scarf}"/><path d="M34 -262 q34 40 26 150 h-34 q6 -90 -16 -136z" fill="${scarf}"/>` : `<path d="M-24 -304 Q0 -276 24 -304" fill="none" stroke="${topShade}" stroke-width="8"/>`}
  <circle cx="-62" cy="-392" r="13" fill="${skin}"/><circle cx="62" cy="-392" r="13" fill="${skin}"/><path d="M-62 -400 q0 -70 62 -70 q62 0 62 70 q0 74 -62 78 q-62 -4 -62 -78z" fill="${skin}"/>
  ${woman ? `<path d="M-68 -388 q-4 -92 68 -92 q72 0 68 92 q-14 -50 -62 -66 q-50 16 -74 66z" fill="${hair}"/>` : `<path d="M-68 -396 q-10 -86 62 -90 q80 -4 74 86 q-8 -34 -30 -44 q-50 14 -84 0 q-16 14 -22 48z" fill="${hair}"/>`}
  <g fill="#1E1713"><circle cx="-23" cy="-392" r="6.500"/><circle cx="23" cy="-392" r="6.500"/></g><path d="M-19 -362 q19 19 38 0" fill="none" stroke="#1E1713" stroke-width="6" stroke-linecap="round"/>
  <g fill="#E8764F" opacity=".45"><circle cx="-40" cy="-372" r="10"/><circle cx="40" cy="-372" r="10"/></g>`;
export const PEOPLE = {
  rafi: { top: "#FFD21F", topShade: "#E3A800" },
  mitu: { top: "#F06A9B", topShade: "#D84C80", woman: true, scarf: "#FFD21F", hair: "#2A1A14", skin: "#C98A5E", shade: "#AD7148" },
  tanvir: { top: "#7CC4DA", topShade: "#4E9DB8", skin: "#A3683F", shade: "#85522F" },
  nila: { top: "#5FAE8B", topShade: "#2E7D57", woman: true, scarf: "#fff", skin: "#B9794F" },
};
export const stand = (who, x, y, scale = 1, more = {}) => `<svg class="a" style="left:${x - 200 * scale}px;top:${y - 500 * scale}px" width="${400 * scale}" height="${510 * scale}" viewBox="-200 -500 400 510">${person({ ...PEOPLE[who], ...more })}</svg>`;

export const minar = `<ellipse cx="0" cy="4" rx="150" ry="17" fill="#C98B63"/><ellipse cx="0" cy="-7" rx="116" ry="13" fill="#D9794F"/>
  <path d="M-70 -10 V-226 L-34 -262 V-10Z" fill="#B4532F"/><path d="M-34 -10 V-262 L-24 -250 V-10Z" fill="#8F3D20"/>
  <path d="M-16 -8 V-300 L18 -276 V-8Z" fill="#B4532F"/><path d="M18 -8 V-276 L28 -266 V-8Z" fill="#8F3D20"/>
  <path d="M38 -10 V-214 L74 -240 V-10Z" fill="#B4532F"/><path d="M74 -10 V-240 L84 -228 V-10Z" fill="#8F3D20"/>`;
export const lily = (x, y, s, r = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r})">${[-62, -34, 0, 34, 62].map((a, i) => `<path d="M0 0 C-17 -26 -11 -56 0 -70 C11 -56 17 -26 0 0Z" transform="rotate(${a})" fill="${i % 2 ? "#F06A9B" : "#F9A9C5"}"/>`).join("")}<circle cx="0" cy="-6" r="11" fill="#FFD21F"/></g>`;
export const pad = (x, y, rx, c = "#2E8A60") => `<path d="M${x - rx} ${y} a${rx} ${rx * 0.3} 0 1 0 ${rx * 2} 0 a${rx} ${rx * 0.3} 0 0 0 ${-rx * 0.7} ${-rx * 0.26} L${x} ${y} Z" fill="${c}"/>`;
export const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 0 V-90 H9 V0Z" fill="#6B4A2E"/><circle cx="0" cy="-130" r="64" fill="${a}"/><circle cx="-46" cy="-104" r="44" fill="${a}"/><circle cx="46" cy="-104" r="44" fill="${b}"/><circle cx="18" cy="-150" r="42" fill="${b}"/></g>`;
export const bird = (x, y, s, c = "#fff") => `<path transform="translate(${x} ${y}) scale(${s})" d="M-46 -4 Q-24 -30 0 4 Q24 -30 46 -4" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
export const flower = (x, y, s, c, mid = "#FFD21F", petals = 8) => `<g transform="translate(${x} ${y}) scale(${s})">${Array.from({ length: petals }, (_, i) => `<ellipse cy="-25" rx="13" ry="24" fill="${c}" transform="rotate(${(360 / petals) * i})"/>`).join("")}<circle r="15" fill="${mid}"/></g>`;
export const art = (inner, style = "") => `<svg class="a" style="left:0;top:0;${style}" width="1080" height="1350">${inner}</svg>`;

/** A phone. `screen` is what stands on it. */
export const phone = (x, y, width, height, screen, { turn = 0, dark = false } = {}) =>
  at(x, y, `<div style="position:relative;overflow:hidden;height:100%;border-radius:46px;background:${dark ? "#0B1511" : "#F2F5F6"};color:${dark ? "#EDF4F0" : "#0F211A"}">${screen}</div>`, `width:${width}px;height:${height}px;padding:12px;border-radius:58px;background:#050C09;box-shadow:0 36px 60px -18px #000a,0 0 0 2px #ffffff2e;transform:rotate(${turn}deg)`);

export const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:"Anek Bangla";font-weight:600;line-height:1.3;background:var(--bg);color:var(--on)}
.a{position:absolute}
.pill{left:64px;top:56px;font-size:36px;font-weight:650;line-height:1.3;padding:14px 28px 6px;border-radius:40px;white-space:nowrap;background:var(--deep);color:var(--on)}
.h{left:62px;white-space:nowrap;font-weight:800;line-height:1.25;transform-origin:0 50%}
.foot{left:0;right:0;bottom:0;height:134px;background:#fff;color:#0F211A;display:flex;align-items:center;padding:0 60px;gap:20px}
.foot img{width:82px}.foot strong{font-size:48px;font-weight:800;line-height:1.1;padding-top:12px}
.foot span{margin-left:auto;text-align:right;font-size:31px;font-weight:650;color:#0A6B43;line-height:1.25;padding-top:8px}.foot em{font-style:normal;color:#0F211A;font-size:38px;font-weight:750;display:block}
.card{position:relative;background:#fff;color:#0F211A;border-radius:22px;padding:15px 15px 12px;box-shadow:0 24px 36px -14px #0008}
.pic{border-radius:13px;display:grid;place-items:center;background-size:cover;background-position:center}
.name{font-size:35px;font-weight:700;line-height:1.3;padding:14px 4px 0;white-space:nowrap}
.sub{font-size:28px;font-weight:550;line-height:1.3;color:#4B5B55;padding:1px 4px 0;white-space:nowrap}
.peg{position:absolute;z-index:2;left:50%;top:-32px;width:20px;height:56px;margin-left:-10px;border-radius:5px;background:#E9BC82;border:3px solid #A86F32}
.tag{display:inline-block;background:#FFD21F;color:#0F211A;font-weight:800;font-stretch:78%;line-height:1;padding:.36em .42em .18em .92em;white-space:nowrap;border-radius:.2em;clip-path:polygon(.46em 0,100% 0,100% 100%,.46em 100%,0 50%);background-image:radial-gradient(circle at .58em 50%,#C2185B .13em,transparent .14em)}
.row b{display:block;font-weight:750;line-height:1.3;padding-top:8px}.row span{display:block;font-size:33px;font-weight:550;line-height:1.3;color:var(--soft)}
.tile{flex:none;width:96px;height:96px;border-radius:24px;display:grid;place-items:center}
.bub{background:#fff;color:#0F211A;border-radius:34px 34px 34px 8px;padding:22px 32px 14px;font-weight:600;line-height:1.35;box-shadow:0 14px 24px -12px #0006}
.bub.me{background:#FFD21F;border-radius:34px 34px 8px 34px}
.chip{display:inline-block;border-radius:40px;background:#fff;color:#0F211A;font-size:36px;font-weight:650;line-height:1.3;padding:15px 28px 7px;white-space:nowrap}.chip.on{background:#FFD21F}
.wrap{display:flex;flex-wrap:wrap;gap:18px}
.btn{display:flex;align-items:center;justify-content:center;gap:16px;border-radius:22px;background:#C2185B;color:#fff;font-size:40px;font-weight:700;line-height:1.3;padding:20px 30px 12px;white-space:nowrap}
.num{flex:none;display:grid;place-items:center;border-radius:50%;background:#FFD21F;color:#0F211A;font-weight:800;line-height:1;padding-top:.16em}
`;

/** A whole poster. The headline shrinks until both lines fit. */
export const page = ({ group, pill, one, two, scene, size = 126, look }) => {
  const g = { ...GROUPS[group], ...look };
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><style>:root{--bg:${g.bg};--deep:${g.deep};--soft:${g.soft};--on:${g.ink ? "#0F211A" : "#fff"};--rope:${g.ink ? "#A86F32" : "#F7D9A8"}}${CSS}</style></head><body>${scene}
<div class="a pill">${pill}</div><div class="a h" id="one" style="top:140px;font-size:${size}px">${one}</div><div class="a h" id="two" style="top:284px;font-size:${size}px;color:${g.two}">${two}</div>
<div class="a foot"><img src="logo.svg"><strong>কেনাবেচা JU</strong><span><em>kenabechaju.com/app</em>সম্পূর্ণ ফ্রি</span></div>
<script>document.fonts.ready.then(()=>{const a=one,b=two;let s=${size};while(s>70&&Math.max(a.offsetWidth,b.offsetWidth)>956){s-=2;a.style.fontSize=b.style.fontSize=s+"px"}const h=s*1.25;const y=136+(126*1.25-h)*.7;a.style.top=y+"px";b.style.top=(y+h*.95)+"px"})</script></body></html>`;
};
