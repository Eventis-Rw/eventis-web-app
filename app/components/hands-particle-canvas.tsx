"use client";

import { useEffect, useRef } from "react";

interface DotParticle {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseAlpha: number;
  alphaBucket: number;
  heat: number;
  phase: number;
}

const INTERACT_RADIUS = 110;
const SPRING_K = 0.056;
const DAMPING = 0.84;
const ALPHA_BUCKETS = 10;
const BUCKET_STYLES = Array.from({ length: ALPHA_BUCKETS }, (_, i) => {
  const alpha = ((i + 0.5) / ALPHA_BUCKETS) * 0.96;
  return `rgba(255,255,255,${alpha.toFixed(3)})`;
});

let cachedHandsImg: HTMLImageElement | null = null;

function getHandsImage(): HTMLImageElement {
  if (cachedHandsImg) return cachedHandsImg;
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = "high";
  img.src = "/media/coming-soon-hands.jpg";
  cachedHandsImg = img;
  return img;
}

export function HandsParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let particles: DotParticle[] = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let destroyed = false;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const img = getHandsImage();

    function sampleImageToParticles() {
      if (!canvas || !img.complete || !img.naturalWidth || !img.naturalHeight) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (
        particles.length > 0 &&
        nextWidth === width &&
        nextHeight === height
      ) {
        return;
      }

      width = nextWidth;
      height = nextHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const drawW = Math.min(width, 1680);
      const drawH = Math.min(height, 680);
      const offsetX = (width - drawW) / 2;
      const offsetY = (height - drawH) / 2;

      const step =
        width < 420 ? 5.5 : width < 768 ? 6.5 : width < 1280 ? 5.2 : 5;
      const cols = Math.max(1, Math.floor(drawW / step));
      const rows = Math.max(1, Math.floor(drawH / step));

      // Draw directly onto a grid-sized offscreen canvas (cols x rows) so the
      // browser's GPU bilinear scaler performs box-averaging in a single pass.
      const offscreen = document.createElement("canvas");
      offscreen.width = cols;
      offscreen.height = rows;
      const octx = offscreen.getContext("2d", { willReadFrequently: true });
      if (!octx) return;

      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, cols, rows);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";

      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = drawW / drawH;

      if (width < 768 && imgAspect > boxAspect) {
        const fitRows = Math.max(1, Math.round(cols / imgAspect));
        const dy = Math.round((rows - fitRows) / 2);
        octx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight,
          0,
          dy,
          cols,
          fitRows,
        );
      } else {
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (imgAspect > boxAspect) {
          sw = img.naturalHeight * boxAspect;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / boxAspect;
          sy = (img.naturalHeight - sh) / 2;
        }
        octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      }

      const data = octx.getImageData(0, 0, cols, rows).data;
      const mobileOpacityScale = width < 768 ? 0.36 : 1;
      const next: DotParticle[] = [];

      for (let row = 0; row < rows; row += 1) {
        const homeY = offsetY + (row + 0.5) * step;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col += 1) {
          const idx = (rowOffset + col) * 4;
          const lum =
            0.299 * data[idx] +
            0.587 * data[idx + 1] +
            0.114 * data[idx + 2];
          const rawInk = (255 - lum) / 255;
          if (rawInk < 0.065) continue;

          const tone = Math.pow(rawInk, 0.78);
          const homeX = offsetX + (col + 0.5) * step;
          const baseAlpha = Math.min(
            0.95,
            (0.14 + tone * 0.84) * mobileOpacityScale,
          );
          const alphaBucket = Math.min(
            ALPHA_BUCKETS - 1,
            Math.max(0, Math.floor((baseAlpha / 0.96) * ALPHA_BUCKETS)),
          );

          next.push({
            homeX,
            homeY,
            x: homeX,
            y: homeY,
            vx: 0,
            vy: 0,
            radius: 0.55 + tone * (step * 0.36),
            baseAlpha,
            alphaBucket,
            heat: 0,
            phase: ((col * 17 + row * 31) % 360) * (Math.PI / 180),
          });
        }
      }

      particles = next;
      drawFrame();
    }

    function drawFrame() {
      if (!ctx || destroyed) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const radiusSq = INTERACT_RADIUS * INTERACT_RADIUS;
      let moving = false;

      // Batch resting white particles by alpha bucket (10 fill calls instead of 10,000+)
      const buckets: DotParticle[][] = Array.from(
        { length: ALPHA_BUCKETS },
        () => [],
      );
      const hot: DotParticle[] = [];

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (!reducedMotion) {
          if (pointer.active) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < radiusSq && distSq > 0.001) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / INTERACT_RADIUS;
              const push = t * t * 9.2;
              const nx = dx / dist;
              const ny = dy / dist;

              const swirl = Math.sin(p.phase) * t * 1.3;
              p.vx += nx * push - ny * swirl;
              p.vy += ny * push + nx * swirl;
              p.heat = Math.min(1, p.heat + t * 0.45);
            }
          }

          p.vx += (p.homeX - p.x) * SPRING_K;
          p.vy += (p.homeY - p.y) * SPRING_K;
          p.vx *= DAMPING;
          p.vy *= DAMPING;
          p.x += p.vx;
          p.y += p.vy;
          p.heat *= 0.92;

          if (
            Math.abs(p.vx) > 0.03 ||
            Math.abs(p.vy) > 0.03 ||
            Math.abs(p.homeX - p.x) > 0.08 ||
            Math.abs(p.homeY - p.y) > 0.08 ||
            p.heat > 0.02
          ) {
            moving = true;
          } else {
            p.x = p.homeX;
            p.y = p.homeY;
            p.vx = 0;
            p.vy = 0;
            p.heat = 0;
          }
        }

        if (p.heat > 0.015) {
          hot.push(p);
        } else {
          buckets[p.alphaBucket].push(p);
        }
      }

      for (let b = 0; b < ALPHA_BUCKETS; b += 1) {
        const list = buckets[b];
        if (list.length === 0) continue;
        ctx.fillStyle = BUCKET_STYLES[b];
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 1) {
          const p = list[i];
          ctx.moveTo(p.x + p.radius, p.y);
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      for (let i = 0; i < hot.length; i += 1) {
        const p = hot[i];
        const heat = p.heat;
        const r = Math.round(255 - heat * 10);
        const g = Math.round(255 - heat * 71);
        const b = Math.round(255 - heat * 209);
        const alpha = Math.min(1, p.baseAlpha + heat * 0.25);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + heat * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (moving || (pointer.active && !reducedMotion)) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    }

    function wakeLoop() {
      if (destroyed || reducedMotion || rafId !== null) return;
      rafId = window.requestAnimationFrame(drawFrame);
    }

    function handlePointerMove(event: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (
        x >= -INTERACT_RADIUS &&
        x <= rect.width + INTERACT_RADIUS &&
        y >= -INTERACT_RADIUS &&
        y <= rect.height + INTERACT_RADIUS
      ) {
        pointer.x = x;
        pointer.y = y;
        pointer.active = true;
        wakeLoop();
      } else if (pointer.active) {
        pointer.active = false;
        wakeLoop();
      }
    }

    function handlePointerLeave() {
      if (!pointer.active) return;
      pointer.active = false;
      wakeLoop();
    }

    const onImageLoad = () => {
      if (!destroyed) sampleImageToParticles();
    };

    if (img.complete && img.naturalWidth > 0) {
      sampleImageToParticles();
    } else {
      img.addEventListener("load", onImageLoad, { once: true });
    }

    const observer = new ResizeObserver(() => {
      sampleImageToParticles();
    });
    observer.observe(canvas);

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);

    return () => {
      destroyed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      img.removeEventListener("load", onImageLoad);
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="cs-particle-canvas"
    />
  );
}
