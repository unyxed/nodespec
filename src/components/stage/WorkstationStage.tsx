"use client";

import { useEffect, useRef, useState } from "react";
import { TIER_LABELS, type TierId } from "@/lib/types";

interface SequenceManifest {
  name: string;
  frames: number;
  fps: number;
  ext: string;
}

const MASTER_MANIFEST_URL = "/media/sequences/master/manifest.json";
const POSTER_URL = "/media/keyframes/hero-1x.webp";

// Normalized timeline ratios so bookmarks work for both 24fps (240f) and 48fps (480f).
export const TIMELINE_RATIOS = {
  single: 0.0,
  exploded: 0.308,
  dual: 0.692,
  rack: 0.985,
} as const;

interface CalloutSpec {
  id: string;
  label: string;
  dotLeft: string;
  dotTop: string;
  side: "left" | "right";
  lineWidth: string;
}

const TEARDOWN_CALLOUTS: CalloutSpec[] = [
  {
    id: "shroud",
    label: "CNC Shroud",
    dotLeft: "31%",
    dotTop: "20%",
    side: "left",
    lineWidth: "clamp(54px, 7vw, 110px)",
  },
  {
    id: "cooler",
    label: "240mm Liquid Cooler",
    dotLeft: "62%",
    dotTop: "31%",
    side: "right",
    lineWidth: "clamp(54px, 7vw, 110px)",
  },
  {
    id: "gpu",
    label: "Workstation GPU",
    dotLeft: "33%",
    dotTop: "52%",
    side: "left",
    lineWidth: "clamp(54px, 7vw, 110px)",
  },
  {
    id: "copper",
    label: "Copper Heatsink",
    dotLeft: "68%",
    dotTop: "59%",
    side: "right",
    lineWidth: "clamp(50px, 6.5vw, 100px)",
  },
  {
    id: "ram",
    label: "DDR5 ECC",
    dotLeft: "62%",
    dotTop: "74%",
    side: "right",
    lineWidth: "clamp(64px, 8vw, 124px)",
  },
];

interface ChapterCaption {
  id: string;
  title: string;
  start: number;
  peak: number;
  end: number;
}

const CHAPTER_CAPTIONS: ChapterCaption[] = [
  {
    id: "thermal",
    title: "Thermal Architecture",
    start: 0.2,
    peak: 0.31,
    end: 0.44,
  },
  {
    id: "dual",
    title: "Dual Accelerator",
    start: 0.56,
    peak: 0.69,
    end: 0.80,
  },
  {
    id: "rack",
    title: "4U Rackmount",
    start: 0.86,
    peak: 0.96,
    end: 1.05,
  },
];

function frameUrl(manifest: SequenceManifest, idx0: number): string {
  const padded = String(idx0 + 1).padStart(4, "0");
  return `/media/sequences/${manifest.name}/frame_${padded}.${manifest.ext}`;
}

