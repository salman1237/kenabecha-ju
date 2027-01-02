import { art, at, bird, card, chip, flower, icon, lily, line, minar, pad, panel, picture, row, stand, strip, tag, thing, tree } from "./kit.mjs";

const lake = (sky, far, water, trees = ["#1F6B49", "#2E8A60"]) => `<rect y="470" width="1080" height="746" fill="${sky}"/><path d="M0 900Q200 800 420 870T820 850T1080 890V1010H0Z" fill="${far}"/>${tree(110, 980, 1, ...trees)}${tree(960, 980, 1.15, trees[1], trees[0])}<rect y="970" width="1080" height="246" fill="${water}"/>`;
const ripples = (c) => `<g stroke="${c}" stroke-width="6" stroke-linecap="round">${[[160, 1040, 120], [420, 1100, 90], [700, 1050, 140], [860, 1130, 100], [260, 1170, 110], [560, 1180, 80]].map(([x, y, w]) => `<path d="M${x} ${y}h${w}"/>`).join("")}</g>`;

export default [
  {
    key: "id-fixed", group: "app", pill: "সমস্যার সমাধান", one: "আইডি আটকে ছিল?", two: "এখন ঠিক হয়েছে।",
    scene: panel(70, 490, 940, 190, `<div style="display:flex;align-items:center;gap:28px;padding:40px 38px">${icon("circle-x", 92, "#B93A0E", 1.900)}<div style="padding-top:6px"><div style="font-size:32px;font-weight:650;color:#4B5B55">আগে দেখাতো</div><div style="font-size:40px;font-weight:750">এই আইডিতে অ্যাকাউন্ট আছে</div></div></div>`, "transform:rotate(-1.200deg);opacity:.93") +
      at(492, 690, icon("arrow-down", 96, "#FFD21F", 2.600)) +
      panel(70, 796, 940, 260, `<div style="display:flex;align-items:center;gap:30px;padding:46px 38px">${icon("circle-check", 124, "#0A6B43", 1.800)}<div style="padding-top:6px"><div style="font-size:32px;font-weight:650;color:#4B5B55">এখন</div><div style="font-size:52px;font-weight:800;line-height:1.15;color:#0A6B43">স্টুডেন্ট আইডি দিন,<br>হয়ে যাবে!</div></div></div>`, "transform:rotate(1deg)") +
      strip("একজন আমাদের জানিয়েছেন, তাই সবার জন্য ঠিক হলো"),
    caption: `"এই শিক্ষার্থী আইডিতে ইতিমধ্যে একটি অ্যাকাউন্ট আছে।"
অথচ আইডিটা তো আপনারই! 😤

কেন এমন হচ্ছিল?
অনেকে আগে ইমেইল দিয়ে সাইন আপ শুরু করেছিলেন, কিন্তু কোডটা আর দেওয়া হয়নি। পরে Google দিয়ে ঢুকেছেন। তখন ওই অসম্পূর্ণ প্রথম অ্যাকাউন্টটাই আইডি আটকে রাখতো। ভুলটা আমাদের ছিল, আপনার না। 🙏

এখন ঠিক হয়ে গেছে:
1️⃣ যে অ্যাকাউন্টে আছেন, সেটাতেই থাকুন
2️⃣ "বিক্রি করুন" চেপে জাবির তথ্য দিন
3️⃣ দোকান খুলুন, প্রোডাক্ট তুলুন

অ্যাপ আপডেট করতে হবে না। যিনি আমাদের সমস্যাটা জানিয়েছেন, তাঁকে অনেক ধন্যবাদ। 💚`,
    ask: "আর কোথাও আটকে গেছেন? স্ক্রিনশটসহ কমেন্টে বা ইনবক্সে জানান, আমরা ঠিক করে দেবো 👇",
  },
  {
    key: "under-100", group: "collection", pill: "ছোট বাজেট, বড় মজা", one: "১০০ টাকায়", two: "কী কী হয়?",
    scene: line(550, [{ what: "bangles", name: "চুড়ি", price: "৳৭০" }, { what: "socks", name: "মোজা", price: "৳১০০" }, { what: "coinGold", name: "পুরোনো কয়েন", price: "৳১০০" }]) + strip("ফুচকা আর রিকশা ভাড়া বাদে আরও অনেক কিছু"),
    caption: `পকেটে একটা ১০০ টাকার নোট। ক্যাম্পাসে কী করা যায়? 💸
ফুচকা খাওয়া যায়। আর এগুলোও কেনা যায়:

💫 হাতে বানানো চুড়ি
🧦 সুতির মোজা
🪙 পুরোনো দিনের কয়েন
🗺️ থিসিসের জন্য এলাকার ম্যাপ

কেনাবেচা JU-তে দামের ঘরে ১০০ লিখে খুঁজে দেখুন। আজ যা আছে কাল তা না-ও থাকতে পারে, কাল আবার নতুন কিছু আসবে।`,
    ask: "১০০ টাকায় আপনার সেরা কেনাকাটা কোনটা ছিল?",
  },
  {
    key: "gift-ideas", group: "collection", pill: "গিফট আইডিয়া", one: "জন্মদিন কাল?", two: "গিফট খুঁজুন আজই।",
    scene: art('<ellipse cx="540" cy="1052" rx="420" ry="40" fill="#932C08"/>') + at(340, 600, thing("gift", 430)) + [["ring", 90, 540, -8, 1], ["cupcake", 800, 540, 8, 0], ["bag", 60, 810, 6, 3], ["book", 820, 810, -6, 2]].map(([w, x, y, r, c]) => at(x, y, `<div class="card" style="width:210px;transform:rotate(${r}deg);padding:12px">${picture(w, 186, c)}</div>`)).join("") + strip("কুরিয়ারের অপেক্ষা নেই, ক্যাম্পাসেই দেখা"),
    caption: `রাত ১১টা। হঠাৎ মনে পড়লো, কাল বেস্ট ফ্রেন্ডের জন্মদিন। 😱

কুরিয়ারের সময় নেই, মার্কেটে যাওয়ারও না। কেনাবেচা JU খুলুন:
💍 গয়না, আংটি
🧁 কেক, কাপকেক
👜 ব্যাগ
🧸 খেলনা, বই

বিক্রেতা ক্যাম্পাসেই, তাই চ্যাটে সময় ঠিক করে কালকেই হাতে নিতে পারেন। আগে একটু জেনে নিন, রেডি আছে কি না।`,
    ask: "সামনে কার জন্মদিন? তাকে না জানিয়ে বন্ধুদের মেনশন করুন 🤫",
  },
  {
    key: "handmade", group: "collection", pill: "ক্যাম্পাসের হাতের কাজ", one: "হাতে বানানো,", two: "মন দিয়ে বানানো।",
    scene: line(550, [{ what: "crochet", name: "ক্রোশের ক্লিপ" }, { what: "earring", name: "ঝুমকা" }, { what: "cake", name: "কাস্টম কেক" }]) + strip("মেশিনের না, আপনারই কোনো সহপাঠীর বানানো"),
    caption: `ক্লাস শেষে কেউ ঘুমায়, কেউ বসে বসে ক্রোশের সূর্যমুখী বানায়। 🌻

কেনাবেচা JU-তে এমন অনেক জিনিস আছে, যেগুলো ক্যাম্পাসেরই কারো হাতে তৈরি:
🧶 ক্রোশের চুলের ক্লিপ
👂 গয়না, ঝুমকা
🎂 অর্ডার দিয়ে বানানো কেক
🪞 ঘর সাজানোর জিনিস

একটা কিনলে শুধু জিনিস কেনা হয় না, কারো রাত জাগা পরিশ্রমের পাশেও দাঁড়ানো হয়। 💚`,
    ask: "হাতে কিছু বানায় এমন বন্ধুটা কে? মেনশন করুন, সবাই তার কাজ দেখুক 👇",
  },
  {
    key: "ju-day", group: "day", day: "2027-01-12", pill: "১২ জানুয়ারি, বিশ্ববিদ্যালয় দিবস", one: "শুভ জন্মদিন,", two: "জাহাঙ্গীরনগর!",
    look: { bg: "#14432F", deep: "#0E2B20" },
    scene: art(lake("#14432F", "#1D5A3F", "#1F6E86") + `<circle cx="820" cy="610" r="74" fill="#FFD21F"/><g transform="translate(540 990) scale(1.420)">${minar}</g>` + bird(250, 560, 1) + bird(360, 620, 0.7) + bird(170, 650, 0.6) + ripples("#4FA3BC") + pad(190, 1130, 110) + lily(190, 1118, 1.15) + pad(880, 1150, 120) + lily(890, 1140, 1.300) + pad(520, 1160, 80) + lily(520, 1150, 0.850)),
    caption: `শহীদ মিনারের সিঁড়ি, লেকের লাল শাপলা, শীতের অতিথি পাখি, আর টংয়ের সেই এক কাপ চা। ☕🪷

১২ জানুয়ারি, জাহাঙ্গীরনগর বিশ্ববিদ্যালয় দিবস।
যে ক্যাম্পাস আমাদের ঘর, বন্ধু আর গল্প দিয়েছে, তাকে জন্মদিনের শুভেচ্ছা। 💚

সব বর্তমান আর প্রাক্তন জাবিয়ানকে ভালোবাসা, কেনাবেচা JU পরিবারের পক্ষ থেকে।`,
    ask: "জাবিতে আপনার সবচেয়ে প্রিয় জায়গা কোনটা? ব্যাচসহ কমেন্টে লিখুন 👇",
    tags: "#JahangirnagarUniversity #জাবি",
  },
  {
    key: "falgun", group: "day", day: "2027-02-12", pill: "পহেলা ফাল্গুন, ১৪ ফেব্রুয়ারি", one: "বসন্ত এসে গেছে,", two: "সাজ রেডি তো?",
    look: { bg: "#C9520A", deep: "#A23F04", soft: "#FFE3C2" },
    scene: art([[70, 500, 1, "#FFD21F"], [1010, 520, 1.200, "#FFD21F"], [60, 1010, 1.300, "#F06A9B"], [1020, 1020, 1, "#fff"], [540, 490, 0.800, "#F06A9B"], [200, 480, 0.600, "#fff"], [860, 486, 0.700, "#F06A9B"]].map(([x, y, s, c]) => flower(x, y, s, c, c === "#FFD21F" ? "#C2185B" : "#FFD21F")).join("")) +
      line(540, [{ what: "bangles", name: "রঙিন চুড়ি" }, { what: "earring", name: "ঝুমকা" }, { what: "crochet", name: "ফুলের ক্লিপ" }]) + strip("আগে দেখে নিন, আগেই অর্ডার দিন"),
    caption: `কোকিল ডাকুক আর না ডাকুক, ১৪ ফেব্রুয়ারি কিন্তু পহেলা ফাল্গুন! 🌼

শাড়ি বা পাঞ্জাবি তো ঠিক হয়েছে, বাকি সাজ?
💫 হলুদ চুড়ি
👂 ঝুমকা
🌸 ফুলের ক্লিপ, খোঁপার সাজ

কেনাবেচা JU-তে ক্যাম্পাসের দোকানগুলো দেখে নিন। শেষ দিনে সবাই খুঁজবে, তাই আজই বিক্রেতাকে মেসেজ দিয়ে রাখুন।`,
    ask: "এবার ফাল্গুনে কী রঙ পরছেন? 💛 🧡 নাকি ❤️",
    tags: "#পহেলা_ফাল্গুন",
  },
  {
    key: "eid", group: "day", day: "2027-02-25", pill: "ঈদের আগে", one: "ঈদের কেনাকাটা,", two: "ভিড় ছাড়াই।",
    look: { bg: "#123B5D", deep: "#0C2A44", soft: "#CFE0EE" },
    scene: art(Array.from({ length: 16 }, (_, i) => `<path transform="translate(${(i * 263) % 1080} ${470 + ((i * 97) % 130)}) scale(${0.5 + (i % 3) * 0.25})" d="M0 -14L4 -4 14 0 4 4 0 14-4 4-14 0-4-4z" fill="#FFD21F" opacity=".8"/>`).join("")) + at(800, 280, thing("moon", 170, "transform:rotate(-10deg)")) + line(560, [{ what: "panjabi", name: "পাঞ্জাবি" }, { what: "ring", name: "আংটি, গয়না" }, { what: "shoes", name: "জুতা" }]) + strip("বাড়ি যাওয়ার আগেই সেরে ফেলুন"),
    caption: `ঈদের আগে মার্কেটে গেলে দুইটা জিনিস হারায়: টাকা আর ধৈর্য। 🥵

এবার একটু অন্যভাবে? কেনাবেচা JU-তে ক্যাম্পাসের দোকান থেকেই দেখে নিন:
🕌 পাঞ্জাবি, শার্ট, পোশাক
💍 গয়না, চুড়ি
👟 জুতা, ব্যাগ
🎁 বাসার সবার জন্য ছোট গিফট

বাড়ি যাওয়ার টিকিট কাটার আগেই কেনাকাটা শেষ। দোকানদাররা, ঈদের কালেকশন এখনই তুলে ফেলুন!`,
    ask: "ঈদের প্রথম কেনাকাটাটা আপনি কার জন্য করেন? 💚",
    tags: "#ঈদ",
  },
  {
    key: "boishakh", group: "day", day: "2027-04-14", pill: "১লা বৈশাখ", one: "শুভ নববর্ষ", two: "১৪৩৪!",
    look: { bg: "#B3161B", deep: "#8A0E13", soft: "#FFD9CF" },
    scene: art(`<g transform="translate(540 850)">${Array.from({ length: 24 }, (_, i) => `<path d="M0 -330L26 -250H-26Z" fill="${i % 2 ? "#FFD21F" : "#fff"}" transform="rotate(${i * 15})"/>`).join("")}<circle r="246" fill="#FFD21F"/><circle r="222" fill="#C2185B"/><circle r="196" fill="#fff"/></g>
      <g transform="translate(540 850) scale(3.100)" stroke="#16302A" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"><path d="M-40 -42c6 8 14 10 24 8h32c10 2 18 0 24-8 4 14 4 26 2 38 2 34-16 48-42 48S-44 30-42-4c-2-12-2-24 2-38z" fill="#FFD21F"/><path d="M-42 4c-10 12-8 26 4 32M42 4c10 12 8 26-4 32" fill="#0F7F50"/><circle cx="-18" cy="-10" r="17" fill="#fff"/><circle cx="18" cy="-10" r="17" fill="#fff"/><circle cx="-18" cy="-10" r="10" fill="#C2185B"/><circle cx="18" cy="-10" r="10" fill="#C2185B"/><circle cx="-18" cy="-10" r="4" fill="#16302A"/><circle cx="18" cy="-10" r="4" fill="#16302A"/><path d="M-6 2L0 15 6 2z" fill="#FF8F6B"/><path d="M-20 22q5 6 10 0 5 6 10 0 5 6 10 0 5 6 10 0M-14 32q5 5 9 0 5 5 10 0 5 5 9 0" fill="none" stroke="#C2185B"/></g>`) + [[110, 560, 0.9], [970, 560, 0.9], [110, 1130, 1], [970, 1130, 1]].map(([x, y, s]) => art(flower(x, y, s, "#fff", "#FFD21F"))).join(""),
    caption: `পান্তা-ইলিশ, মঙ্গলের মুখোশ, ভোরবেলার গান, আর ক্যাম্পাসজুড়ে লাল-সাদা। ❤️🤍

শুভ নববর্ষ ১৪৩৪!
নতুন বছরে পুরোনো জিনিস নতুন ঘর পাক, ছোট দোকানগুলো বড় হোক, আর আপনার সব হিসাব মিলে যাক।

ভালোবাসা, কেনাবেচা JU পরিবার। 💚`,
    ask: "বৈশাখে ক্যাম্পাসের কোন স্মৃতিটা সবচেয়ে প্রিয়? একটা ছবি দিন কমেন্টে 📸",
    tags: "#শুভ_নববর্ষ #১৪৩৪",
  },
  {
    key: "new-semester", group: "day", when: { en: "When a new semester begins", bn: "নতুন সেমিস্টার শুরু হলে" }, pill: "নতুন সেমিস্টার", one: "নতুন শুরু,", two: "লিস্ট রেডি?",
    look: { bg: "#0F5C6E", deep: "#0A4654", soft: "#CDE8EE" },
    scene: panel(70, 490, 560, 580, `<div style="padding:36px 40px">${[["বই আর নোট", 1], ["টেবিল ল্যাম্প", 1], ["খাতা, স্টেশনারি", 1], ["বালতি, কেটলি"], ["সাইকেল"]].map(([w, on]) => `<div style="display:flex;align-items:center;gap:24px;padding:20px 0 14px;border-bottom:2px solid #D9E1E0;font-size:44px;font-weight:700"><i style="width:52px;height:52px;border-radius:14px;display:grid;place-items:center;${on ? "background:#0A6B43" : "border:4px solid #7B8C86"}">${on ? icon("check", 38, "#fff", 3.200) : ""}</i><span style="padding-top:8px;${on ? "color:#4B5B55" : ""}">${w}</span></div>`).join("")}</div>`, "transform:rotate(-1.500deg)") +
      [["lamp", 680, 500, 3, 3], ["bucket", 760, 700, -3, 1], ["kettle", 670, 880, 2, 2]].map(([w, x, y, r, c]) => at(x, y, `<div class="card" style="width:220px;padding:12px;transform:rotate(${r}deg)">${picture(w, 176, c)}</div>`)).join("") + strip("অর্ধেক জিনিস সিনিয়রের কাছেই আছে"),
    caption: `নতুন সেমিস্টার, নতুন রুটিন, আর সেই পুরোনো প্রশ্ন: এবার কী কী কিনতে হবে? 📋

কেনার আগে একবার কেনাবেচা JU-তে খুঁজে দেখুন:
📚 বই, নোট, গাইড
💡 টেবিল ল্যাম্প
🪣 বালতি, কেটলি, রুমের জিনিস
🚲 সাইকেল

যাঁদের লাগছে না, তাঁরা তুলে দিন। যাঁদের লাগছে, তাঁরা খুঁজে নিন। হিসাব সোজা।`,
    ask: "এই সেমিস্টারে আপনার লাগবেই, এমন একটা জিনিস কী? কমেন্টে লিখুন, কারো কাছে থাকতেও পারে!",
  },
  {
    key: "leaving-hall", group: "day", when: { en: "When people leave the halls", bn: "হল ছাড়ার সময় এলে" }, pill: "বিদায়বেলায়", one: "হল ছাড়ছেন?", two: "সব টানবেন না।",
    look: { bg: "#C2185B", deep: "#9B1048", soft: "#FBD9E6" },
    scene: art('<ellipse cx="540" cy="1040" rx="440" ry="42" fill="#9B1048"/>') + at(330, 610, `<div style="width:420px;border-radius:26px;overflow:hidden;box-shadow:0 24px 36px -14px #0008">${picture("trunk.svg", 420)}</div>`) + [["fan.svg", 60, 520, -5, "৳৬০০"], ["chair", 790, 520, 5, "৳৪০০"], ["bucket", 70, 800, 4, "ফ্রি"], ["table.svg", 790, 800, -4, "৳৮০০"]].map(([w, x, y, r, p], i) => at(x, y, `<div class="card" style="width:230px;padding:12px;transform:rotate(${r}deg)">${picture(w, 190, i)}</div>${tag(p, 42, "position:absolute;right:-22px;bottom:-16px")}`)).join("") + strip("ট্রাংকে নিন স্মৃতি, বাকিটা জুনিয়রদের"),
    caption: `৪-৫ বছরের সংসার, একটা ট্রাংকে ধরে না। 🧳

ফ্যান, টেবিল, চেয়ার, বালতি, কেটলি... বাড়ি টেনে নিতে যা খরচ, তার চেয়ে এখানে দিয়ে যাওয়াই ভালো:
🏷️ কেনাবেচা JU-তে ছবি তুলে দাম লিখে দিন
🎁 যা বিক্রি করতে মন চায় না, ফ্রি করে দিন
👋 যে জুনিয়রটা নতুন রুমে উঠছে, তার কাজে লাগুক

জিনিসগুলো ক্যাম্পাসেই থাকবে। আপনার একটু অংশও। 🥹`,
    ask: "হল ছাড়ার সময় কোন জিনিসটা কাউকে দিয়ে যেতে চান, আর কেন?",
  },
  {
    key: "milestone", group: "community", pill: "আমরা কয়জন?", one: "এই তো শুরু,", two: "আপনিও আসুন।",
    scene: [["১৪০+", "মানুষ", 60, -1.5], ["১০০+", "জিনিস", 387, 1], ["২৫+", "দোকান", 714, -1]].map(([n, w, x, r]) => panel(x, 500, 306, 250, `<div style="text-align:center;padding:34px 10px"><div style="font-size:100px;font-weight:800;line-height:1.15;color:#C2185B;font-stretch:88%">${n}</div><div style="font-size:42px;font-weight:700">${w}</div></div>`, `transform:rotate(${r}deg)`)).join("") +
      art('<ellipse cx="540" cy="1062" rx="460" ry="36" fill="#5E0A30"/>') + stand("rafi", 190, 1066, 0.58) + stand("mitu", 370, 1066, 0.6) + stand("tanvir", 550, 1066, 0.58, { wave: true }) + stand("nila", 730, 1066, 0.6) + `<svg class="a" style="left:830px;top:776px" width="140" height="290" viewBox="0 0 140 290" fill="none" stroke="#FFD21F" stroke-width="6" stroke-dasharray="12 12" stroke-linecap="round"><circle cx="70" cy="50" r="38"/><path d="M20 190v-46a30 30 0 0 1 30-34h40a30 30 0 0 1 30 34v46M46 190v90M94 190v90"/></svg>` + strip("ফাঁকা জায়গাটা আপনার"),
    caption: `শুরু হয়েছিল একদম শূন্য থেকে। আর আজ আমরা: 🌱

👥 ১৪০ জনের বেশি মানুষ
🛍️ ১০০টার বেশি জিনিস
🏪 ২৫টার বেশি দোকান

সংখ্যাটা ছোট? হ্যাঁ। কিন্তু প্রতিটা নতুন মানুষ মানে আরেকজন ক্রেতা, আরেকজন বিক্রেতা, আরেকটা রুমের কোণে পড়ে থাকা কাজের জিনিস।`,
    ask: "আপনি কি আছেন আমাদের সাথে? না থাকলে আজই আসুন, থাকলে একজন বন্ধুকে মেনশন করুন 💚",
  },
  {
    key: "what-do-you-want", group: "community", pill: "আপনার পালা", one: "কী খুঁজছেন?", two: "কমেন্টে লিখুন।",
    scene: at(290, 510, `<div class="card" style="width:500px;transform:rotate(-2deg)"><div class="pic" style="height:390px;background:#E6ECED"><span style="font-size:300px;font-weight:800;line-height:1;color:#C2185B;padding-top:60px">?</span></div><div style="display:grid;gap:14px;padding:22px 6px 12px"><i style="height:30px;width:70%;border-radius:15px;background:#D9E1E0"></i><i style="height:24px;width:45%;border-radius:12px;background:#E6ECED"></i></div></div>`) + at(660, 850, tag("৳ ?", 84, "transform:rotate(5deg)")) +
      [["সাইকেল?", 70, 560, -4], ["ক্যালকুলেটর?", 24, 900, 3], ["গিটার?", 850, 560, 4]].map(([w, x, y, r]) => at(x, y, chip(w, false, `font-size:35px;transform:rotate(${r}deg)`))).join("") + strip("হয়তো সেটাই পড়ে আছে আপনার পাশের রুমে"),
    caption: `আজ আমরা কিছু বিক্রি করতে আসিনি। আজ শুনতে এসেছি। 👂

আপনি এখন কোন জিনিসটা খুঁজছেন?
সাইকেল? ক্যালকুলেটর? প্রথম বর্ষের বই? একটা গিটার?

কমেন্টে লিখে দিন। আর যাঁর কাছে জিনিসটা আছে কিন্তু কাজে লাগছে না, তিনি উত্তরে জানান, তারপর কেনাবেচা JU-তে তুলে দিন। ব্যস, দুজনেরই কাজ হয়ে গেলো।`,
    ask: "শুরু করুন: \"আমি খুঁজছি ___, বাজেট ___ টাকা\" 👇",
  },
  {
    key: "questions", group: "community", pill: "শুরুর আগে জেনে নিন", one: "৪টা প্রশ্ন,", two: "সোজা উত্তর।",
    scene: [["ব্যবহার করতে টাকা লাগে?", "না, সম্পূর্ণ ফ্রি।"], ["এটা কি ভার্সিটির অফিসিয়াল?", "না, শিক্ষার্থীদের নিজের উদ্যোগ।"], ["অ্যাপে টাকা দিতে হয়?", "না, দেখা করে হাতে হাতে।"], ["iPhone-এ চলে?", "হ্যাঁ, ব্রাউজারে ওয়েবসাইট খুলুন।"]].map(([q, a], n) => panel(60, 486 + n * 150, 960, 134, `<div style="display:flex;align-items:center;gap:26px;padding:15px 28px"><span class="num" style="width:88px;height:88px;font-size:54px">?</span><div style="padding-top:6px"><div style="font-size:35px;font-weight:650;color:#4B5B55;line-height:1.25">${q}</div><div style="font-size:43px;font-weight:800;line-height:1.25">${a}</div></div></div>`, "border-radius:28px")).join("") + strip("আরও প্রশ্ন? কমেন্টে করুন", 1100),
    caption: `যে ৪টা প্রশ্ন সবার আগে মাথায় আসে, একবারে উত্তর: 💬

❓ ব্যবহার করতে টাকা লাগে?
✅ না, কেনা, বিক্রি, দোকান খোলা, সব সম্পূর্ণ ফ্রি।

❓ এটা কি বিশ্ববিদ্যালয়ের অফিসিয়াল?
✅ না, শিক্ষার্থীদের নিজেদের উদ্যোগ।

❓ অ্যাপের ভেতরে টাকা দিতে হয়?
✅ না। দেখা করে, জিনিস দেখে, হাতে হাতে।

❓ iPhone-এ চলে?
✅ হ্যাঁ, ব্রাউজারে kenabechaju.com খুললেই হলো।`,
    ask: "আপনার প্রশ্নটা কি বাদ পড়ে গেলো? কমেন্টে করুন, আমরা উত্তর দেবো 👇",
  },
  {
    key: "your-idea", group: "community", pill: "আপনার কথা শুনতে চাই", one: "কী থাকলে", two: "আরও ভালো হতো?",
    scene: art('<ellipse cx="540" cy="1046" rx="300" ry="32" fill="#5E0A30"/>') + at(370, 590, `<svg viewBox="0 0 64 84" width="340" height="446"><g stroke="#16302A" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"><path d="M32 6c-15 0-25 10-25 24 0 10 6 15 10 21 2 3 3 5 3 8h24c0-3 1-5 3-8 4-6 10-11 10-21C57 16 47 6 32 6z" fill="#FFD21F"/><path d="M26 59V40l-6-6M38 59V40l6-6M26 40h12" fill="none"/><path d="M20 59h24v6H20zM22 65h20v6H22zM26 71h12l-3 6h-6z" fill="#fff"/></g></svg>`) +
      [["নতুন ক্যাটাগরি?", 60, 540, -4], ["অন্য ফিচার?", 740, 560, 4], ["কী ভালো লাগে না?", 50, 850, 3], ["কী সহজ হতে পারে?", 690, 880, -3]].map(([w, x, y, r], i) => at(x, y, chip(w, i === 1 || i === 2, `font-size:36px;transform:rotate(${r}deg)`))).join("") + strip("যাঁরা বানান, তাঁরাই কমেন্ট পড়েন"),
    caption: `কেনাবেচা JU যাঁরা বানিয়েছেন, তাঁরাও এই ক্যাম্পাসেরই মানুষ। তাই আপনার কথাটা সোজা তাঁদের কাছেই যায়। 💡

খোলাখুলি বলুন:
➕ কোন ফিচারটা থাকলে সুবিধা হতো?
🗂️ কোন ক্যাটাগরিটা নেই?
😕 কোন জিনিসটা বিরক্ত লাগে?

সব কথা হয়তো কালই হবে না, কিন্তু প্রতিটা কমেন্ট আমরা পড়বো।`,
    ask: "একটাই বদল আনতে পারলে, কী বদলাতেন?",
  },
];
