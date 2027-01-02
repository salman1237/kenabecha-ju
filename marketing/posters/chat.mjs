import { art, at, bubble, icon, panel, picture, row, strip, tag } from "./kit.mjs";

const wave = (x, n, color, seed = 1) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * 17}" y="${-(14 + Math.abs(Math.sin(i * 1.7 + seed) * 34))}" width="9" height="${2 * (14 + Math.abs(Math.sin(i * 1.7 + seed) * 34))}" rx="4.500" fill="${color}"/>`).join("");
const voice = (y, me, time, seed) => `<div class="a bub ${me ? "me" : ""}" style="top:${y}px;${me ? "right:70px" : "left:70px"};padding:24px 34px;display:flex;align-items:center;gap:26px;width:700px"><span style="flex:none;width:92px;height:92px;border-radius:50%;background:${me ? "#0F211A" : "#C2185B"};display:grid;place-items:center"><svg viewBox="0 0 24 24" width="44" height="44" fill="#fff"><path d="M8 5v14l11-7z"/></svg></span><svg width="430" height="100" viewBox="0 -50 430 100">${wave(0, 25, me ? "#8A6A00" : "#F29BBB", seed)}${wave(0, me ? 9 : 14, me ? "#0F211A" : "#C2185B", seed)}</svg><span style="font-size:34px;font-weight:700;padding-top:6px">${time}</span></div>`;

