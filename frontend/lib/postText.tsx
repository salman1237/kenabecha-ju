import { Fragment, type CSSProperties, type ReactNode } from "react";

/**
 * The text of a post is a little HTML, cleaned by the backend when it is saved. It is not handed to the browser as
 * HTML: it is read here, and only what this list knows becomes an element. Everything else stays text. That works on
 * the server too, so a post is readable before JavaScript runs. Keep the list equal to `ALLOWED_TAGS` in
 * `backend/app/services/sanitize.py`.
 */
const TAGS = new Set(["p", "br", "b", "strong", "i", "em", "u", "span"]);
const STYLES: Record<string, keyof CSSProperties> = {
  "font-weight": "fontWeight",
  "font-style": "fontStyle",
  "text-decoration": "textDecoration",
  "font-family": "fontFamily",
  color: "color",
  "background-color": "backgroundColor",
};
/** The colours of the editor, in a shade that can be read on white and in the dark. */
const COLOURS: Record<string, string> = {
  "#059669": "var(--leaf)",
  "#dc2626": "var(--brick)",
  "#2563eb": "var(--sky)",
  "#d97706": "var(--amber)",
  "#7c3aed": "var(--plum)",
};
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decode = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

/** Editors write colours as "#059669" and browsers hand them back as "rgb(5, 150, 105)". */
function readColour(value: string) {
  const rgb = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value);
  const hex = rgb ? `#${rgb.slice(1).map((n) => Number(n).toString(16).padStart(2, "0")).join("")}` : value.toLowerCase();
  return COLOURS[hex] ?? value;
}

function readStyle(attributes: string): CSSProperties | undefined {
  const text = /style="([^"]*)"/i.exec(attributes)?.[1];
  if (!text) return undefined;
  const style: Record<string, string> = {};
  for (const line of decode(text).split(";")) {
    const at = line.indexOf(":");
    const name = STYLES[line.slice(0, at).trim().toLowerCase()];
    const value = line.slice(at + 1).trim();
    if (at > 0 && name && value) style[name] = name === "color" ? readColour(value) : value;
  }
  return style;
}

export function postText(html: string): ReactNode {
  type Open = { tag: string; style?: CSSProperties; children: ReactNode[] };
  const stack: Open[] = [{ tag: "", children: [] }];
  let key = 0;
  const close = () => {
    const { tag: Tag, style, children } = stack.pop()!;
    const Element = Tag as "span";
    stack[stack.length - 1].children.push(
      <Element key={key++} style={style}>
        {children}
      </Element>,
    );
  };
  for (const [, slash, name, attributes, text] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>|([^<]+|<)/gi)) {
    const top = stack[stack.length - 1];
    if (text) top.children.push(<Fragment key={key++}>{decode(text)}</Fragment>);
    const tag = name?.toLowerCase();
    if (!tag || !TAGS.has(tag)) continue;
    if (tag === "br") top.children.push(<br key={key++} />);
    else if (!slash) stack.push({ tag, style: readStyle(attributes), children: [] });
    else if (stack.some((open) => open.tag === tag)) while (stack.length > 1) {
      const last = stack[stack.length - 1].tag;
      close();
      if (last === tag) break;
    }
  }
  while (stack.length > 1) close();
  return stack[0].children;
}

/** The words alone, for a card, a search result or a shared link. */
export const plainPostText = (html: string) =>
  decode(html.replace(/<(?:br|\/p)[^>]*>/gi, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
