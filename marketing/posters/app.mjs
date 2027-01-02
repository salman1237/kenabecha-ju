import { art, at, card, icon, panel, phone, picture, strip, tag, thing } from "./kit.mjs";

const google = '<svg viewBox="0 0 48 48" width="64" height="64"><path fill="#FFC107" d="M43.600 20.100H42V20H24v8h11.300C33.700 32.700 29.200 36 24 36c-6.600 0-12-5.400-12-12s5.400-12 12-12c3.100 0 5.800 1.200 7.900 3l5.700-5.700C34 6.100 29.300 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.300-.1-2.700-.4-3.900z"/><path fill="#FF3D00" d="M6.300 14.700l6.600 4.800C14.700 15.100 19 12 24 12c3.100 0 5.800 1.200 7.900 3l5.700-5.700C34 6.100 29.300 4 24 4 16.300 4 9.700 8.300 6.300 14.700z"/><path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200C29.200 35.100 26.700 36 24 36c-5.200 0-9.600-3.300-11.300-7.900l-6.500 5C9.500 39.600 16.200 44 24 44z"/><path fill="#1976D2" d="M43.600 20.100H42V20H24v8h11.300c-.8 2.200-2.200 4.200-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.1-2.700-.4-3.900z"/></svg>';
const shop = (dark, words) => `<div style="padding:56px 26px 0"><div style="display:flex;align-items:center;gap:12px;font-size:38px;font-weight:800"><img src="logo.svg" width="52"><span style="padding-top:8px">${words[0]}</span></div><div style="margin-top:20px;background:${dark ? "#1D3027" : "#fff"};border-radius:22px;padding:20px 22px 12px;font-size:28px;color:${dark ? "#A9BBB2" : "#4B5B55"}">${words[1]}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:22px">${[["shirt", words[2]], ["earring", words[3]], ["cake", words[4]], ["bag", words[5]]].map(([w, n], i) => `<div style="background:${dark ? "#14231C" : "#fff"};border-radius:20px;padding:10px 10px 8px">${picture(w, 150, i)}<div style="font-size:27px;font-weight:700;padding:10px 4px 0;white-space:nowrap">${n}</div></div>`).join("")}</div></div>`;

