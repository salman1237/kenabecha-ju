import { art, at, avatar, bubble, card, chip, icon, line, panel, PEOPLE, phone, picture, row, stand, strip, tag, thing } from "./kit.mjs";

export default [
  {
    key: "budget", group: "buy", pill: "বাজেট দিয়ে খোঁজা", one: "বাজেট আছে?", two: "জিনিসও আছে।",
    scene: panel(60, 486, 960, 250, `<div style="padding:34px 44px"><div style="display:flex;justify-content:space-between;align-items:center;font-size:38px;font-weight:700"><span>দাম</span><span style="color:#0A6B43">৳০ থেকে ৳৫০০</span></div>
      <div style="position:relative;height:60px;margin-top:22px"><i class="a" style="left:0;right:0;top:22px;height:16px;border-radius:8px;background:#E6ECED"></i><i class="a" style="left:0;width:46%;top:22px;height:16px;border-radius:8px;background:#C2185B"></i>${["0", "46%"].map((l) => `<i class="a" style="left:calc(${l} - ${l === "0" ? 0 : 29}px);top:1px;width:58px;height:58px;border-radius:50%;background:#fff;border:9px solid #C2185B"></i>`).join("")}</div>
      <div style="display:flex;justify-content:space-between;font-size:28px;color:#4B5B55;margin-top:12px"><span>৳০</span><span>৳১,০০০+</span></div></div>`) +
      [["shirt", "টি-শার্ট", "৳৩০০"], ["earring", "কানের দুল", "৳১৮০"], ["cupcake", "কাপকেক", "৳৩২০"]].map(([what, name, price], i) => card(60 + i * 327, 786, { what, name, price, paper: i, turn: [-1.4, 0.8, 1.6][i] })).join(""),
    caption: `মাসের শেষ, পকেটে ৫০০ টাকা। 🥲
তাতেও কেনা যায়, শুধু কোথায় খুঁজবেন সেটা জানতে হয়।

কেনাবেচা JU-তে দামের সীমা ঠিক করে দিন, শুধু আপনার বাজেটের জিনিসই সামনে আসবে। সাথে বেছে নিতে পারবেন:
🏷️ ক্যাটাগরি
✨ অবস্থা (নতুন নাকি ব্যবহৃত)
↕️ কম দাম আগে, নাকি নতুন আগে`,
    ask: "মাস শেষে আপনার বাজেট কত থাকে? সত্যি কথা বলবেন 😄",
  },
  {
    key: "save", group: "buy", pill: "পছন্দের তালিকা", one: "পছন্দ হয়েছে?", two: "সেভ করে রাখুন।",
    scene: card(90, 530, { what: "bag", name: "হাতে বানানো ব্যাগ", sub: "রোকেয়া হলের কাছে", price: "৳৪৫০", width: 430, turn: -2, paper: 1, tagSize: 60, more: `<div class="a" style="right:36px;top:36px;width:104px;height:104px;border-radius:50%;background:#0F211A;display:grid;place-items:center"><svg viewBox="0 0 24 24" width="56" height="56" fill="#FFD21F" stroke="#FFD21F" stroke-width="2" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg></div>` }) +
      panel(590, 560, 430, 500, `<div style="padding:30px 30px"><div style="display:flex;gap:14px;align-items:center;font-size:36px;font-weight:750;padding-bottom:16px">${icon("bookmark", 42, "#C2185B")}<span style="padding-top:8px">সেভ করা</span></div>${[["bag", "ব্যাগ", "৳৪৫০", 1], ["watch", "ঘড়ি", "৳৬০০", 3], ["lamp", "টেবিল ল্যাম্প", "৳৩৫০", 0]].map(([w, n, p, c]) => `<div style="display:flex;gap:20px;align-items:center;padding:12px 0;border-top:2px solid #D9E1E0"><div style="width:96px">${picture(w, 96, c)}</div><div style="padding-top:6px"><div style="font-size:33px;font-weight:700;line-height:1.3">${n}</div><div style="font-size:30px;font-weight:800;color:#0A6B43;line-height:1.3">${p}</div></div></div>`).join("")}</div>`, "transform:rotate(1.5deg)") +
      strip("টাকা হাতে এলে এক জায়গাতেই সব পাবেন"),
    caption: `দেখলেন, ভালো লাগলো, পরে কিনবেন ভাবলেন। তারপর আর খুঁজেই পেলেন না। 😩

এবার থেকে জিনিসের ওপরের 🔖 চিহ্নে একবার চাপ দিন। কেনাবেচা JU সেটা আপনার "সেভ করা" তালিকায় রেখে দেবে।
টিউশনির টাকা হাতে এলে তালিকা খুলুন, বিক্রেতাকে মেসেজ দিন।`,
    ask: "টাকা পেলেই কিনবেন, এমন কী আছে আপনার লিস্টে?",
  },
  {
    key: "restock", group: "buy", pill: "আবার এলে জানিয়ে দেয়", one: "স্টক শেষ?", two: "এলেই খবর পাবেন।",
    scene: card(90, 520, { what: "cupcake", name: "চকলেট কাপকেক", sub: "৬টার বক্স", width: 440, turn: -2, paper: 1, more: `<div class="a" style="left:38px;top:150px;transform:rotate(-12deg);background:#16302A;color:#fff;font-size:54px;font-weight:800;line-height:1;padding:24px 34px 12px;border-radius:14px">স্টক শেষ</div>` }) +
      art('<path d="M560 720q70-70 130-6" fill="none" stroke="#FFD21F" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 24"/>') +
      at(590, 560, `<div class="btn" style="background:#FFD21F;color:#0F211A">${icon("bell-plus", 46)}<span style="padding-top:6px">এলে জানাবেন</span></div>`, "width:420px") +
      panel(470, 820, 560, 220, `<div style="display:flex;gap:24px;padding:36px 32px"><div style="flex:none;width:92px;height:92px;border-radius:24px;background:#0F7F50;display:grid;place-items:center">${icon("bell-ring", 52, "#fff")}</div><div><div style="font-size:38px;font-weight:750;line-height:1.3">আবার পাওয়া যাচ্ছে!</div><div style="font-size:32px;font-weight:550;color:#4B5B55;line-height:1.35">চকলেট কাপকেক আবার এসেছে। দেখে নিন।</div></div></div>`, "transform:rotate(1.5deg)") +
      strip("বারবার ঢুকে দেখার দরকার নেই"),
    caption: `যেটা চাই, সেটাই সবার আগে শেষ হয়ে যায়। কেন ভাই, কেন? 😭

কেনাবেচা JU-তে স্টক শেষ হওয়া জিনিসের পাতায় গিয়ে বলে রাখুন, আবার এলে যেন আপনাকে জানানো হয়। বিক্রেতা জিনিসটা আবার চালু করলেই নোটিফিকেশন চলে আসবে। 🔔`,
    ask: "কোন জিনিসটা একবার মিস করে আজও আফসোস করেন?",
  },
  {
    key: "who-sells", group: "buy", pill: "বিক্রেতাকে চিনুন", one: "কার কাছ থেকে", two: "কিনছেন, দেখুন।",
    scene: panel(110, 510, 860, 520, `<div style="display:flex;gap:36px;align-items:center;padding:36px 48px 24px">${avatar(180, ...Object.values({ s: PEOPLE.nila.skin, h: "#1E1713", t: PEOPLE.nila.top }), true)}<div><div style="font-size:54px;font-weight:800;line-height:1.25">নীলা</div><div style="display:flex;align-items:center;gap:12px;font-size:34px;font-weight:600;color:#4B5B55">জাবির শিক্ষার্থী</div></div></div>
      <div style="padding:0 48px">${[["building-2", "হল", "প্রীতিলতা হল"], ["graduation-cap", "বিভাগ", "বাংলা"], ["users", "ব্যাচ", "৫১"]].map(([i, a, b]) => `<div style="display:flex;align-items:center;gap:24px;padding:15px 0 9px;border-top:2px solid #D9E1E0;font-size:40px;font-weight:600">${icon(i, 46, "#C2185B")}<span style="color:#4B5B55;padding-top:6px">${a}</span><span style="margin-left:auto;font-weight:750;padding-top:6px">${b}</span></div>`).join("")}</div>`, "transform:rotate(-1deg)") +
      strip("কেনার আগে একবার প্রোফাইলটা দেখে নিন"),
    caption: `অনলাইনে কিনতে গিয়ে প্রথম ভয়টা কী? "মানুষটা কে?" 🤔

কেনাবেচা JU-তে বিক্রেতার প্রোফাইল খুললেই দেখা যায়:
🏠 কোন হল
🎓 কোন বিভাগ
👥 কোন ব্যাচ
🛍️ আর কী কী বিক্রি করছেন

হয়তো দেখলেন, আপনার পাশের ব্লকেরই কেউ!`,
    ask: "আপনার হল কোনটা? দেখি কোন হল থেকে সবচেয়ে বেশি মানুষ আছে 👀",
  },
  {
    key: "see-then-pay", group: "buy", pill: "কোনো অগ্রিম নয়", one: "আগে দেখুন,", two: "তারপর টাকা দিন।",
    scene: art('<ellipse cx="540" cy="1052" rx="430" ry="44" fill="#08563A"/>') + stand("mitu", 300, 1056, 0.96) + stand("tanvir", 790, 1056, 0.96) +
      at(412, 724, `<div class="card" style="width:256px;transform:rotate(-2deg)">${picture("headphones.svg", 226)}</div>${tag("৳৭০০", 46, "position:absolute;right:-26px;top:-34px;transform:rotate(4deg)")}`) + at(110, 484, `<div class="bub" style="font-size:38px">একটু দেখি?</div>`) + at(720, 484, `<div class="bub me" style="font-size:38px">অবশ্যই!</div>`) +
      strip("অ্যাপে কোনো টাকা লেনদেন নেই, দেখা হয় ক্যাম্পাসেই"),
    caption: `"আগে বিকাশ করুন, তারপর পাঠাচ্ছি।"
এই কথাটা শুনলেই বুকটা কেঁপে ওঠে, তাই না? 😬

কেনাবেচা JU-তে অ্যাপের ভেতর কোনো টাকা লেনদেনই নেই।
1️⃣ জিনিস পছন্দ করুন
2️⃣ বিক্রেতার সাথে চ্যাট করুন
3️⃣ ক্যাম্পাসে দেখা করে জিনিসটা হাতে নিয়ে দেখুন
4️⃣ ভালো লাগলে তবেই টাকা দিন

না দেখে কাউকে অগ্রিম টাকা পাঠাবেন না।`,
    ask: "অগ্রিম টাকা দিয়ে কখনো ধরা খেয়েছেন? কমেন্টে বলুন, অন্যরা সাবধান হোক 👇",
  },
  {
    key: "pickup-delivery", group: "buy", pill: "পিকআপ নাকি ডেলিভারি", one: "নিজে আনবেন,", two: "নাকি পৌঁছে দেবে?",
    scene: [["map-pin", "পিকআপ", "ক্যাম্পাসে দেখা করে<br>নিজে নিয়ে নিন", "শহীদ মিনার", 60, -1.2], ["bike", "ডেলিভারি", "বিক্রেতা আপনার<br>হলে পৌঁছে দেবেন", "হলের গেট", 556, 1.2]].map(([i, a, b, c, x, r]) => panel(x, 510, 464, 530, `<div style="padding:44px 30px;text-align:center"><div style="width:180px;height:180px;margin:0 auto 26px;border-radius:50%;background:#D3E8D4;display:grid;place-items:center">${icon(i, 104, "#0A6B43", 1.6)}</div><div style="font-size:56px;font-weight:800;line-height:1.25">${a}</div><div style="font-size:35px;font-weight:600;color:#4B5B55;line-height:1.35;padding:6px 0 20px">${b}</div>${chip(c, true, "font-size:32px")}</div>`, `transform:rotate(${r}deg)`)).join("") +
      strip("কোনটা চলবে, প্রতিটি জিনিসের পাতায় লেখা থাকে"),
    caption: `কেউ বলে "এসে নিয়ে যান", কেউ বলে "পৌঁছে দেবো"। আগে থেকে জানা থাকলে ভালো হয় না? 🤝

কেনাবেচা JU-তে প্রতিটি জিনিসের পাতায় লেখা থাকে:
📍 পিকআপ: কোথায় দেখা করতে হবে
🛵 ডেলিভারি: বিক্রেতা পৌঁছে দেবেন
অথবা দুটোই।

সময় আর খরচের কথা চ্যাটেই ঠিক করে নিন।`,
    ask: "আপনি কোন দলে? হেঁটে গিয়ে আনা 🚶 নাকি রুমে বসে পাওয়া 🛏️",
  },
  {
    key: "ask-ai", group: "buy", pill: "শপিং সহকারী", one: "খুঁজতে আলসেমি?", two: "শুধু জিজ্ঞেস করুন।",
    scene: bubble(500, "২০০ টাকার মধ্যে কী আছে?", { me: true, x: 70 }) +
      at(70, 636, `<div style="width:92px;height:92px;border-radius:28px;background:#0F211A;display:grid;place-items:center">${icon("sparkles", 52, "#FFD21F")}</div>`) + `<div class="a bub" style="left:184px;top:636px;font-size:42px;max-width:760px">এই কয়েকটা পেলাম:</div>` +
      [["bangles", "চুড়ি", "৳৭০"], ["socks", "মোজা", "৳১০০"], ["crochet", "চুলের ক্লিপ", "৳১৫০"]].map(([what, name, price], i) => card(184 + i * 282, 760, { what, name, price, width: 262, paper: i + 1, tagSize: 42 })).join("") +
      strip("যা সত্যিই বিক্রি হচ্ছে, সহকারী শুধু তা-ই দেখায়", 1106),
    caption: `"ভাই, ২০০ টাকার মধ্যে কী পাওয়া যাবে?"
বন্ধুকে না, এবার আমাদের সহকারীকে জিজ্ঞেস করুন। 🤖

কেনাবেচা JU-র নিচের "জিজ্ঞাসা" বোতামে চাপ দিয়ে নিজের ভাষায় লিখুন:
💬 "২০০ টাকার মধ্যে কী আছে?"
💬 "ক্যাম্পাসে কারা খাবার বিক্রি করেন?"
💬 "একটা পুরোনো সাইকেল লাগবে"

বানিয়ে কিছু বলে না, যা সত্যিই বিক্রি হচ্ছে শুধু তা-ই দেখায়।`,
    ask: "আপনি হলে প্রথমে কী জিজ্ঞেস করতেন?",
  },
  {
    key: "no-account", group: "buy", pill: "ঘুরে দেখা সবার জন্য", one: "অ্যাকাউন্ট নেই?", two: "তবু ঘুরে দেখুন।",
    scene: panel(60, 500, 960, 560, `<div style="height:84px;background:#E6ECED;border-radius:34px 34px 0 0;display:flex;align-items:center;gap:14px;padding:0 30px">${["#FF8F6B", "#FFD21F", "#5FAE8B"].map((c) => `<i style="width:24px;height:24px;border-radius:50%;background:${c}"></i>`).join("")}<div style="margin-left:18px;flex:1;background:#fff;border-radius:22px;font-size:31px;font-weight:650;padding:11px 26px 5px">kenabechaju.com</div></div>
      <div style="padding:44px 44px">${[["search", "সব জিনিস খুঁজুন, দাম দেখুন"], ["store", "দোকানগুলো ঘুরে আসুন"], ["newspaper", "দোকানের পোস্ট পড়ুন"]].map(([i, w]) => `<div style="display:flex;align-items:center;gap:26px;padding:20px 0;font-size:43px;font-weight:700"><i class="tile" style="width:84px;height:84px;background:#D3E8D4">${icon(i, 46, "#0A6B43")}</i><span style="padding-top:8px">${w}</span><span style="margin-left:auto">${icon("check", 52, "#0A6B43", 3)}</span></div>`).join("")}</div>`) +
      strip("অ্যাকাউন্ট লাগে শুধু মেসেজ দিতে আর বিক্রি করতে"),
    caption: `আগে সাইন আপ, তারপর ইমেইল, তারপর কোড... শুধু একটু দেখতে চেয়েছিলাম ভাই! 😵‍💫

কেনাবেচা JU-তে ঘুরে দেখতে অ্যাকাউন্টই লাগে না।
✅ জিনিস খুঁজুন, দাম দেখুন
✅ ক্যাম্পাসের দোকানগুলো ঘুরে আসুন
✅ দোকানের পোস্ট পড়ুন

কিছু পছন্দ হলে, বিক্রেতাকে মেসেজ দেওয়ার সময় অ্যাকাউন্ট খুলে নিলেই হলো।`,
    ask: "এখনই একবার ঢুঁ মেরে বলুন, প্রথমে কী চোখে পড়লো?",
  },
];