function mapScrollToRatio(scroll: number): number {
  // Generous deliberate pacing across all 4 hardware beats:
  // 0.00–0.08  Hold 1x GPU hero
  // 0.08–0.28  Slow teardown separation
  // 0.28–0.42  Hold exploded teardown (callouts + Thermal Architecture)
  // 0.42–0.64  Smoothly reassemble + slide in 2nd GPU
  // 0.64–0.76  Hold 2x GPU (Dual Accelerator)
  // 0.76–0.92  Smoothly attach rack ears & slide rails
  // 0.92–1.00  Hold 4U Rackmount
  if (scroll <= 0.08) return TIMELINE_RATIOS.single;
  if (scroll <= 0.28) {
    const t = (scroll - 0.08) / (0.28 - 0.08);
    return TIMELINE_RATIOS.single + t * (TIMELINE_RATIOS.exploded - TIMELINE_RATIOS.single);
  }
  if (scroll <= 0.42) return TIMELINE_RATIOS.exploded;
  if (scroll <= 0.64) {
    const t = (scroll - 0.42) / (0.64 - 0.42);
    return TIMELINE_RATIOS.exploded + t * (TIMELINE_RATIOS.dual - TIMELINE_RATIOS.exploded);
  }
  if (scroll <= 0.76) return TIMELINE_RATIOS.dual;
  if (scroll <= 0.92) {
    const t = (scroll - 0.76) / (0.92 - 0.76);
    return TIMELINE_RATIOS.dual + t * (TIMELINE_RATIOS.rack - TIMELINE_RATIOS.dual);
  }
  return TIMELINE_RATIOS.rack;
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  shiftX: number,
  offsetX: number,
  offsetY: number,
  scaleBoost: number,
) {
  if (!img.complete || img.naturalWidth === 0) return;

  const imgAspect = img.naturalWidth / img.naturalHeight;
  const isDesktop = canvasW >= 1024;

  // Keep studio hardware pixel-dense so the 2048×1152 enhanced frames look razor-sharp.
  let drawW: number;
  let drawH: number;
  if (isDesktop) {
    drawH = Math.min(canvasH * 0.84, (canvasW * 0.86) / imgAspect) * scaleBoost;
    drawW = drawH * imgAspect;
  } else {
    drawW = canvasW * 1.08 * scaleBoost;
    drawH = drawW / imgAspect;
  }

  const x = (canvasW - drawW) * 0.5 + shiftX + offsetX;
  const y = (canvasH - drawH) * 0.5 + offsetY;
  ctx.drawImage(img, x, y, drawW, drawH);
}

function pickNearestFrame(
  images: Array<HTMLImageElement | null>,
  targetIdx: number,
  poster: HTMLImageElement,
): HTMLImageElement {
  const total = images.length;
  if (total === 0) return poster;
  const clamped = Math.max(0, Math.min(total - 1, Math.round(targetIdx)));
  const direct = images[clamped];
  if (direct && direct.complete && direct.naturalWidth > 0) return direct;

  for (let d = 1; d < total; d++) {
    const prev = images[clamped - d];
    if (prev && prev.complete && prev.naturalWidth > 0) return prev;
    const next = images[clamped + d];
    if (next && next.complete && next.naturalWidth > 0) return next;
  }
  return poster;
}

interface WorkstationStageProps {
  tier: TierId;
  scrollProgressRef: { current: number };
}

/**
 * Full-bleed obsidian cinema stage driven 100% by the optical-flow 48fps
 * studio-enhanced `master` WebP sequence — zero switching between static
 * assets and video, deliberate scroll pacing, and DOM-ref-driven callouts.
 */
