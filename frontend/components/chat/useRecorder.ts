import { useCallback, useEffect, useRef, useState } from "react";

/** As long as the server takes (media_service.MAX_VOICE_SECONDS). */
export const MOST_SECONDS = 180;

/** What plays on most phones comes first: AAC, which old iPhones know too, then what Chrome and Firefox write. */
const KINDS = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export type Recording = { blob: Blob; seconds: number };
type State = "idle" | "asking" | "recording" | "ready";

/** The microphone. `finish` gives what was recorded, `discard` throws it away. At the longest length it stops by itself. */
export function useRecorder() {
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<"denied" | "impossible" | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const done = useRef<Promise<Recording> | null>(null);
  /** Goes up when a recording ends, so that an answer about the microphone that comes too late is not used. */
  const turn = useRef(0);

  const release = useCallback(() => {
    turn.current++;
    const r = recorder.current;
    recorder.current = null;
    if (r && r.state !== "inactive") r.stop();
    r?.stream.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => release, [release]);

  useEffect(() => {
    if (state !== "recording") return;
    const began = Date.now();
    const timer = setInterval(() => {
      const s = (Date.now() - began) / 1000;
      setSeconds(Math.min(s, MOST_SECONDS));
      if (s >= MOST_SECONDS && recorder.current?.state === "recording") {
        recorder.current.stop();
        setState("ready");
      }
    }, 200);
    return () => clearInterval(timer);
  }, [state]);

  const start = async () => {
    setProblem(null);
    const kind = typeof MediaRecorder === "undefined" ? undefined : KINDS.find((k) => MediaRecorder.isTypeSupported(k));
    if (!kind || !navigator.mediaDevices?.getUserMedia) return setProblem("impossible");
    const mine = ++turn.current;
    setState("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      if (mine !== turn.current) return;
      setState("idle");
      return setProblem((err as DOMException).name === "NotFoundError" ? "impossible" : "denied");
    }
    if (mine !== turn.current) return stream.getTracks().forEach((track) => track.stop());
    const r = new MediaRecorder(stream, { mimeType: kind, audioBitsPerSecond: 32_000 });
    const parts: Blob[] = [];
    const began = Date.now();
    done.current = new Promise((give) => {
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const length = Math.round((Date.now() - began) / 1000);
        give({ blob: new Blob(parts, { type: kind.split(";")[0] }), seconds: Math.max(1, Math.min(MOST_SECONDS, length)) });
      };
    });
    recorder.current = r;
    r.start();
    setSeconds(0);
    setState("recording");
  };

  const finish = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    setState("ready");
    return done.current!;
  };

  const discard = useCallback(() => {
    release();
    done.current = null;
    setState("idle");
    setSeconds(0);
  }, [release]);

  return { state, seconds, problem, start, finish, discard };
}
