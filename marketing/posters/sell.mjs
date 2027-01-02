import { art, at, card, chip, icon, panel, picture, row, stand, strip, tag, thing } from "./kit.mjs";

const star = (size, on = true) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${on ? "#FFD21F" : "#E6ECED"}" stroke="${on ? "#E3A800" : "#B4C2BF"}" stroke-width="1.2" stroke-linejoin="round"><path d="M12 2.500l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.900z"/></svg>`;

export default [
  {
    key: "three-steps", group: "sell", pill: "বিক্রি করা কত সহজ", one: "৩ ধাপেই", two: "বিক্রির পোস্ট।",
    scene: [["camera", "ছবি তুলুন", "সর্বোচ্চ ৮টা"], ["tag", "দাম লিখুন", "ফিক্সড, দরদাম নাকি ফ্রি"], ["send", "পোস্ট করুন", "সাথে সাথেই সবাই দেখবে"]].map(([i, a, b], n) => panel(60 + n * 40, 490 + n * 196, 880, 172, `<div style="display:flex;align-items:center;gap:34px;padding:30px 38px"><span class="num" style="width:110px;height:110px;font-size:66px">${"১২৩"[n]}</span><div style="padding-top:6px"><div style="font-size:50px;font-weight:800">${a}</div><div style="font-size:34px;color:#4B5B55">${b}</div></div><span style="margin-left:auto">${icon(i, 76, "#C2185B", 1.7)}</span></div>`)).join("") +
      strip("পুরোনো হোক বা নতুন, সব কিছুই দেওয়া যায়", 1098),
    caption: `বিক্রি করবেন ভাবছেন, কিন্তু পোস্ট লেখার আলসেমিতে আর হচ্ছে না? 😴

কেনাবেচা JU-তে কাজ মাত্র ৩টা:
1️⃣ ফোনে ছবি তুলুন (সর্বোচ্চ ৮টা)
2️⃣ দাম লিখুন। ফিক্সড, দরদাম চলবে, নাকি ফ্রি, সেটাও বলে দিন
3️⃣ পোস্ট করুন

চা ঠান্ডা হওয়ার আগেই জিনিস অনলাইনে। ☕`,
    ask: "আপনার রুমে এখনই বিক্রি করা যায়, এমন কয়টা জিনিস আছে?",
  },
  {
    key: "give-free", group: "sell", pill: "যার দরকার, তাকে দিন", one: "আর লাগছে না?", two: "ফ্রিতে দিয়ে দিন।",
    scene: art('<ellipse cx="540" cy="1040" rx="400" ry="42" fill="#9B1048"/>') + at(330, 610, thing("box", 430)) + at(270, 520, thing("book", 190, "transform:rotate(-12deg)")) + at(460, 486, thing("lamp", 190)) + at(640, 528, thing("notes", 180, "transform:rotate(12deg)")) +
      at(650, 800, tag("ফ্রি", 96, "transform:rotate(-5deg)")) + strip("দাম নয়, শুধু “ফ্রি” বেছে নিন"),
    caption: `গত বছরের শিট, বাড়তি ল্যাম্প, পড়া শেষ হওয়া বই... বিক্রি করতে ইচ্ছে করে না, আবার ফেলতেও মায়া লাগে। 🥹

কেনাবেচা JU-তে দামের জায়গায় "ফ্রি" বেছে নিন। যার দরকার সে নিজেই মেসেজ দেবে।
আপনার রুমও হালকা, আরেকজনের কাজও হলো। 💚`,
    ask: "এমন কিছু আছে, যেটা আপনি কাউকে এমনিই দিয়ে দিতে চান?",
  },
  {
    key: "good-photos", group: "sell", pill: "বিক্রেতার টিপস", one: "ছবি ভালো হলে", two: "মেসেজও আসে।",
    scene: `<div class="a" style="left:60px;top:500px;width:430px"><div class="card" style="filter:brightness(.5) saturate(.6);transform:rotate(-2deg)">${picture("shoes", 400, 4)}</div><div style="display:flex;justify-content:center;margin-top:20px">${icon("circle-x", 70, "#fff", 2.2)}</div></div>` +
      `<div class="a" style="left:590px;top:500px;width:430px"><div class="card" style="transform:rotate(1.500deg)">${picture("shoes", 400, 3)}</div><div style="display:flex;justify-content:center;margin-top:20px">${icon("circle-check", 70, "#FFD21F", 2.2)}</div></div>` +
      at(470, 660, `<div style="width:140px;height:140px;border-radius:50%;background:#FFD21F;display:grid;place-items:center;box-shadow:0 14px 24px -10px #0007">${icon("sun", 88, "#0F211A", 1.9)}</div>`) + strip("দিনের আলো, পরিষ্কার পেছন, চার দিক থেকে ছবি"),
    caption: `একই জুতা, দুইটা ছবি। কোনটায় মেসেজ দেবেন? 👟

ভালো ছবির জন্য দামি ফোন লাগে না, লাগে ৪টা অভ্যাস:
☀️ জানালার পাশে, দিনের আলোতে তুলুন
🧹 পেছনে যেন অগোছালো বিছানা না থাকে
🔄 সামনে, পেছনে, পাশে, কয়েক দিক থেকে তুলুন
🔍 দাগ বা ভাঙা থাকলে সেটারও একটা ছবি দিন

কেনাবেচা JU-তে একটা জিনিসে ৮টা পর্যন্ত ছবি দেওয়া যায়। কাজে লাগান!`,
    ask: "পোস্টটা সেভ করে রাখুন, আর যে বন্ধু ঝাপসা ছবি দেয় তাকে মেনশন করুন 😆",
  },
  {
    key: "honest-words", group: "sell", pill: "বিক্রেতার টিপস", one: "যেমন আছে,", two: "তেমনই লিখুন।",
    scene: panel(60, 490, 450, 420, `<div style="padding:36px">${icon("circle-x", 64, "#B93A0E", 2.2)}<div style="font-size:46px;font-weight:800;padding:18px 0 8px">সাইকেল বিক্রি</div><div style="font-size:37px;color:#4B5B55;line-height:1.4">ভালো কন্ডিশন। দাম ইনবক্সে।</div></div>`, "transform:rotate(-1.500deg);opacity:.9") +
      panel(440, 600, 580, 460, `<div style="padding:36px 40px">${icon("circle-check", 64, "#0A6B43", 2.2)}<div style="font-size:48px;font-weight:800;padding:14px 0 6px">সাইকেল, ২ বছর চালানো</div><div style="font-size:38px;color:#4B5B55;line-height:1.42">ব্রেক নতুন, পেছনের চাকায় হালকা মরিচা। লক ফ্রি।</div><div style="margin-top:20px">${tag("৳৪,৫০০", 56)}</div></div>`, "transform:rotate(1deg)") +
      strip("কম প্রশ্ন, কম সময়, কম ভুল বোঝাবুঝি"),
    caption: `"কন্ডিশন কেমন ভাই?"
"কতদিন চালানো?"
"কোনো সমস্যা আছে?"
একই প্রশ্নের উত্তর ১৫ বার দিতে ভালো লাগে? 🙃

শুরুতেই লিখে দিন:
✍️ কত দিন ব্যবহার করেছেন
🔧 কোথায় কী সমস্যা
🎁 সাথে কী দিচ্ছেন
💰 দাম কত

খুঁতটা আগে বললে দেখা করার সময় কেউ মন খারাপ করে ফেরে না।`,
    ask: "কেনার আগে আপনি সবার আগে কোন প্রশ্নটা করেন?",
  },
  {
    key: "mark-sold", group: "sell", pill: "আপনার পোস্ট, আপনার হাতে", one: "বিক্রি হয়ে গেছে?", two: "এক চাপে জানান।",
    scene: card(80, 530, { what: "table.svg", name: "পড়ার টেবিল", sub: "অবস্থা: ভালো", width: 430, turn: -2, more: `<div class="a" style="left:34px;top:140px;transform:rotate(-12deg);background:#0A6B43;color:#fff;font-size:50px;font-weight:800;padding:20px 30px 10px;border-radius:14px;white-space:nowrap">বিক্রি হয়েছে</div>` }) +
      panel(560, 560, 460, 440, [["circle-check", "বিক্রি হয়েছে", "#0A6B43", 1], ["pause", "কিছুদিন বন্ধ রাখুন", "#1B62A5"], ["pencil", "দাম বা ছবি বদলান", "#0F211A"], ["package-x", "স্টক শেষ", "#B93A0E"]].map(([i, w, c, on]) => `<div style="display:flex;align-items:center;gap:22px;padding:28px 30px 22px;font-size:39px;font-weight:700;${on ? "background:#D3E8D4;border-radius:34px 34px 0 0" : "border-top:2px solid #D9E1E0"}">${icon(i, 50, c, 2.1)}<span style="padding-top:8px">${w}</span></div>`).join(""), "transform:rotate(1.200deg)") +
      strip("“ভাই, এখনো আছে?” মেসেজ থেকে মুক্তি"),
    caption: `জিনিস বিক্রি হয়েছে তিন দিন আগে, মেসেজ আসছে আজও:
"ভাই, এখনো আছে?" 😮‍💨

কেনাবেচা JU-তে এক চাপে বলে দিন "বিক্রি হয়েছে", পোস্টটা আর কারো সামনে আসবে না।
⏸️ পরীক্ষা চলছে? কিছুদিন বন্ধ রাখুন
✏️ দাম কমাবেন? যখন খুশি বদলান
📦 আপাতত নেই? "স্টক শেষ" করে দিন`,
    ask: "বিক্রি হয়ে যাওয়ার কত দিন পর পর্যন্ত মেসেজ পেয়েছেন? 😂",
  },
  {
    key: "rate-seller", group: "sell", pill: "কেনা শেষে ৫ সেকেন্ড", one: "ভালো লেগেছে?", two: "রেটিং দিন।",
    scene: panel(100, 530, 880, 470, `<div style="text-align:center;padding:48px 40px"><div style="font-size:44px;font-weight:700">কেনাকাটা কেমন হলো?</div><div style="display:flex;justify-content:center;gap:14px;padding:26px 0 30px">${Array.from({ length: 5 }, () => star(122)).join("")}</div><div style="text-align:left;background:#F2F5F6;border-radius:24px;padding:28px 34px 20px;font-size:40px;line-height:1.4">সময়মতো এসেছেন, জিনিসও ছবির মতোই। ধন্যবাদ!</div></div>`) + strip("আপনার একটা রেটিং, পরের জনের ভরসা"),
    caption: `যার কাছ থেকে কিনলেন, তিনি সময়মতো এলেন, জিনিসও ঠিক ছবির মতোই। দারুণ না? ⭐

কেনাবেচা JU-তে তাঁকে একটা রেটিং দিন, সাথে দুই লাইন লিখে দিন। এতে:
💪 ভালো বিক্রেতা উৎসাহ পান
👀 পরের ক্রেতা বুঝতে পারেন কার ওপর ভরসা করা যায়

বিক্রেতাকে মেসেজ দিয়ে কেনার পর, জিনিসটা "বিক্রি হয়েছে" হলেই রেটিং দেওয়া যায়।`,
    ask: "ক্যাম্পাসে কার কাছ থেকে কিনে সবচেয়ে খুশি হয়েছেন? তাঁকে মেনশন করুন 💚",
  },
];
