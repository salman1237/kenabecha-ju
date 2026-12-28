"use client";

import { Color } from "@tiptap/extension-color";
import { FontFamily } from "@tiptap/extension-font-family";
import { Placeholder } from "@tiptap/extension-placeholder";
import { TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Bold, Check, ChevronDown, Italic, Palette, Type, Underline } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toggle } from "@/components/ui/toggle";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/**
 * What the toolbar makes has to pass `sanitize_post_html` on the server, or it would be gone after saving. The
 * colours are also in `lib/postText.tsx` and `globals.css`, where each has a shade for the dark.
 */
const FONTS = [
  ["normal", null],
  ["serif", "Georgia, 'Times New Roman', serif"],
  ["mono", "'Courier New', ui-monospace, monospace"],
  ["rounded", "'Comic Sans MS', 'Comic Sans', cursive"],
] as const;
const COLOURS = [
  ["normal", null, "var(--ink)"],
  ["green", "#059669", "var(--leaf)"],
  ["red", "#dc2626", "var(--brick)"],
  ["blue", "#2563eb", "var(--sky)"],
  ["amber", "#d97706", "var(--amber)"],
  ["violet", "#7c3aed", "var(--plum)"],
] as const;

/** Where the text of a post is written. It gives back HTML with only these few styles in it. */
export function PostEditor({
  value,
  onChange,
  label,
  error,
}: {
  /** The text to start with. Later changes come from here, not from outside. */
  value: string;
  onChange: (html: string) => void;
  label: string;
  /** The id of the error below, when there is one. */
  error?: string;
}) {
  const { t } = useLanguage();
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        listKeymap: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
        strike: false,
      }),
      TextStyle,
      Color,
      FontFamily,
      Placeholder.configure({ placeholder: t.posts.textExample }),
    ],
    content: value,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class: "post-editor min-h-36 px-4 pt-3.5 pb-3 leading-relaxed outline-none [&_p+p]:mt-3",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  const now = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor && {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        underline: editor.isActive("underline"),
        font: FONTS.find(([, css]) => css && editor.isActive("textStyle", { fontFamily: css }))?.[0] ?? "normal",
        colour: COLOURS.find(([, hex]) => hex && editor.isActive("textStyle", { color: hex }))?.[0] ?? "normal",
      },
  });

  // Nothing is reported before the first change, so until then the text is plain.
  const state = now ?? { bold: false, italic: false, underline: false, font: "normal" as const, colour: "normal" as const };

  if (!editor) return <div className="shimmer h-[204px] rounded-lg" aria-busy="true" />;

  const run = () => editor.chain().focus();
  const words = t.posts.editor;
  const menu = (icon: React.ReactNode, text: string, items: React.ReactNode) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="sm" className="px-3" />}>
        {icon}
        <span className="max-md:sr-only">{text}</span>
        <ChevronDown className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">{items}</DropdownMenuContent>
    </DropdownMenu>
  );
  const chosen = <Check className="ml-auto text-leaf" aria-hidden="true" />;

  return (
    <div
      className={cn(
        "rounded-lg border-[1.5px] border-ctl bg-surface transition-[border-color] duration-150 focus-within:border-transparent focus-within:outline-3 focus-within:outline-offset-1 focus-within:outline-sky hover:border-ink",
        error && "border-2 border-brick",
      )}
    >
      <div role="group" aria-label={words.tools} className="flex flex-wrap items-center gap-0.5 border-b border-line p-1.5">
        <Toggle pressed={state.bold} onPressedChange={() => run().toggleBold().run()} aria-label={words.bold}>
          <Bold aria-hidden="true" />
        </Toggle>
        <Toggle pressed={state.italic} onPressedChange={() => run().toggleItalic().run()} aria-label={words.italic}>
          <Italic aria-hidden="true" />
        </Toggle>
        <Toggle
          pressed={state.underline}
          onPressedChange={() => run().toggleUnderline().run()}
          aria-label={words.underline}
        >
          <Underline aria-hidden="true" />
        </Toggle>
        <span className="mx-1.5 h-7 w-px bg-line" aria-hidden="true" />
        {menu(
          <Type aria-hidden="true" />,
          state.font === "normal" ? words.font : words[state.font],
          FONTS.map(([key, css]) => (
            <DropdownMenuItem
              key={key}
              style={{ fontFamily: css ?? undefined }}
              onClick={() => (css ? run().setFontFamily(css) : run().unsetFontFamily()).run()}
            >
              {words[key]}
              {state.font === key && chosen}
            </DropdownMenuItem>
          )),
        )}
        {menu(
          <Palette aria-hidden="true" style={{ color: COLOURS.find(([key]) => key === state.colour)?.[2] }} />,
          state.colour === "normal" ? words.colour : words[state.colour],
          COLOURS.map(([key, hex, shade]) => (
            <DropdownMenuItem key={key} onClick={() => (hex ? run().setColor(hex) : run().unsetColor()).run()}>
              <span className="size-[18px] rounded-full" style={{ background: shade }} aria-hidden="true" />
              {words[key]}
              {state.colour === key && chosen}
            </DropdownMenuItem>
          )),
        )}
      </div>
      <EditorContent editor={editor} aria-describedby={error} />
    </div>
  );
}
