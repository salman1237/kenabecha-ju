"use client";

import { ImagePlus, Mic, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useRecorder } from "@/components/chat/useRecorder";
import { useClock } from "@/components/chat/VoiceNote";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { FieldError } from "@/components/ui/FormField";
import { useLanguage } from "@/context/LanguageContext";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** The line to write in, with a voice message, a photo and answers that are ready to use. What was typed stays until it is sent. */
export function Composer({
  quick,
  answering,
  above,
  onStopAnswering,
  onSend,
  onPhoto,
  onVoice,
  onTyping,
  onStopped,
}: {
  quick: string[];
  /** The message that is answered. Choosing one puts the cursor into the line. */
  answering?: string;
  above?: React.ReactNode;
  onStopAnswering: () => void;
  onSend: (text: string) => Promise<void>;
  onPhoto: (file: File, text: string) => Promise<void>;
  onVoice: (recording: Blob, seconds: number) => Promise<void>;
  onTyping: () => void;
  onStopped: () => void;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"text" | "photo" | "voice" | null>(null);
  const voice = useRecorder();
  const clock = useClock();
  const speaking = voice.state === "recording" || voice.state === "ready";
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (answering) field.current?.focus();
  }, [answering]);

  const run = async (kind: "text" | "photo" | "voice", work: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    onStopped();
    try {
      await work();
      if (kind !== "voice") setText("");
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
  const sendVoice = () =>
    run("voice", async () => {
      const { blob, seconds } = await voice.finish();
      await onVoice(blob, seconds);
      voice.discard();
    });
  const photo = (file: File) =>
    TYPES.includes(file.type) && file.size <= MAX_BYTES
      ? run("photo", () => onPhoto(file, text.trim()))
      : setError(t.listingForm.photoWrong.replace("{name}", file.name));

  return (
    <div className="pb-[env(safe-area-inset-bottom,0px)]">
      <div
        role="group"
        aria-label={t.inbox.quick}
        hidden={speaking}
        className="flex gap-2 overflow-x-auto [&[hidden]]:hidden px-3 py-1.5 [scrollbar-width:none] md:px-5"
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
      {above}
      <div className="px-3 empty:hidden md:px-5">
        <FieldError id="message-error">
          {error ?? (voice.problem && (voice.problem === "denied" ? t.inbox.voiceDenied : t.inbox.voiceImpossible))}
        </FieldError>
      </div>
      {speaking && (
        <div role="group" aria-label={t.inbox.voice} className="flex items-center gap-2 px-3 pt-2 pb-3.5 md:px-5 md:pb-[18px]">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t.inbox.voiceDiscard}
            title={t.inbox.voiceDiscard}
            disabled={!!busy}
            onClick={() => {
              setError(null);
              voice.discard();
            }}
          >
            <Trash2 className="size-[22px] text-brick" aria-hidden="true" />
          </Button>
          <p className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[26px] bg-brick-soft px-5 pt-0.5 font-semibold text-brick">
            <i className={cn("size-3 shrink-0 rounded-full bg-brick", voice.state === "recording" && "animate-blink")} />
            <span className="min-w-0 flex-1 truncate" role="status">
              {voice.state === "recording" ? t.inbox.voiceRecording : t.inbox.voice}
            </span>
            <span className="tabular-nums">{clock(voice.seconds)}</span>
          </p>
          <Button
            type="button"
            size="icon"
            className="size-[52px] rounded-full"
            aria-label={t.inbox.send}
            // The button that was pressed is gone, and the keyboard has to be somewhere.
            autoFocus
            loading={busy === "voice"}
            onClick={sendVoice}
          >
            {busy !== "voice" && <Send className="size-[21px]" aria-hidden="true" />}
          </Button>
        </div>
      )}
      <form
        className={cn("items-end gap-2 px-3 pt-2 pb-3.5 md:px-5 md:pb-[18px]", speaking ? "hidden" : "flex")}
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
            if (e.key === "Escape" && answering) onStopAnswering();
            // Enter also picks a word while one is being composed, as Bangla keyboards do. That is not "send".
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          className="field-sizing-content max-h-40 min-h-[52px] min-w-0 flex-1 resize-none rounded-[26px] border-[1.5px] border-ctl bg-surface px-5 pt-[14px] pb-[10px] leading-[1.5] transition-[border-color] duration-150 hover:border-ink focus:border-transparent focus:outline-3 focus:outline-offset-1 focus:outline-sky"
        />
        {text.trim() || busy === "text" ? (
          <Button
            type="submit"
            size="icon"
            className="size-[52px] rounded-full"
            aria-label={t.inbox.send}
            loading={busy === "text"}
            disabled={!!busy}
          >
            {busy !== "text" && <Send className="size-[21px]" aria-hidden="true" />}
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            className="size-[52px] rounded-full"
            aria-label={t.inbox.voiceRecord}
            title={t.inbox.voiceRecord}
            loading={voice.state === "asking"}
            disabled={!!busy}
            onClick={() => {
              setError(null);
              onStopped();
              voice.start();
            }}
          >
            {voice.state !== "asking" && <Mic className="size-[23px]" aria-hidden="true" />}
          </Button>
        )}
      </form>
    </div>
  );
}