export default [
  {
    key: "live-chat", group: "chat", pill: "সরাসরি চ্যাট", one: "প্রশ্ন আছে?", two: "এখনই জিজ্ঞেস করুন।",
    scene: bubble(486, "এটা কি এখনো আছে?", { me: true, x: 70 }) + bubble(604, "হ্যাঁ, আছে। ছবি দিচ্ছি", { x: 70 }) +
      at(70, 722, `<div style="background:#fff;border-radius:34px;padding:16px;width:330px;box-shadow:0 14px 24px -12px #0006">${picture("necklace", 298, 1)}</div>`) + bubble(800, "দারুণ! ৪টায় টিএসসিতে?", { me: true, x: 70, width: 560 }) + at(790, 912, `<div style="display:flex;gap:10px;align-items:center;font-size:32px">${icon("check-check", 42, "#7DB8F0", 2.400)}<span style="padding-top:6px">দেখেছে</span></div>`) +
      at(440, 985, `<div class="bub" style="display:flex;gap:14px;padding:30px 34px">${[1, 0.6, 0.3].map((op) => `<i style="width:20px;height:20px;border-radius:50%;background:#1B4F8A;opacity:${op}"></i>`).join("")}</div>`) + strip("ছবি পাঠান, দেখা করার সময় ঠিক করুন", 1100),
    caption: `কমেন্টে "Price?", ইনবক্সে "Seen", তারপর নীরবতা। 🙂

কেনাবেচা JU-তে প্রতিটি জিনিসের পাতা থেকেই বিক্রেতার সাথে সরাসরি চ্যাট:
📸 ছবি পাঠানো যায়
✍️ কে লিখছেন, দেখা যায়
👀 মেসেজ দেখেছেন কি না, জানা যায়

কোন জিনিস নিয়ে কথা হচ্ছে সেটা চ্যাটের ওপরেই থাকে, তাই "কোনটার কথা বলছেন?" প্রশ্নটাও আর আসে না।`,
    ask: "সবচেয়ে বেশি দিন কার \"Seen\" হয়ে বসে ছিলেন? 😭",
  },
  {
    key: "voice-message", group: "chat", pill: "ভয়েস মেসেজ", one: "টাইপে আলসেমি?", two: "মুখেই বলুন।",
    scene: voice(510, false, "০:১২", 1) + voice(700, true, "০:০৮", 2.6) + at(447, 880, `<div style="width:186px;height:186px;border-radius:50%;background:#C2185B;display:grid;place-items:center;box-shadow:0 0 0 22px #C2185B55,0 24px 40px -14px #0009">${icon("mic", 104, "#fff", 1.800)}</div>`) + strip("একটা মেসেজে ৩ মিনিট পর্যন্ত", 1108),
    caption: `"জিনিসটা একটু বুঝিয়ে বলতে পারবেন?"
এখন টাইপ করবেন ৮ লাইন, নাকি বলবেন ১০ সেকেন্ডে? 🎙️

কেনাবেচা JU-র চ্যাটে ভয়েস মেসেজ আছে:
🎤 মাইকে চাপ দিন, বলুন, পাঠান
⏱️ একবারে ৩ মিনিট পর্যন্ত
🎧 হেঁটে যেতে যেতেও শুনে নিন

রাস্তা চেনানোর জন্য এর চেয়ে ভালো কিছু নেই!`,
    ask: "আপনি কোনটা? টাইপ টিম ⌨️ নাকি ভয়েস টিম 🎤",
  },
  {
    key: "reply-to", group: "chat", pill: "মেসেজ ধরে রিপ্লাই", one: "কোনটার উত্তর?", two: "আর গুলিয়ে যাবে না।",
    scene: bubble(500, "দাম কি একটু কমানো যাবে?", { x: 70 }) + bubble(620, "আর ডেলিভারি আছে?", { x: 70 }) +
      `<div class="a bub me" style="right:70px;top:770px;width:640px;padding:22px 26px 16px"><div style="border-left:8px solid #C2185B;background:#FFF0B8;border-radius:12px;padding:14px 20px 8px;font-size:33px;color:#5A4A00">আর ডেলিভারি আছে?</div><div style="font-size:44px;padding-top:16px">হ্যাঁ, হলের গেট পর্যন্ত।</div></div>` +
      art('<path d="M96 800q-40 90 60 116h96" fill="none" stroke="#FFD21F" stroke-width="10" stroke-linecap="round"/><path d="M226 884l30 32-30 32" fill="none" stroke="#FFD21F" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>') + strip("মেসেজটা ডানে টানুন, ব্যস"),
    caption: `ক্রেতা একসাথে ৫টা প্রশ্ন করলেন। আপনি লিখলেন "হ্যাঁ"।
এখন প্রশ্ন হলো, কোনটার উত্তর হ্যাঁ? 🤯

কেনাবেচা JU-র চ্যাটে যেকোনো মেসেজ ডানে টেনে ধরুন, সেই মেসেজের ঠিক নিচে উত্তর দিন। কম্পিউটারে মেসেজের পাশের বোতামে চাপ দিলেই হয়।

দুজনেই বুঝবেন, কোন কথার কোন উত্তর।`,
    ask: "এক শব্দে উত্তর দেওয়া বন্ধুটাকে মেনশন করুন 😤",
  },
  {
    key: "report", group: "chat", pill: "সবার নিরাপত্তায়", one: "সন্দেহ হচ্ছে?", two: "রিপোর্ট করুন।",
    scene: panel(90, 490, 900, 570, `<div style="display:flex;align-items:center;gap:22px;padding:34px 42px 20px;font-size:46px;font-weight:800">${icon("flag", 56, "#B93A0E", 2.100)}<span style="padding-top:8px">কী সমস্যা?</span></div>${[["স্ক্যাম বা প্রতারণা", 1], ["নকল জিনিস"], ["আপত্তিকর কিছু"], ["হয়রানি"]].map(([w, on]) => `<div style="display:flex;align-items:center;gap:26px;margin:0 42px;padding:22px 0 16px;border-top:2px solid #D9E1E0;font-size:42px;font-weight:650"><i style="width:48px;height:48px;border-radius:50%;border:${on ? "14px solid #C2185B" : "4px solid #7B8C86"}"></i><span style="padding-top:6px">${w}</span></div>`).join("")}`) + strip("আমাদের টিম প্রতিটি রিপোর্ট দেখে"),
    caption: `ছবি একরকম, জিনিস আরেকরকম? দেখা করার আগেই টাকা চাইছে? আপত্তিকর কিছু চোখে পড়লো? 🚩

চুপ করে থাকবেন না। কেনাবেচা JU-তে জিনিস, দোকান বা মানুষ, যেকোনো কিছুর পাতা থেকেই রিপোর্ট করা যায়। কারণটা বেছে নিন, চাইলে দুই লাইন লিখে দিন।

আমাদের টিম দেখে ব্যবস্থা নেয়। আপনার একটা রিপোর্ট হয়তো আরেকজনকে বাঁচিয়ে দেবে।`,
    ask: "অনলাইনে প্রতারণা চেনার আপনার সেরা কৌশলটা কী? সবাইকে জানান 👇",
  },
  {
    key: "block", group: "chat", pill: "আপনার চ্যাট, আপনার নিয়ম", one: "বিরক্ত করছে?", two: "ব্লক করে দিন।",
    scene: `<div style="opacity:.55">${bubble(490, "হ্যালো", { x: 70 })}${bubble(604, "রিপ্লাই দেন না কেন?", { x: 70 })}${bubble(718, "হ্যালো???", { x: 70 })}</div>` + at(660, 540, `<div style="width:300px;height:300px;border-radius:50%;background:#B93A0E;display:grid;place-items:center;box-shadow:0 30px 50px -18px #000a">${icon("ban", 180, "#fff", 1.800)}</div>`) +
      panel(70, 880, 940, 170, `<div style="display:flex;align-items:center;gap:28px;padding:42px 40px">${icon("shield-check", 84, "#0A6B43", 1.800)}<div style="padding-top:6px;font-size:40px;font-weight:700;line-height:1.3">তিনি আর আপনাকে লিখতে পারবেন না</div></div>`) + strip("কাউকে জানানো হয় না, পরে খুলেও দিতে পারবেন"),
    caption: `জিনিস বিক্রি করতে এসেছেন, জবাবদিহি করতে না। 🙅‍♀️

কেউ বারবার অকারণে মেসেজ দিলে কেনাবেচা JU-তে তাঁকে ব্লক করে দিন:
🚫 কোনো জিনিস নিয়েই আর আপনাকে লিখতে পারবেন না
🤐 তাঁকে জানানো হবে না
🔓 মন বদলালে সেটিংস থেকে খুলে দিতে পারবেন

চ্যাট বা প্রোফাইল, দুই জায়গা থেকেই করা যায়।`,
    ask: "এই পোস্টটা এমন একজনকে পাঠান, যার এটা জানা দরকার 💙",
  },
  {
    key: "safe-meeting", group: "chat", pill: "দেখা করার আগে", one: "৪টা কথা", two: "মনে রাখুন।",
    scene: [["sun", "দিনের বেলায় দেখা করুন", "আলো থাকলে জিনিসও ভালো দেখা যায়"], ["map-pin", "লোকজন আছে এমন জায়গায়", "টিএসসি, লাইব্রেরি, হলের গেট"], ["search-check", "আগে জিনিস দেখে নিন", "চালিয়ে দেখুন, ছবির সাথে মেলান"], ["wallet", "তারপর টাকা দিন", "না দেখে কোনো অগ্রিম নয়"]].map(([i, a, b], n) => row(64, 484 + n * 152, i, a, b, { size: 46 })).join("") + strip("বন্ধুকে সাথে নিলে আরও ভালো", 1104),
    caption: `কেনাবেচা আনন্দের হোক, টেনশনের না। দেখা করতে যাওয়ার আগে ৪টা কথা: 📝

☀️ দিনের বেলায় দেখা করুন
📍 লোকজন আছে এমন জায়গা বেছে নিন, যেমন টিএসসি, লাইব্রেরি বা হলের গেট
🔎 জিনিসটা হাতে নিয়ে ভালো করে দেখুন
💵 সব ঠিক থাকলে তবেই টাকা দিন

আর একজন বন্ধুকে সাথে নিতে পারলে তো কথাই নেই।`,
    ask: "ক্যাম্পাসে দেখা করার জন্য আপনার মতে সবচেয়ে ভালো জায়গা কোনটা?",
  },
];
