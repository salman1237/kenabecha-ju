"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "@/context/LanguageContext";
import { cn, mediaUrl } from "@/lib/utils";

/** Two voices at once are none. */
let speaking: HTMLAudioElement | null = null;

/** 0:07, in the digits of the language. */
export function useClock() {
  const { fmt } = useLanguage();
  return (seconds: number) => {
    const s = Math.max(0, Math.round(seconds));
    return `${fmt.number(Math.floor(s / 60))}:${s % 60 < 10 ? fmt.number(0) : ""}${fmt.number(s % 60)}`;
  };
}

/** A voice message with its own player: the ones of browsers all look different, and some do not know how long it is. */
export function VoiceNote({ src, seconds, ours }: { src: string; seconds: number; ours: boolean }) {
  const { t } = useLanguage();
  const clock = useClock();
  const audio = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const player = audio.current;
    return () => player?.pause();
  }, []);

  const toggle = () => {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) return player.pause();
    if (speaking !== player) speaking?.pause();
    speaking = player;
    setFailed(false);
    // A second press before it started is no failure.
    player.play().catch((err: DOMException) => err.name !== "AbortError" && setFailed(true));
  };

  return (
    <div role="group" aria-label={t.inbox.voice} className="w-[232px] max-w-full py-0.5">
      <audio
        ref={audio}
        src={mediaUrl(src)}
        preload="none"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setAt(0)}
        onTimeUpdate={(e) => setAt(e.currentTarget.ended ? 0 : e.currentTarget.currentTime)}
      />
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggle}
          aria-label={on ? t.inbox.voicePause : t.inbox.voicePlay}
          className={cn(
            "-ml-1.5 grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95",
            ours ? "bg-pollen text-on-pollen" : "bg-flower text-on-flower",
          )}
        >
          {on ? (
            <Pause className="size-5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={seconds}
          step={0.1}
          value={Math.min(at, seconds)}
          aria-label={t.inbox.voicePosition}
          aria-valuetext={clock(at)}
          onChange={(e) => {
            const to = Number(e.target.value);
            setAt(to);
            if (audio.current) audio.current.currentTime = to;
          }}
          className={cn("h-11 min-w-0 flex-1 cursor-pointer", ours ? "accent-pollen" : "accent-flower")}
        />
        <span className={cn("w-10 shrink-0 text-right text-sm tabular-nums", ours ? "text-on-pad" : "text-ink2")}>
          {clock(on || at > 0 ? at : seconds)}
        </span>
      </div>
      {failed && (
        <p role="alert" className="pt-1 pb-0.5 text-sm">
          {t.inbox.voiceFailed}
        </p>
      )}
    </div>
  );
}
