"use client";

import { ImagePlus, Send } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { FieldError } from "@/components/ui/FormField";
import { useLanguage } from "@/context/LanguageContext";
import { translateApiError } from "@/lib/i18n/errors";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** The line to write in, with a photo and answers that are ready to use. What was typed stays until it is sent. */
export function Composer({
  quick,
  onSend,
  onPhoto,
  onTyping,
  onStopped,
}: {
  quick: string[];
  onSend: (text: string) => Promise<void>;
  onPhoto: (file: File, text: string) => Promise<void>;
  onTyping: () => void;
  onStopped: () => void;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"text" | "photo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);

  const run = async (kind: "text" | "photo", work: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    onStopped();
    try {
      await work();
      setText("");
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };
  const send = () => {
    if (text.trim() && !busy) run("text", () => onSend(text.trim()));
    field.current?.focus();
  };
  const photo = (file: File) =>
    TYPES.includes(file.type) && file.size <= MAX_BYTES
      ? run("photo", () => onPhoto(file, text.trim()))
      : setError(t.listingForm.photoWrong.replace("{name}", file.name));

  return (
    <div className="pb-[env(safe-area-inset-bottom,0px)]">
      <div
        role="group"
        aria-label={t.inbox.quick}
        className="flex gap-2 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] md:px-5"
      >
        {quick.map((words) => (
          <Chip
            key={words}
            onClick={() => {
              setText(words);
              field.current?.focus();
            }}
          >
            {words}
          </Chip>
        ))}
      </div>
      <div className="px-3 empty:hidden md:px-5">
        <FieldError id="message-error">{error}</FieldError>
      </div>
      <form
        className="flex items-end gap-2 px-3 pt-2 pb-3.5 md:px-5 md:pb-[18px]"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mb-[3px]"
          aria-label={t.inbox.attach}
          title={t.inbox.attach}
          loading={busy === "photo"}
          disabled={!!busy}
          onClick={() => files.current?.click()}
        >
          {busy !== "photo" && <ImagePlus className="size-[23px]" aria-hidden="true" />}
        </Button>
        <input
          ref={files}
          type="file"
          accept={TYPES.join()}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) photo(file);
          }}
        />
        <textarea
          ref={field}
          rows={1}
          value={text}
          maxLength={4000}
          aria-label={t.inbox.messagePlaceholder}
          aria-describedby={error ? "message-error" : undefined}
          placeholder={t.inbox.messagePlaceholder}
          onChange={(e) => {
            setText(e.target.value);
            onTyping();
          }}
          onBlur={onStopped}
          onKeyDown={(e) => {
            // Enter also picks a word while one is being composed, as Bangla keyboards do. That is not "send".
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          className="field-sizing-content max-h-40 min-h-[52px] min-w-0 flex-1 resize-none rounded-[26px] border-[1.5px] border-ctl bg-surface px-5 pt-[14px] pb-[10px] leading-[1.5] transition-[border-color] duration-150 hover:border-ink focus:border-transparent focus:outline-3 focus:outline-offset-1 focus:outline-sky"
        />
        <Button
          type="submit"
          size="icon"
          className="size-[52px] rounded-full"
          aria-label={t.inbox.send}
          loading={busy === "text"}
          disabled={!text.trim() || !!busy}
        >
          {busy !== "text" && <Send className="size-[21px]" aria-hidden="true" />}
        </Button>
      </form>
    </div>
  );
}
