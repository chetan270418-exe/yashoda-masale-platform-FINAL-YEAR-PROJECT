"use client";

import { useEffect, useRef } from "react";
import { adaptiveParticleCount, buildParticles } from "@/lib/motion/progress.mjs";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type SpiceParticlesProps = {
  /** Number of particles. Keep it low on small screens. */
  count?: number;
  /** Deterministic seed, so the field never changes between renders. */
  seed?: number;
  /** Particle colours, as CSS colour strings. */
  colors?: string[];
  className?: string;
  /** Slows the whole field down. */
  speed?: number;
};

const DEFAULT_COLORS = ["#e0b357", "#d9753c", "#f0dcae", "#a8ab6a", "#c2501f"];

/**
 * Floating spice particles on a canvas.
 *
 * The field is generated from a fixed seed, so it is reproducible and testable
 * instead of random on every mount. The loop is paused when the canvas leaves
 * the viewport or the tab is hidden, and it renders a single static frame when
 * the visitor prefers reduced motion.
 */
export function SpiceParticles({
  count = 34,
  seed = 20261202,
  colors = DEFAULT_COLORS,
  className,
  speed = 1,
}: SpiceParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency ?? 8 : 8;
    const targetCount = adaptiveParticleCount(
      count,
      window.innerWidth,
      reduced,
      cores <= 4,
    );
    const particles = buildParticles(targetCount, seed);
    let width = 0;
    let height = 0;
    let frame = 0;
    let time = 0;
    let visible = true;
    let running = true;

    const resize = () => {
      const ratioCap = window.innerWidth < 760 ? 1.5 : 2;
      const ratio = Math.min(window.devicePixelRatio || 1, ratioCap);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Resizing resets the canvas bitmap, so repaint immediately and make
      // sure the animation loop is running again.
      paint();
      schedule();
    };

    const paint = () => {
      context.clearRect(0, 0, width, height);
      for (const particle of particles) {
        const y = (particle.y - time * particle.speed * 0.012 + 1) % 1;
        const sway = Math.sin(time * 0.001 * particle.spin * 2 + particle.delay * 6) * 14 * particle.drift;
        const x = particle.x * width + sway;
        const py = y * height;
        const alpha = 0.28 + particle.delay * 0.45;
        context.beginPath();
        context.fillStyle = colors[particle.id % colors.length];
        context.globalAlpha = alpha;
        context.ellipse(x, py, particle.size, particle.size * 1.5, particle.spin, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const loop = () => {
      frame = 0;
      if (!running || !visible) return;
      time += 16 * speed;
      paint();
      frame = window.requestAnimationFrame(loop);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      running = document.visibilityState === "visible";
      if (running) schedule();
    };

    resize();
    paint();

    if (reduced) {
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            const entry = entries[0];
            visible = entry ? entry.isIntersecting : true;
            if (visible) schedule();
          });
    observer?.observe(canvas);

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [count, seed, colors, speed, reduced]);

  return <canvas ref={canvasRef} className={["spice-particles", className].filter(Boolean).join(" ")} aria-hidden="true" />;
}