export function WorkstationStage({
  tier,
  scrollProgressRef,
}: WorkstationStageProps) {
  const [ready, setReady] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const calloutsLayerRef = useRef<HTMLDivElement>(null);
  const captionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tierRef = useRef<TierId>(tier);
  const modeRef = useRef<"scroll" | "tier">("scroll");
  const lastScrollRef = useRef(0);

  useEffect(() => {
    if (tier !== tierRef.current) {
      tierRef.current = tier;
      modeRef.current = "tier";
    }
  }, [tier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let cancelled = false;
    const images: Array<HTMLImageElement | null> = [];
    let totalFrames = 1;

    const poster = new Image();
    poster.decoding = "async";
    poster.src = POSTER_URL;
    poster.onload = () => {
      if (!cancelled) setReady(true);
    };

    // 6-concurrent progressive loader: bookmarks -> ~32 stride keys -> backfill.
    const loadQueue: number[] = [];
    let inFlight = 0;
    let activeManifest: SequenceManifest | null = null;
    const MAX_CONCURRENT = 6;

    const pump = () => {
      if (!activeManifest) return;
      while (!cancelled && inFlight < MAX_CONCURRENT && loadQueue.length > 0) {
        const idx = loadQueue.shift()!;
        if (images[idx]) continue;
        inFlight += 1;
        const img = new Image();
        img.decoding = "async";
        const done = () => {
          inFlight -= 1;
          if (!cancelled) pump();
        };
        img.onload = () => {
          if (idx === 0 && !cancelled) setReady(true);
          done();
        };
        img.onerror = done;
        img.src = frameUrl(activeManifest, idx);
        images[idx] = img;
      }
    };

    fetch(MASTER_MANIFEST_URL, { cache: "no-store" })
      .then((res) =>
        res.ok ? (res.json() as Promise<SequenceManifest>) : null,
      )
      .then((manifest) => {
        if (cancelled || !manifest || manifest.frames < 2) return;
        activeManifest = manifest;
        totalFrames = manifest.frames;
        images.length = manifest.frames;
        images.fill(null);

        const seen = new Set<number>();
        const pushUnique = (idx: number) => {
          if (idx >= 0 && idx < manifest.frames && !seen.has(idx)) {
            seen.add(idx);
            loadQueue.push(idx);
          }
        };

        const toIdx = (r: number) => Math.round(r * (manifest.frames - 1));
        pushUnique(toIdx(TIMELINE_RATIOS.single));
        pushUnique(toIdx(TIMELINE_RATIOS.exploded));
        pushUnique(toIdx(TIMELINE_RATIOS.dual));
        pushUnique(toIdx(TIMELINE_RATIOS.rack));

        const stride = Math.max(1, Math.floor(manifest.frames / 32));
        for (let i = 0; i < manifest.frames; i += stride) pushUnique(i);
        for (let i = 0; i < manifest.frames; i++) pushUnique(i);
        pump();
      })
      .catch(() => {
        // Poster remains visible if manifest cannot load.
      });

    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.tx = Math.max(
        -1,
        Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2),
      );
      pointer.ty = Math.max(
        -1,
        Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2),
      );
    };
    const onLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave, { passive: true });

    let cssW = 1;
    let cssH = 1;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let currentRatio = TIMELINE_RATIOS.single as number;
    let lastScrollTime = performance.now();
    let lastTime = performance.now();
    let rafId = 0;

    const RESTING_STOPS = [
      TIMELINE_RATIOS.single,
      TIMELINE_RATIOS.exploded,
      TIMELINE_RATIOS.dual,
      TIMELINE_RATIOS.rack,
    ];

    const nearestRestingStop = (r: number) => {
      let best: number = RESTING_STOPS[0];
      let bestDist = Infinity;
      for (const stop of RESTING_STOPS) {
        const d = Math.abs(r - stop);
        if (d < bestDist) {
          bestDist = d;
          best = stop;
        }
      }
      return best;
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const damp = (curr: number, target: number, lambda: number) =>
        reducedMotion
          ? target
          : curr + (target - curr) * (1 - Math.exp(-lambda * dt));

      const scrollVal = scrollProgressRef.current;
      if (Math.abs(scrollVal - lastScrollRef.current) > 0.0015) {
        lastScrollRef.current = scrollVal;
        lastScrollTime = now;
        modeRef.current = "scroll";
      }

      let targetRatio: number;
      let lambda: number;
      if (modeRef.current === "tier") {
        targetRatio = TIMELINE_RATIOS[tierRef.current];
        lambda = 3.4;
      } else {
        const rawTarget = mapScrollToRatio(scrollVal);
        const idleMs = now - lastScrollTime;
        // Magnetic idle settle: once scrolling pauses for 220ms, glide smoothly
        // onto the nearest razor-sharp resting keyframe so no part stops mid-blur.
        if (idleMs > 220) {
          targetRatio = nearestRestingStop(rawTarget);
          lambda = 5.2;
        } else {
          targetRatio = rawTarget;
          lambda = 8.5;
        }
      }

      currentRatio = damp(currentRatio, targetRatio, lambda);

      pointer.x = damp(pointer.x, pointer.tx, 4.5);
      pointer.y = damp(pointer.y, pointer.ty, 4.5);

      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, cssW, cssH);

      const isDesktop = cssW >= 1024;
      const centerT = Math.max(0, Math.min(1, scrollVal / 0.16));
      const easeCenter = 1 - Math.pow(1 - centerT, 3);
      const shiftX = isDesktop ? cssW * 0.14 * (1 - easeCenter) : 0;
      const offsetX = reducedMotion ? 0 : -pointer.x * 8;
      const offsetY = reducedMotion
        ? 0
        : -pointer.y * 5 + (isDesktop ? -8 : 10);
      const scaleBoost = 1 + easeCenter * (isDesktop ? 0.03 : 0.0);

      const frameIdx = currentRatio * Math.max(0, totalFrames - 1);
      const frame = pickNearestFrame(images, frameIdx, poster);
      drawFitted(ctx, frame, cssW, cssH, shiftX, offsetX, offsetY, scaleBoost);

      // Hairline callouts fade in ONLY around the exploded teardown peak.
      if (calloutsLayerRef.current) {
        const dist = Math.abs(currentRatio - TIMELINE_RATIOS.exploded);
        const alpha =
          modeRef.current === "scroll" && dist < 0.11
            ? Math.max(0, Math.min(1, (0.11 - dist) / 0.055))
            : 0;
        calloutsLayerRef.current.style.opacity = alpha.toFixed(3);
        calloutsLayerRef.current.style.transform = `translate3d(0, ${(1 - alpha) * 6}px, 0)`;
      }

      // Quiet single-line chapter titles fade smoothly per hardware beat.
      for (const ch of CHAPTER_CAPTIONS) {
        const el = captionRefs.current[ch.id];
        if (!el) continue;
        let a = 0;
        if (
          modeRef.current === "scroll" &&
          currentRatio > ch.start &&
          currentRatio < ch.end
        ) {
          if (currentRatio <= ch.peak) {
            a = Math.min(1, (currentRatio - ch.start) / (ch.peak - ch.start));
          } else {
            a = Math.min(1, (ch.end - currentRatio) / (ch.end - ch.peak));
          }
        }
        el.style.opacity = a.toFixed(3);
        el.style.transform = `translate3d(0, ${(1 - a) * 10}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [scrollProgressRef]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-bg"
    >
      <canvas
        ref={canvasRef}
        aria-label={`${TIER_LABELS[tier]} workstation interactive view`}
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Quiet minimal chapter captions positioned cleanly in left negative space */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-24 z-10 hidden lg:block"
      >
        <div className="relative mx-auto max-w-[1600px] px-12">
          {CHAPTER_CAPTIONS.map((ch) => (
            <div
              key={ch.id}
              ref={(el) => {
                captionRefs.current[ch.id] = el;
              }}
              style={{ opacity: 0 }}
              className="absolute top-0 left-12"
            >
              <p className="text-2xl font-medium tracking-[-0.03em] text-text-primary/90">
                {ch.title}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bare single-line hairline callouts — zero boxes, zero subtext */}
      <div
        ref={calloutsLayerRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 z-10 hidden sm:block"
      >
        <div className="relative mx-auto h-full max-w-[1440px]">
          {TEARDOWN_CALLOUTS.map((callout) => (
            <div
              key={callout.id}
              style={{ left: callout.dotLeft, top: callout.dotTop }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <span className="block h-1.5 w-1.5 rounded-full bg-text-primary shadow-[0_0_0_3px_rgba(244,244,245,0.16)]" />
              <div
                className={`absolute top-1/2 flex -translate-y-1/2 items-center gap-3 whitespace-nowrap ${
                  callout.side === "left"
                    ? "right-full mr-1 flex-row-reverse"
                    : "left-full ml-1"
                }`}
              >
                <span
                  style={{ width: callout.lineWidth }}
                  className="block h-px bg-text-primary/35"
                />
                <span className="text-xs font-medium tracking-[-0.01em] text-text-primary drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                  {callout.label}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
