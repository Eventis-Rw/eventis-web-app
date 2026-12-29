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
  heat: number;
  phase: number;
}

const INTERACT_RADIUS = 110;
const SPRING_K = 0.056;
const DAMPING = 0.84;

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

    const img = new Image();
    img.src = "/media/coming-soon-hands.jpg";

    function sampleImageToParticles() {
      if (!canvas || !img.complete || !img.naturalWidth || !img.naturalHeight) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const drawW = Math.min(width, 1680);
      const drawH = Math.min(height, 680);
      const offsetX = (width - drawW) / 2;
      const offsetY = (height - drawH) / 2;

      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = drawW / drawH;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;

      const offscreen = document.createElement("canvas");
      offscreen.width = Math.max(1, Math.round(drawW));
      offscreen.height = Math.max(1, Math.round(drawH));
      const octx = offscreen.getContext("2d", { willReadFrequently: true });
      if (!octx) return;

      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, offscreen.width, offscreen.height);
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";

      if (width < 768 && imgAspect > boxAspect) {
        // On narrow portrait phones (down to 320px), fit width so both reaching hands
        // remain gracefully visible framing the headline instead of cropping them out.
        const fitH = Math.max(1, Math.round(drawW / imgAspect));
        const dy = Math.round((drawH - fitH) / 2);
        octx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight,
          0,
          dy,
          offscreen.width,
          fitH,
        );
      } else {
        if (imgAspect > boxAspect) {
          sw = img.naturalHeight * boxAspect;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / boxAspect;
          sy = (img.naturalHeight - sh) / 2;
        }
        octx.drawImage(
          img,
          sx,
          sy,
          sw,
          sh,
          0,
          0,
          offscreen.width,
          offscreen.height,
        );
      }

      const w = offscreen.width;
      const h = offscreen.height;
      const data = octx.getImageData(0, 0, w, h).data;

      // High-definition sampling grid so fingers, knuckles, and wrist contours
      // read smoothly and anatomically lifelike while staying butter-smooth at 60fps.
      const step = width < 420 ? 5.5 : width < 768 ? 6.5 : width < 1280 ? 5.2 : 5;
      const sampleR = Math.max(1, Math.floor(step * 0.45));
      const mobileOpacityScale = width < 768 ? 0.36 : 1;
      const next: DotParticle[] = [];

      for (let py = step / 2; py < h - 1; py += step) {
        for (let px = step / 2; px < w - 1; px += step) {
          const cx = Math.floor(px);
          const cy = Math.floor(py);

          // Box-average the local cell so halftone dots & soft anatomy contours
          // translate smoothly without aliasing or gaps along fingertips.
          let inkSum = 0;
          let count = 0;
          const x0 = Math.max(0, cx - sampleR);
          const x1 = Math.min(w - 1, cx + sampleR);
          const y0 = Math.max(0, cy - sampleR);
          const y1 = Math.min(h - 1, cy + sampleR);

          for (let sy2 = y0; sy2 <= y1; sy2 += 2) {
            for (let sx2 = x0; sx2 <= x1; sx2 += 2) {
              const idx = (sy2 * w + sx2) * 4;
              const lum =
                0.299 * data[idx] +
                0.587 * data[idx + 1] +
                0.114 * data[idx + 2];
              inkSum += (255 - lum) / 255;
              count += 1;
            }
          }

          const rawInk = count > 0 ? inkSum / count : 0;
          if (rawInk < 0.065) continue;

          // Gentle gamma lift preserves subtle mid-tone skin/shadow curvature
          const tone = Math.pow(rawInk, 0.78);
          const homeX = offsetX + px;
          const homeY = offsetY + py;

          next.push({
            homeX,
            homeY,
            x: homeX,
            y: homeY,
            vx: 0,
            vy: 0,
            radius: 0.55 + tone * (step * 0.36),
            baseAlpha: Math.min(0.95, (0.14 + tone * 0.84) * mobileOpacityScale),
            heat: 0,
            phase: ((cx * 17 + cy * 31) % 360) * (Math.PI / 180),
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

        const heat = p.heat;
        if (heat > 0.015) {
          const r = Math.round(255 - heat * 10);
          const g = Math.round(255 - heat * 71);
          const b = Math.round(255 - heat * 209);
          const alpha = Math.min(1, p.baseAlpha + heat * 0.25);
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(255,255,255,${p.baseAlpha.toFixed(3)})`;
        }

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

    img.onload = () => {
      if (!destroyed) sampleImageToParticles();
    };
    if (img.complete && img.naturalWidth > 0) {
      sampleImageToParticles();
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
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="cs-particle-canvas" />;
}
