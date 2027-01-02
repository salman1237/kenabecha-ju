// What the posters are, in the order of the days: two after each other never share a colour. Those with a day or an
// occasion wait for it. The captions are in Bangla only, because that is how the page writes.
import app from "./app.mjs";
import buy from "./buy.mjs";
import category from "./category.mjs";
import chat from "./chat.mjs";
import more from "./more.mjs";
import sell from "./sell.mjs";
import shop from "./shop.mjs";

const ORDER = `id-fixed free-shop under-100 see-then-pay voice-message three-steps cosmetics push questions budget shop-link
  good-photos live-chat jewellery every-device who-sells what-do-you-want not-lost give-free safe-meeting cake-food ask-ai
  new-shop-news honest-words two-languages handmade save shop-team reply-to fashion mark-sold google-login pickup-delivery
  sizes-prices milestone block books restock follow-shop rate-seller dark-mode gift-ideas no-account shop-posts report
  coins-notes your-idea ju-day falgun eid boishakh new-semester leaving-hall`.split(/\s+/);
const LINKS = "📱 অ্যাপ: https://kenabechaju.com/app\n🌐 ওয়েবসাইট: https://kenabechaju.com";
const TAGS = "#KenaBechaJU #জাহাঙ্গীরনগর_বিশ্ববিদ্যালয়";

const all = new Map([...buy, ...sell, ...shop, ...chat, ...app, ...category, ...more].map((p) => [p.key, p]));
const lost = [...all.keys()].filter((key) => !ORDER.includes(key));
if (lost.length || ORDER.some((key) => !all.has(key))) throw new Error(`not in the order, or not drawn: ${lost} ${ORDER.filter((key) => !all.has(key))}`);
export const POSTERS = ORDER.map((key) => all.get(key)).map((p) => ({ ...p, caption: `${p.caption}\n\n${LINKS}\n\n${p.ask}\n\n${TAGS}${p.tags ? ` ${p.tags}` : ""}` }));
// One after another: the page would look like one long poster.
POSTERS.filter((p) => !p.day && !p.when).forEach((p, i, days) => { if (i && p.group === days[i - 1].group) throw new Error(`${days[i - 1].key} and ${p.key} have the same colour`); });