export default [
  {
    key: "push", group: "app", pill: "অ্যাপের নোটিফিকেশন", one: "মেসেজ এলো?", two: "ফোনই বলে দেবে।",
    scene: phone(290, 486, 500, 720, `<div style="position:absolute;inset:0;background:#0E2B20"></div><div style="position:relative;text-align:center;color:#fff;padding-top:60px"><div style="font-size:110px;font-weight:700;line-height:1.1">৯:৪১</div><div style="font-size:32px;opacity:.85">ক্লাস চলছে...</div></div>`) +
      [["message-circle", "রাফি মেসেজ দিয়েছেন", "“আজ বিকেলে দেখা যাবে?”", "#C2185B", -1.2], ["bell-ring", "আবার পাওয়া যাচ্ছে", "চকলেট কাপকেক", "#0F7F50", 1], ["store", "নতুন শপ!", "একবার ঘুরে দেখুন", "#1B62A5", -0.800]].map(([i, a, b, c, r], n) => panel(150, 760 + n * 142, 780, 126, `<div style="display:flex;gap:24px;align-items:center;padding:19px 26px"><div style="flex:none;width:88px;height:88px;border-radius:24px;background:${c};display:grid;place-items:center">${icon(i, 50, "#fff")}</div><div style="padding-top:6px"><div style="font-size:36px;font-weight:750;line-height:1.25">${a}</div><div style="font-size:30px;color:#4B5B55;line-height:1.25">${b}</div></div></div>`, `border-radius:28px;transform:rotate(${r}deg)`)).join(""),
    caption: `ক্রেতা মেসেজ দিলেন দুপুরে, আপনি দেখলেন রাতে। ততক্ষণে তিনি আরেকজনের কাছ থেকে কিনে ফেলেছেন। 🤦

কেনাবেচা JU-র Android অ্যাপ থাকলে ফোন নিজেই জানিয়ে দেয়:
💬 কেউ মেসেজ দিলে
📦 যেটার অপেক্ষায় আছেন, সেটা আবার এলে
🏪 ক্যাম্পাসে নতুন দোকান খুললে

ক্লাসে আছেন? সেটিংস থেকে বেছে নিতে পারবেন কোনটা চান, কোনটা চান না।`,
    ask: "দিনে কয়বার ফোন চেক করেন? সত্যিটা বলুন 📱",
  },
  {
    key: "every-device", group: "app", pill: "কোনো কিছু নামাতে হবে না", one: "iPhone? ল্যাপটপ?", two: "সবখানেই চলে।",
    scene: at(110, 500, `<div style="width:780px;height:480px;border-radius:30px;background:#050C09;padding:18px;box-shadow:0 30px 50px -18px #0009"><div style="height:100%;border-radius:16px;background:#F2F5F6;color:#0F211A;overflow:hidden"><div style="display:flex;align-items:center;gap:14px;background:#fff;padding:18px 26px 12px;font-size:34px;font-weight:800"><img src="logo.svg" width="48"><span style="padding-top:6px">কেনাবেচা JU</span><span style="margin-left:auto;background:#C2185B;color:#fff;border-radius:14px;font-size:27px;padding:12px 20px 6px">বিক্রি করুন</span></div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:24px 26px">${["shirt", "ring", "cake", "watch", "bag", "earring", "honey", "book"].map((w, i) => picture(w, 150, i)).join("")}</div></div></div><div style="width:880px;height:34px;margin-left:-50px;border-radius:8px 8px 30px 30px;background:#C6D4D2"></div>`) +
      phone(720, 610, 300, 470, `<div style="padding:46px 16px 0"><div style="display:flex;align-items:center;gap:8px;font-size:26px;font-weight:800"><img src="logo.svg" width="36"><span style="padding-top:5px">কেনাবেচা</span></div><div style="display:grid;gap:12px;margin-top:14px">${picture("cupcake", 130, 1)}${picture("shirtBlue", 130, 3)}</div></div>`, { turn: 4 }) + strip("ব্রাউজারে লিখুন kenabechaju.com"),
    caption: `"অ্যাপ তো Android-এর, আমার তো iPhone!" 🍎
কোনো সমস্যা নেই। কেনাবেচা JU আগে একটা ওয়েবসাইট, পরে একটা অ্যাপ।

📱 iPhone: Safari-তে খুলুন
💻 ল্যাপটপ: যেকোনো ব্রাউজারে
🤖 Android: অ্যাপ নামান, অথবা ব্রাউজারেই চালান

একই অ্যাকাউন্ট, একই চ্যাট, সবখানে। কিছু ইনস্টল না করেই শুরু করতে পারেন।`,
    ask: "আপনি কোনটা দিয়ে ব্যবহার করবেন? 🍎 💻 নাকি 🤖",
  },
  {
    key: "two-languages", group: "app", pill: "দুই ভাষাতেই", one: "বাংলা নাকি", two: "English?",
    scene: phone(90, 500, 430, 640, shop(false, ["কেনাবেচা", "কী খুঁজছেন?", "টি-শার্ট", "কানের দুল", "কেক", "ব্যাগ"]), { turn: -3 }) + phone(560, 500, 430, 640, shop(false, ["KenaBecha", "Search items", "T-shirt", "Earrings", "Cake", "Bag"]), { turn: 3 }) +
      at(450, 740, `<div style="width:180px;height:180px;border-radius:50%;background:#FFD21F;display:grid;place-items:center;box-shadow:0 20px 34px -12px #0008">${icon("languages", 100, "#0F211A", 1.800)}</div>`) + at(0, 1130, "") + `<div class="a" style="left:0;right:0;bottom:134px;height:0"></div>`,
    caption: `"Out of stock" পড়তে ভালো লাগে, নাকি "স্টক শেষ"? যেটাই হোক, দুটোই আছে। 🇧🇩

কেনাবেচা JU পুরোটাই দুই ভাষায়: বোতাম, নোটিফিকেশন, সাহায্য, সব।
🌐 ওয়েবসাইটে ওপরে "বাংলা / English" বোতাম
📱 অ্যাপে অ্যাকাউন্ট থেকে ভাষা বদলান

যখন খুশি বদলানো যায়, এক চাপে।`,
    ask: "আপনার ফোনের ভাষা কোনটা? বাংলা 🇧🇩 নাকি English 🔤",
  },
  {
    key: "dark-mode", group: "app", pill: "চোখের আরাম", one: "রাত জাগা দল,", two: "ডার্ক মোড আছে।",
    look: { bg: "#0B1B2B", deep: "#16304A", soft: "#C5D6E6" },
    scene: art(`${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 397) % 1080}" cy="${470 + ((i * 211) % 520)}" r="${2 + (i % 3)}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`).join("")}`) + at(740, 440, thing("moon", 190)) + phone(330, 490, 430, 720, shop(true, ["কেনাবেচা", "কী খুঁজছেন?", "টি-শার্ট", "কানের দুল", "কেক", "ব্যাগ"]), { turn: -3, dark: true }) +
      at(70, 690, `<div style="font-size:42px;font-weight:700;width:230px;line-height:1.35">ঘুমন্ত রুমমেটও খুশি</div>`) + at(820, 790, `<div style="font-size:42px;font-weight:700;width:220px;line-height:1.35">চোখও কম ক্লান্ত</div>`),
    caption: `রাত ২টা। রুমমেট ঘুমাচ্ছে। আপনি স্ক্রল করছেন, আর স্ক্রিনের আলোয় পুরো রুম দিন হয়ে গেছে। 🔦

কেনাবেচা JU-তে ডার্ক মোড আছে:
🌙 ওয়েবসাইটে ওপরের চাঁদের চিহ্নে চাপ দিন
📱 অ্যাপে অ্যাকাউন্ট থেকে রঙ বেছে নিন

রুমমেটের ঘুম আর আপনার চোখ, দুটোই বাঁচলো। 😌`,
    ask: "আপনার রুমে সবচেয়ে বেশি রাত জাগে কে? মেনশন করুন 🦉",
  },
  {
    key: "google-login", group: "app", pill: "এক চাপে ঢুকুন", one: "পাসওয়ার্ড মনে নেই?", two: "দরকারও নেই।",
    scene: panel(130, 500, 820, 430, `<div style="padding:44px 50px;text-align:center"><img src="logo.svg" width="120"><div style="font-size:48px;font-weight:800;padding:10px 0 26px">স্বাগতম!</div><div style="display:flex;align-items:center;justify-content:center;gap:24px;border:4px solid #7B8C86;border-radius:24px;padding:24px 20px 18px;font-size:44px;font-weight:700">${google}<span style="padding-top:8px">গুগল দিয়ে চালিয়ে যান</span></div></div>`) +
      [["shopping-bag", "কেনা আর চ্যাট", "সাথে সাথেই শুরু"], ["tag", "বিক্রি করতে চাইলে", "শুধু হল, বিভাগ, ব্যাচ দিন"]].map(([i, a, b], n) => at(n ? 560 : 60, 966, `<div style="display:flex;gap:20px;align-items:center;width:460px"><i class="tile" style="background:var(--deep);color:#FFD21F">${icon(i, 50)}</i><div style="padding-top:6px"><div style="font-size:39px;font-weight:750">${a}</div><div style="font-size:30px;color:var(--soft)">${b}</div></div></div>`)).join("") + strip("একবার ঢুকলে নিজে লগআউট না করা পর্যন্ত থাকবেন", 1100, "font-size:36px"),
    caption: `"Forgot password?" বোতামটা আপনার সবচেয়ে কাছের বন্ধু? 🔑

কেনাবেচা JU-তে গুগল দিয়ে এক চাপে ঢুকে পড়ুন। নতুন পাসওয়ার্ড বানাতে হবে না, মনেও রাখতে হবে না।
🛍️ কেনা আর চ্যাট করা যায় সাথে সাথেই
🏷️ কিছু বিক্রি করতে চাইলে শুধু হল, বিভাগ আর ব্যাচ দিলেই হলো

আর হ্যাঁ, বারবার লগইনও করতে হবে না।`,
    ask: "আপনার কয়টা আলাদা পাসওয়ার্ড? নাকি সবখানে একটাই? 🤭",
  },
];
