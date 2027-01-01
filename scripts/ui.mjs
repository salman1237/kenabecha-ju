// The design rules of docs/Design.md that a machine can check, in a real browser: phone and desktop,
// light and dark, English and Bangla. A redesigned page is done when it is green here.
//   npm run ui                                 every page, as an overview
//   npm run ui -- /listings /listings/:listing only these
//   npm run ui -- --dev /listings              against your running `npm run up`, without a build
// Pictures are saved in runs/ui/ to compare with the approved design.
import { ANDROID } from "./lib/browser.mjs";
import { ROUTES, visit, visitorOf } from "./lib/pages.mjs";
import { stop } from "./lib/run.mjs";
import { CHECK, DEV, fill, finish, start } from "./lib/site.mjs";

const named = process.argv.slice(2).filter((a) => a !== "--dev");
const site = process.argv.includes("--dev") ? DEV : CHECK;
const unknown = named.filter((route) => !ROUTES.includes(route));
if (unknown.length) stop(`no page ${unknown.join(", ")}`, "pages are written the way scripts/lib/pages.mjs lists them", `one of ${ROUTES.join("  ")}`);
const routes = named.length ? named : ROUTES;

/** Runs inside the page. Every element that breaks a rule, as [rule, what]. */
function look() {
  const found = [];
  const css = getComputedStyle;
  const name = (e) => `<${e.tagName.toLowerCase()}> "${(e.innerText || e.ariaLabel || e.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
  // An exception is written in the markup, where a reviewer sees it: data-ui-ok="tap".
  const allowed = (e, rule) => e.closest(`[data-ui-ok~="${rule}"]`);
  const brush = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const known = new Map();
  /** Any CSS colour, oklch included, as [red, green, blue, alpha]. */
  const colour = (value) => {
    if (!known.has(value)) {
      brush.clearRect(0, 0, 1, 1);
      brush.fillStyle = value;
      brush.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data;
      known.set(value, [r, g, b, a / 255]);
    }
    return known.get(value);
  };
  const over = (top, below) => below.map((c, i) => top[i] * top[3] + c * (1 - top[3]));
  /** What is painted behind an element, or null where a picture or gradient makes it unknowable. */
  const behind = (e) => {
    const layers = [];
    for (let p = e; p; p = p.parentElement) {
      // Shapes such as the price tag are painted by a ::before that fills the element.
      const shape = css(p, "::before");
      const shaped = shape.content !== "none" && shape.position === "absolute" && parseFloat(shape.width) >= 0.8 * p.offsetWidth;
      for (const paint of shaped ? [shape, css(p)] : [css(p)]) {
        if (paint.backgroundImage !== "none") return null;
        const layer = colour(paint.backgroundColor);
        if (layer[3]) layers.push(layer);
        if (layer[3] === 1) return layers.reduceRight((below, top) => over(top, below), [255, 255, 255]);
      }
    }
    return layers.reduceRight((below, top) => over(top, below), [255, 255, 255]);
  };
  const light = (c) => {
    const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const seen = (e) => {
    for (let p = e, solid = 1; p; p = p.parentElement) if ((solid *= +css(p).opacity) < 0.05) return false;
    return css(e).visibility === "visible" && e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().height > 1;
  };

  // Not innerWidth: a phone zooms out until a page that is too wide fits, and innerWidth grows with it.
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (wide > 1) found.push(["sideways scroll", `${wide} px`]);
  for (const e of document.body.querySelectorAll("*")) {
    if (e.closest("svg, [aria-hidden=true], nextjs-portal") || !seen(e)) continue;
    const style = css(e);
    const box = e.getBoundingClientRect();
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) {
      const size = parseFloat(style.fontSize);
      if (size < 13) found.push(["text under 13 px", `${name(e)} ${size} px`]);
      if (!/^["']?anek[ _]bangla/i.test(style.fontFamily) && !e.closest("code, pre")) found.push(["font is not Anek Bangla", `${name(e)} ${style.fontFamily.split(",")[0]}`]);
      if (/^\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f]*$/u.test(e.textContent.trim())) found.push(["emoji as an icon", name(e)]);
      if (e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(style.overflowX) && style.textOverflow !== "ellipsis") found.push(["text cut off", name(e)]);
      const back = behind(e);
      if (back && !allowed(e, "contrast") && !e.matches(":disabled, :disabled *")) {
        const [a, b] = [light(over(colour(style.color), back)), light(back)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const large = size >= 24 || (size >= 18.6 && +style.fontWeight >= 700);
        if (ratio < (large ? 3 : 4.5)) found.push([`contrast under ${large ? 3 : 4.5}`, `${name(e)} ${ratio.toFixed(2)}`]);
      }
    }
    const hidden = /^(checkbox|radio|range|hidden|file)$/.test(e.type);
    if (((e.matches("a, button, input, select, textarea, [role=button], [role=combobox]") && !hidden) || (e.matches("label") && e.querySelector("input"))) && style.display !== "inline" && !allowed(e, "tap")) {
      // A small control may have a larger invisible touch area in ::after.
      const area = css(e, "::after");
      const extra = area.content !== "none" && area.position === "absolute";
      const width = Math.max(box.width, extra ? parseFloat(area.width) || 0 : 0);
      const height = Math.max(box.height, extra ? parseFloat(area.height) || 0 : 0);
      // A word may be narrow; an icon may not.
      if (height < 43.5 || (width < 43.5 && !(e.matches("a") && e.innerText.trim()))) found.push(["touch area under 44 px", `${name(e)} ${Math.round(width)} × ${Math.round(height)}`]);
    }
    if (e.tagName === "IMG" && e.complete && !e.naturalWidth) found.push(["broken picture", e.getAttribute("src")]);
  }
  return found;
}

/** route -> rule -> what -> screens */
const results = new Map(routes.map((route) => [route, new Map()]));
const add = (route, screen, [rule, what]) => {
  const rules = results.get(route);
  if (!rules.has(rule)) rules.set(rule, new Map());
  rules.get(rule).set(what, [...(rules.get(rule).get(what) ?? []), screen]);
};
async function inspect() {
  const world = await fill(site);
  const jobs = routes.flatMap((route) => {
    // The bar that offers the phone app is only there for Android. The home page stands for all that have it.
    const agent = route === "/" ? ANDROID : undefined;
    return [
      { route, who: visitorOf(route), width: 1440, agent },
      { route, who: visitorOf(route), width: 1440, dark: true, locale: "bn", agent },
    ];
  });
  const broken = await visit(site, world, jobs, async (page, job) => {
    for (const width of [1440, 390]) {
      await page.resize(width);
      await page.settle();
      const screen = `${width} ${job.dark ? "dark bn" : "light en"}`;
      for (const finding of await page.evaluate(`(${look})()`)) add(job.route, screen, finding);
      await page.picture(`runs/ui/${job.route.replace(/[/:]+/g, "-").slice(1) || "home"}-${width}-${job.dark ? "dark" : "light"}.png`);
    }
    await page.resize(1440);
    return [];
  });
  for (const { job, found } of broken) add(job.route, "", ["does not open", found[0]]);
  // Without JavaScript or before it starts, everything has to be there already.
  await Promise.all(
    routes.filter((route) => visitorOf(route) === "visitor").map(async (route) => {
      const html = await (await fetch(site.web + route.replace(/:(\w+)/g, (_, id) => world.ids[id]))).text();
      const hidden = html.match(/style="[^"]*opacity:0[;"]/g)?.length;
      if (hidden) add(route, "", ["invisible until JavaScript runs", `${hidden} parts`]);
    }),
  );
}

if (site === CHECK) await start();
const error = await inspect().then(() => null, (e) => e);
if (site === CHECK) await finish();
if (error) stop(`the pages could not be checked\n${error.message}`, "they need the site and its sample content", site === DEV ? "is your site running? npm run up" : "npm run e2e shows the same journey step by step");

const examples = routes.length > 6 ? 1 : 6;
let red = 0;
for (const [route, rules] of results) {
  console.log(`${rules.size ? "FAIL" : "ok  "}  ${route}`);
  if (rules.size) red++;
  for (const [rule, all] of rules) {
    console.log(`        ${rule}: ${all.size}`);
    for (const [what, screens] of [...all].slice(0, examples)) console.log(`          ${what}${screens[0] ? `  (${screens.join(", ")})` : ""}`);
  }
}
console.log(red ? `\n${red} of ${routes.length} pages break docs/Design.md. Pictures: runs/ui/` : `\n${routes.length} pages follow docs/Design.md. Pictures: runs/ui/ - now compare them with the approved design.`);
process.exit(red ? 1 : 0);
