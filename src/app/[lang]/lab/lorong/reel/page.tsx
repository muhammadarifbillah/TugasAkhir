"use client";

/**
 * Dev-only recorder: paints each stage film at 30 fps for 12 s and captures it
 * with MediaRecorder, so public/videos/lorong/*.webm can be re-recorded after a
 * copy change. Open /{lang}/lab/lorong/reel?stage=2&lang=id&auto=1 to write
 * window.__reelResult, then save its base64 to the matching .webm.
 */
import { useEffect, useRef } from "react";
import { drawFilm, FILM, LOOP, type FilmStage } from "@/components/landing/lorong/reel/film";

const { w: W, h: H } = FILM;
const FPS = 30;

type Lang = "id" | "en";
interface ReelResult {
  base64: string;
  mime: string;
}

declare global {
  interface Window {
    __renderReel?: (stage: FilmStage, lang: Lang) => Promise<ReelResult>;
    __reelResult?: ReelResult;
    __reelStarted?: boolean;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** VP9 if Chrome has it, then VP8, then whatever webm it will take. */
function pickMime() {
  return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((mime) =>
    MediaRecorder.isTypeSupported(mime),
  );
}

async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x2000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function record(canvas: HTMLCanvasElement, stage: FilmStage, lang: Lang): Promise<ReelResult> {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("2D canvas unavailable");
  const mime = pickMime();
  if (!mime) throw new Error("MediaRecorder cannot write webm here");

  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  // 2 Mbps keeps a 12 s clip near 3 MB: eight of them cannot bloat the landing page.
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  drawFilm(ctx, stage, 0, lang, { w: W, h: H });
  recorder.start();
  // 30 fps, and every frame is drawn for its WALL-CLOCK time: a slow frame must
  // not stretch a 12 s film into a 16 s clip, or the corridor plays it in slow motion.
  const started = performance.now();
  let due = started;
  for (;;) {
    const elapsed = (performance.now() - started) / 1000;
    drawFilm(ctx, stage, Math.min(elapsed, LOOP), lang, { w: W, h: H });
    track.requestFrame();
    if (elapsed >= LOOP) break;
    due += 1000 / FPS;
    const wait = due - performance.now();
    if (wait > 0) await sleep(wait);
  }
  recorder.stop();

  const blob = await stopped;
  track.stop();
  return { base64: await toBase64(blob), mime };
}

export default function ReelPage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const render = (stage: FilmStage, lang: Lang) => record(canvas, stage, lang);
    window.__renderReel = render;

    const query = new URLSearchParams(window.location.search);
    if (query.get("auto") === "1" && !window.__reelStarted) {
      // React Strict Mode mounts the effect twice in dev; two recorders on one canvas halve the
      // frame rate and freeze the clip. One recording per page load.
      window.__reelStarted = true;
      const stage = Math.min(5, Math.max(1, Number(query.get("stage") ?? 2))) as FilmStage;
      const lang: Lang = query.get("lang") === "en" ? "en" : "id";
      void render(stage, lang).then(async (result) => {
        window.__reelResult = result;
        // Dev sink: the clip lands in public/videos/lorong/, ready to commit.
        await fetch("/api/lorong-reel", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ stage, lang, base64: result.base64 }),
        });
      });
    }

    return () => {
      delete window.__renderReel;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] overflow-hidden bg-black">
      <canvas ref={ref} width={W} height={H} className="block" />
    </div>
  );
}
