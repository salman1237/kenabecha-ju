"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** Seconds that one thing needs for its own width. */
const PACE = 6;
/** Less than this is a tap, not a pull. In pixels. */
const TAP = 6;

/**
 * Moves what is on the rope along, for ever, and lets a finger or the mouse pull it. It runs without JavaScript.
 * It waits under the mouse and under the keyboard focus, and the button stops it for good. For people who asked their
 * device for less movement it stands still and can be scrolled.
 */
export function RopeBelt({ count, children, action }: { count: number; children: React.ReactNode; action: React.ReactNode }) {
  const { t } = useLanguage();
  const belt = useRef<HTMLDivElement>(null);
  const pull = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const [stopped, setStopped] = useState(false);

  /** Moves the belt by some pixels. Its place is the time of its animation, which starts again after one round. */
  const move = (from: number, pixels: number) => {
    const animation = belt.current?.getAnimations()[0];
    const round = Number(animation?.effect?.getComputedTiming().duration);
    if (!animation || !(round > 1)) return;
    const time = from - (pixels / (belt.current!.offsetWidth / 2)) * round;
    animation.currentTime = ((time % round) + round) % round;
  };
  const now = () => Number(belt.current?.getAnimations()[0]?.currentTime ?? 0);
  const release = () => {
    delete belt.current?.dataset.held;
  };

  return (
    <>
      <div
        className="touch-pan-y overflow-x-clip pt-5 pb-3 select-none motion-reduce:touch-auto motion-reduce:overflow-x-auto md:pt-[30px] md:pb-5"
        onPointerDown={(e) => {
          if (e.button === 0) pull.current = { x: e.clientX, from: now(), moved: false };
        }}
        onPointerMove={(e) => {
          const p = pull.current;
          if (!p || (!p.moved && Math.abs(e.clientX - p.x) < TAP)) return;
          if (!p.moved) {
            p.moved = true;
            belt.current!.dataset.held = "";
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          move(p.from, e.clientX - p.x);
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          pull.current = null;
          release();
        }}
        // Whoever pulled did not mean to open the thing under the finger.
        onClickCapture={(e) => {
          if (pull.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
          pull.current = null;
        }}
        onDragStart={(e) => e.preventDefault()}
        onFocus={(e) => {
          const box = e.target.getBoundingClientRect();
          if (box.left < 0 || box.right > innerWidth) move(now(), 24 - box.left);
        }}
      >
        <div
          ref={belt}
          style={{ animationDuration: `${count * PACE}s` }}
          className={cn(
            "flex w-max animate-along hover:[animation-play-state:paused] has-[:focus-visible]:[animation-play-state:paused] data-held:[animation-play-state:paused]",
            stopped && "[animation-play-state:paused]",
          )}
        >
          <div className="flex">{children}</div>
          {/* The same once more, so that the rope has no end. */}
          <div className="flex motion-reduce:hidden" aria-hidden="true" inert>
            {children}
          </div>
        </div>
      </div>
      <div className="wrap flex items-center justify-between">
        {action}
        <Button
          variant="ghost"
          size="icon"
          aria-label={stopped ? t.sections.ropeGo : t.sections.ropeStop}
          onClick={() => setStopped(!stopped)}
          className="-mr-2.5 ml-auto text-on-pad2 hover:bg-pad2 hover:text-on-pad focus-visible:outline-pollen motion-reduce:hidden"
        >
          {stopped ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </Button>
      </div>
    </>
  );
}
