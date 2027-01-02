import { art, at, avatar, card, chip, icon, panel, PEOPLE, picture, stand, strip, tag, thing } from "./kit.mjs";

const face = (who, size) => avatar(size, PEOPLE[who].skin ?? "#B9794F", PEOPLE[who].hair ?? "#1E1713", PEOPLE[who].top, PEOPLE[who].woman);
/** A small shop front with an awning. */
const front = (x, y, s, name, c = "#C2185B") => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="20" y="120" width="460" height="330" rx="10" fill="#FFF3D6"/><rect x="50" y="200" width="200" height="160" rx="8" fill="#7CC4DA"/><rect x="290" y="200" width="150" height="250" rx="8" fill="#B4783A"/><circle cx="314" cy="330" r="9" fill="#FFD21F"/><rect x="40" y="360" width="220" height="22" rx="6" fill="#B4783A"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${i * 71.4} 60h71.400v84a35.700 35.700 0 0 1-71.400 0z" fill="${i % 2 ? "#fff" : c}"/>`).join("")}<rect x="0" y="0" width="500" height="76" rx="14" fill="#16302A"/><text x="250" y="55" text-anchor="middle" font-family="Anek Bangla" font-weight="800" font-size="46" fill="#FFD21F">${name}</text></g>`;

export default [
  {
    key: "free-shop", group: "shop", pill: "জাবির ছোট ব্যবসার জন্য", one: "নিজের দোকান,", two: "খুলুন ফ্রিতেই।",
    scene: art('<ellipse cx="540" cy="1046" rx="460" ry="40" fill="#1D4A37"/>' + front(290, 500, 1.18, "আপনার দোকান")) + stand("mitu", 190, 1052, 0.9, { wave: true }) + at(700, 480, "") + at(210, 840, "") + strip("নাম, লোগো, জিনিস, ব্যস। ভাড়া লাগে না"),
    caption: `কেক বানান? গয়না, টি-শার্ট, নাকি হাতে আঁকা কার্ড? 🎂💍👕
তাহলে আপনার একটা দোকান দরকার। আর সেটার জন্য ভাড়া, ওয়েবসাইট বা টাকা, কিছুই লাগে না।

কেনাবেচা JU-তে দোকান খুললে পাবেন:
🏪 নিজের নাম আর লোগোসহ আলাদা পাতা
🔗 শেয়ার করার মতো নিজের লিংক
💬 সব ক্রেতার মেসেজ এক জায়গায়

সম্পূর্ণ ফ্রি। 💚`,
    ask: "আপনার দোকানের নাম কী হবে? কমেন্টে লিখে ফেলুন 👇",
    tags: "#StudentBusiness",
  },
  {
    key: "shop-link", group: "shop", pill: "নিজের লিংক", one: "একটা লিংকেই", two: "পুরো দোকান।",
    scene: at(60, 500, `<div style="display:flex;align-items:center;gap:20px;background:#fff;color:#0F211A;border-radius:30px;padding:30px 36px 22px;font-size:42px;font-weight:700;width:960px;box-shadow:0 24px 40px -18px #000a">${icon("link", 52, "#C2185B", 2.2)}<span style="padding-top:6px">kenabechaju.com/shops/<span style="color:#C2185B">rongtuli</span></span></div>`) +
      [["p-tote.webp", "টোট ব্যাগ", "৳৩৫০"], ["p-mug.webp", "মগ", "৳২৮০"], ["p-stickers.webp", "স্টিকার", "৳১২০"]].map(([what, name, price], i) => card(60 + i * 327, 690, { what, name, price, turn: [-1.5, 1, 1.800][i] })).join("") +
      strip("ফেসবুক বায়ো, ভিজিটিং কার্ড, সবখানে দিন", 1106),
    caption: `"আপু, আর কী কী আছে?"
প্রতিবার ২০টা ছবি পাঠাতে পাঠাতে হাত ব্যথা? 😩

কেনাবেচা JU-তে আপনার দোকানের নিজের একটা লিংক থাকে। একটাই লিংক পাঠান, সব জিনিস দাম সহ দেখা যাবে।
📌 ফেসবুক পেজের বায়োতে দিন
📌 হোয়াটসঅ্যাপে পাঠান
📌 প্যাকেটের গায়ে লিখে দিন

দোকানের নাম বদলালেও পুরোনো লিংক কাজ করে।

(ছবির "রংতুলি" দোকানটা শুধু উদাহরণ।)`,
    ask: "আপনার দোকান আছে? লিংকটা কমেন্টে দিয়ে যান, সবাই দেখুক 👇",
  },
  {
    key: "shop-team", group: "shop", pill: "একা না, টিম নিয়ে", one: "বন্ধুরা মিলে", two: "এক দোকান।",
    scene: art('<ellipse cx="540" cy="1048" rx="450" ry="42" fill="#1D4A37"/>') + stand("rafi", 220, 1050, 1) + stand("nila", 540, 1050, 1.04, { wave: true }) + stand("tanvir", 860, 1050, 1) +
      [["ছবি তোলে", 120, 484], ["মেসেজ দেখে", 420, 470], ["পৌঁছে দেয়", 760, 484]].map(([w, x, y]) => at(x, y, chip(w, x === 420, "font-size:34px"))).join("") + strip("ইমেইল দিয়ে ডাকুন, সবাই মিলে দোকান চালান"),
    caption: `একজন বানায়, একজন ছবি তোলে, একজন মেসেজের উত্তর দেয়। তাহলে পাসওয়ার্ড কেন একজনেরটা সবাই জানবে? 🤫

কেনাবেচা JU-তে দোকানে বন্ধুদের টিমে নিন:
👥 ইমেইল দিয়ে আমন্ত্রণ পাঠান
🛍️ সবাই জিনিস তুলতে ও বদলাতে পারবে
💬 ক্রেতার মেসেজ টিমের সবাই দেখবে, যে ফ্রি সে উত্তর দেবে

যার যার নিজের অ্যাকাউন্ট, কিন্তু দোকান একটাই।`,
    ask: "কার সাথে দোকান খুলতে চান? তাকে এখনই মেনশন করুন 🤝",
  },
  {
    key: "sizes-prices", group: "shop", pill: "দোকানের সুবিধা", one: "S, M নাকি XL?", two: "দামও আলাদা।",
    scene: card(70, 530, { what: "shirtBlue", name: "পোলো শার্ট", sub: "সাইজ বেছে নিন", width: 440, turn: -2, paper: 3 }) +
      panel(560, 560, 460, 444, `<div style="padding:30px 32px">${[["S", "৳৩০০"], ["M", "৳৩২০"], ["L", "৳৩৪০", 1], ["XL", "৳৩৬০"]].map(([a, b, on]) => `<div style="display:flex;align-items:center;margin-bottom:16px;padding:20px 26px 12px;border-radius:20px;font-size:46px;font-weight:800;${on ? "background:#FFD21F" : "box-shadow:inset 0 0 0 3px #D9E1E0"}"><span>${a}</span><span style="margin-left:auto">${b}</span></div>`).join("")}</div>`, "transform:rotate(1deg)") +
      strip("কেকের ওজন, বক্সের সাইজ, আচারের স্বাদ, সব কিছুতেই"),
    caption: `১ পাউন্ড কেক এক দাম, ২ পাউন্ড আরেক দাম। ৪টা আলাদা পোস্ট দেবেন? একদম না! 🙅

কেনাবেচা JU-র দোকানে একটা জিনিসেই দিয়ে দিন:
👕 সাইজ: S, M, L, XL
🎂 ওজন: ১ পাউন্ড, ২ পাউন্ড
🫙 স্বাদ: ঝাল, মিষ্টি

প্রতিটার আলাদা দাম। ক্রেতা বেছে নিলেই ঠিক দামটা দেখতে পাবেন।`,
    ask: "আপনার দোকানের কোন জিনিসটার সবচেয়ে বেশি সাইজ বা স্বাদ আছে?",
  },
  {
    key: "follow-shop", group: "shop", pill: "পছন্দের দোকান", one: "ফলো করুন,", two: "আগে জানুন।",
    scene: panel(90, 500, 900, 290, `<div style="display:flex;align-items:center;gap:34px;padding:48px 44px"><div style="width:180px;height:180px;border-radius:40px;background:url(img/p-logo.webp) center/cover;flex:none"></div><div style="flex:1"><div style="font-size:56px;font-weight:800">রংতুলি</div><div style="font-size:34px;color:#4B5B55">হাতে আঁকা জিনিসপত্র</div></div><div class="btn" style="background:#0A6B43">${icon("check", 46, "#fff", 2.600)}<span style="padding-top:6px">ফলো করছেন</span></div></div>`) +
      panel(180, 850, 810, 190, `<div style="display:flex;gap:26px;align-items:center;padding:38px 34px"><div style="flex:none;width:106px;height:106px;border-radius:28px;background:#C2185B;display:grid;place-items:center">${icon("bell-ring", 60, "#fff")}</div><div style="padding-top:6px"><div style="font-size:42px;font-weight:750">রংতুলির নতুন পোস্ট</div><div style="font-size:35px;color:#4B5B55">শীতের ডায়েরি এসে গেছে!</div></div></div>`, "transform:rotate(1.200deg)") + strip("দোকান পোস্ট দিলেই ফোনে খবর চলে আসে"),
    caption: `পছন্দের দোকানে নতুন কালেকশন এলো, আর আপনি জানলেন সব শেষ হওয়ার পর। 💔

কেনাবেচা JU-তে দোকানের পাতায় গিয়ে "ফলো করুন" চাপ দিন। দোকান নতুন পোস্ট দিলেই আপনার কাছে নোটিফিকেশন যাবে। 🔔

এতে দোকানেরও লাভ: বোঝা যায়, কতজন অপেক্ষায় আছেন।

(ছবির "রংতুলি" দোকানটা শুধু উদাহরণ।)`,
    ask: "ক্যাম্পাসের কোন দোকানটা সবার ফলো করা উচিত? নাম বলে যান 👇",
  },
  {
    key: "shop-posts", group: "shop", pill: "দোকানের পোস্ট", one: "নতুন কালেকশন?", two: "পোস্টে জানান।",
    scene: panel(150, 486, 780, 580, `<div style="display:flex;align-items:center;gap:22px;padding:26px 32px 18px"><div style="width:84px;height:84px;border-radius:22px;background:url(img/p-logo.webp) center/cover"></div><div style="padding-top:6px"><div style="font-size:36px;font-weight:750">রংতুলি</div><div style="font-size:27px;color:#4B5B55">আজ</div></div></div><div style="height:270px;margin:0 32px;border-radius:20px;background:url(img/p-cover.webp) center/cover"></div><div style="padding:20px 34px 0"><div style="font-size:42px;font-weight:800">ক্যাম্পাস কালেকশন এসে গেছে!</div><div style="display:flex;gap:16px;margin-top:10px">${["বুকমার্ক ৳৬০", "কার্ড ৳৫০", "মগ ৳২৮০"].map((w) => `<span style="background:#FFF0B8;border-radius:14px;font-size:30px;font-weight:700;padding:10px 18px 4px">${w}</span>`).join("")}</div></div>`, "transform:rotate(-1deg)") + strip("ছবি, লেখা আর জিনিসের লিংক, সব এক পোস্টে"),
    caption: `শুধু জিনিস তুললেই হয় না, গল্পটাও বলতে হয়। 📖

কেনাবেচা JU-তে দোকান থেকে পোস্ট দিতে পারবেন:
🎉 নতুন কালেকশন এলে
⏰ অর্ডারের শেষ তারিখ জানাতে
🧵 কীভাবে বানান, সেই গল্প বলতে

ছবির সাথে দোকানের জিনিসও জুড়ে দেওয়া যায়, চাপ দিলেই দাম। আমাদের টিম দেখে নেওয়ার পর পোস্টটা সবার সামনে আসে, আর ফলোয়াররা নোটিফিকেশন পান।

(ছবির "রংতুলি" দোকানটা শুধু উদাহরণ।)`,
    ask: "দোকানদাররা, আপনার পরের পোস্টটা কী নিয়ে হবে?",
  },
  {
    key: "new-shop-news", group: "shop", pill: "নতুন দোকানের উপহার", one: "দোকান খুলবেন,", two: "জানবে সবাই।",
    scene: art('<g fill="none" stroke="#FFD21F" stroke-width="9" stroke-linecap="round" opacity=".9"><path d="M420 660q70 90 0 190M486 610q120 140 0 290M552 566q170 190 0 376"/></g>') + at(120, 610, icon("megaphone", 290, "#fff", 1.5)) +
      [500, 690, 880].map((y, i) => panel(650 - (i === 1 ? 0 : 30), y, 390, 160, `<div style="display:flex;gap:18px;align-items:center;padding:30px 24px"><div style="flex:none;width:88px;height:88px;border-radius:24px;background:${["#C2185B", "#0F7F50", "#1B62A5"][i]};display:grid;place-items:center">${icon("store", 50, "#fff")}</div><div style="padding-top:6px"><div style="font-size:33px;font-weight:750">নতুন শপ!</div><div style="font-size:29px;color:#4B5B55">ঘুরে দেখুন</div></div></div>`, `transform:rotate(${[-1.5, 1, -1][i]}deg)`)).join("") + strip("প্রথম দিনেই শূন্য থেকে শুরু করতে হয় না"),
    caption: `নতুন পেজ খুললেন, প্রথম লাইকটা নিজের, দ্বিতীয়টা আম্মুর। 😅

কেনাবেচা JU-তে দোকান খুললে ব্যাপারটা আলাদা। খোলার আধা ঘণ্টা পর সবার কাছে একটা নোটিফিকেশন যায়: "নতুন শপ!" 📣 (রাতে খুললে খবর যায় সকালে।)

তাই খুলেই এই আধা ঘণ্টায় লোগো আর কয়েকটা জিনিস তুলে ফেলুন। অতিথি আসছে!`,
    ask: "যার দোকান খোলা উচিত কিন্তু এখনো খোলেনি, তাকে মেনশন করুন 😏",
  },
  {
    key: "not-lost", group: "shop", pill: "গ্রুপ বনাম দোকান", one: "পোস্ট হারায়,", two: "দোকান হারায় না।",
    scene: panel(60, 500, 450, 560, `<div style="padding:30px 30px;text-align:center;font-size:42px;font-weight:800">গ্রুপের পোস্ট</div><div style="padding:0 30px;position:relative">${[1, 0.6, 0.32, 0.14].map((op) => `<div style="opacity:${op};background:#E6ECED;border-radius:18px;height:92px;margin-bottom:16px;display:flex;gap:16px;align-items:center;padding:0 20px"><i style="width:54px;height:54px;border-radius:50%;background:#B4C2BF"></i><i style="flex:1;height:18px;border-radius:9px;background:#B4C2BF"></i></div>`).join("")}</div>`, "transform:rotate(-1.200deg)") +
      panel(566, 500, 454, 560, `<div style="padding:30px 30px 20px;text-align:center;font-size:42px;font-weight:800;color:#0A6B43">আপনার দোকান</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:0 30px">${["bangles", "earring", "ring", "necklace"].map((w, i) => picture(w, 189, i)).join("")}</div>`, "transform:rotate(1.200deg)") + strip("৩ দিন পরেও, ৩ মাস পরেও, একই লিংকে"),
    caption: `সকালে গ্রুপে পোস্ট দিলেন। দুপুরে সেটার ওপর আরও ৪০টা পোস্ট। রাতে আপনি নিজেই খুঁজে পাচ্ছেন না। 🫠

গ্রুপে পোস্ট দিন, সমস্যা নেই। তবে সাথে একটা ঠিকানাও দিন:
✅ সব জিনিস সাজানো, দামসহ
✅ সার্চ আর ক্যাটাগরি দিয়ে খুঁজে পাওয়া যায়
✅ আজ, কাল, পরের মাসে, একই লিংক

গ্রুপ হলো মাইক, দোকান হলো ঠিকানা। 🏪`,
    ask: "গ্রুপে আপনার পোস্ট কয় ঘণ্টা টিকে থাকে? ⏳",
  },
];
