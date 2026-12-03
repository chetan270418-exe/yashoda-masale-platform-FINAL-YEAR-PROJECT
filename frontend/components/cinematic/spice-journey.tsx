"use client";

import { useCallback, useRef } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useScrollTimeline } from "@/lib/motion/use-scroll-timeline";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { SplitText } from "@/components/motion/split-text";
import { SpiceParticles } from "@/components/motion/spice-particles";
import { BrandLogo } from "@/components/brand/logo";
import { imageBlurProps } from "@/lib/image-blur.mjs";

/**
 * The cinematic homepage sequence.
 *
 * Six scroll-controlled chapters that carry the SpiceChain story from a
 * recorded raw-material lot to a pack you can trace. Every caption is written
 * from behaviour that exists in the backend, so the motion is storytelling
 * rather than decoration.
 *
 * The whole sequence is scrubbed by the scroll offset, which means scrolling
 * upwards replays it in reverse for free.
 */

type Phase = {
  id: string;
  chapter: string;
  title: string;
  body: string;
};

const PHASES: Phase[] = [
  {
    id: "lot",
    chapter: "The lot",
    title: "Every spice starts as a recorded lot.",
    body: "Suppliers, raw materials and incoming deliveries are registered in SpiceChain before anything is ground.",
  },
  {
    id: "grind",
    chapter: "The grind",
    title: "Grinding is a stage, not a guess.",
    body: "Production plans, batch stages and the material used are captured against the batch they belong to.",
  },
  {
    id: "check",
    chapter: "The check",
    title: "Quality is recorded before release.",
    body: "Measured parameters and the quality decision sit with the batch, so a release is always traceable.",
  },
  {
    id: "release",
    chapter: "The release",
    title: "Only released stock can be sold.",
    body: "A batch that is not released never becomes sellable stock. The rule holds in the database, not only in the interface.",
  },
  {
    id: "pack",
    chapter: "The pack",
    title: "A code you can actually open.",
    body: "Each released batch can be given a public link. Scanning it shows only the fields that are allowed to be public.",
  },
  {
    id: "kitchen",
    chapter: "The kitchen",
    title: "Now find your favourite.",
    body: "Browse the catalogue, build a bag and follow the batch behind it.",
  },
];

type GlyphKind = "chilli" | "pod" | "seed" | "star" | "bark" | "leaf";

/**
 * Photographic frames, two per chapter.
 *
 * The photographs are licence-free stock (Pexels and Unsplash) stored locally in
 * `frontend/public/images/journey/`. They cross-fade and slowly zoom with the
 * scroll position, so the sequence plays like a film instead of a slideshow.
 */
const FRAMES = [
  { src: "/images/journey/journey-01-whole-spices.jpg", alt: "Whole spices laid out on a dark slate surface" },
  { src: "/images/journey/journey-02-spice-table.jpg", alt: "An assortment of spices laid out across a table" },
  { src: "/images/journey/journey-03-dark-spices.jpg", alt: "A dark arrangement of whole spices seen from above" },
  { src: "/images/journey/journey-06-wooden-surface.jpg", alt: "A colourful assortment of ground spices on a wooden surface" },
  { src: "/images/journey/journey-04-powders.jpg", alt: "Bowls of ground spices in turmeric, chilli and coriander tones" },
  { src: "/images/journey/journey-09-cinnamon-board.jpg", alt: "Cinnamon and star anise resting on a cutting board" },
  { src: "/images/journey/journey-05-bowls-cinnamon.jpg", alt: "Bowls of spices with cinnamon sticks on a dark surface" },
  { src: "/images/journey/journey-07-spice-bowls.jpg", alt: "Spices served in bowls on a wooden table" },
  { src: "/images/journey/journey-08-star-anise.jpg", alt: "Star anise with other whole spices" },
  { src: "/images/journey/journey-10-spice-jars.jpg", alt: "Shelves of spice jars in a warm kitchen" },
  { src: "/images/journey/journey-11-home-kitchen.jpg", alt: "Indian kitchen counter with spice bowls and tempering pan" },
  { src: "/images/journey/journey-12-warm-table.jpg", alt: "Warm home-cooked meal served alongside brass spice bowls" },
];

const GLYPHS: Array<{ kind: GlyphKind; x: number; y: number; scale: number; rotate: number; delay: number }> = [
  { kind: "chilli", x: 18, y: 26, scale: 1.15, rotate: -18, delay: 0 },
  { kind: "seed", x: 31, y: 62, scale: 0.9, rotate: 12, delay: 0.4 },
  { kind: "pod", x: 74, y: 24, scale: 1, rotate: 24, delay: 0.8 },
  { kind: "star", x: 82, y: 63, scale: 1.05, rotate: -8, delay: 1.2 },
  { kind: "bark", x: 48, y: 17, scale: 1, rotate: 8, delay: 1.6 },
  { kind: "leaf", x: 22, y: 72, scale: 0.95, rotate: -32, delay: 2 },
  { kind: "seed", x: 63, y: 78, scale: 0.7, rotate: -20, delay: 2.4 },
  { kind: "chilli", x: 88, y: 40, scale: 0.8, rotate: 42, delay: 2.8 },
];

function SpiceGlyph({ kind, scale, rotate }: { kind: GlyphKind; scale: number; rotate: number }) {
  const common = { transform: `rotate(${rotate}) scale(${scale})`, transformOrigin: "center" };
  switch (kind) {
    case "chilli":
      return (
        <g {...common}>
          <path d="M-14 2C-8-9 4-14 14-11c-1 10-10 17-22 16-3 0-5-3-6-3Z" fill="#b4371c" />
          <path d="M-14 2c-2 1-4 0-6-2 3-3 5-4 8-3" fill="#7a2e1d" />
          <path d="M-8 0c5-5 12-8 19-7" stroke="#d9704a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case "pod":
      return (
        <g {...common}>
          <path d="M0-9c7 0 12 5 12 11S7 12 0 12-12 6-12 0-7-9 0-9Z" fill="#c9b48c" />
          <path d="M0-9c7 0 12 5 12 11S7 12 0 12" stroke="#8a7450" strokeWidth="1.3" fill="none" />
          <path d="M0-9v21" stroke="#8a7450" strokeWidth="1.1" />
        </g>
      );
    case "seed":
      return (
        <g {...common}>
          <circle r="6" fill="#8f6b3c" />
          <circle r="6" fill="none" stroke="#6d4f2a" strokeWidth="1" />
          <path d="M-3-3c2 3 3 4 6 6" stroke="#a5824d" strokeWidth="1.1" fill="none" />
        </g>
      );
    case "star":
      return (
        <g {...common}>
          <path
            d="M0-13 3.6-4.4 12.6-4.2 5.6 2 8 11 0 6-8 11-5.6 2-12.6-4.2-3.6-4.4Z"
            fill="#7c4a25"
          />
          <circle r="2.4" fill="#4d2c15" />
        </g>
      );
    case "bark":
      return (
        <g {...common}>
          <rect x="-15" y="-5" width="30" height="10" rx="5" fill="#8d5a2f" />
          <path d="M-11-5v10M-4-5v10M3-5v10M10-5v10" stroke="#6d4423" strokeWidth="1.1" />
        </g>
      );
    case "leaf":
      return (
        <g {...common}>
          <path d="M0-12c9 4 12 12 6 20-8 5-16 0-16-8 0-5 4-10 10-12Z" fill="#6f7f3c" />
          <path d="M0-12C2-2 2 6-2 12" stroke="#55632c" strokeWidth="1.2" fill="none" />
        </g>
      );
    default:
      return null;
  }
}

export function SpiceJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  const onUpdate = useCallback(({ progress }: { progress: number }) => {
    const element = sectionRef.current;
    if (!element) return;
    const count = PHASES.length;
    for (let index = 0; index < count; index += 1) {
      const start = index / count;
      const end = (index + 1) / count;
      const local = Math.min(1, Math.max(0, (progress - start) / (end - start)));
      // Hold chapter 1 visible as soon as the section lands, then cross-fade across chapters.
      const envelope = index === 0
        ? Math.min((1 - local) / 0.2, 1)
        : Math.min(local / 0.2, (1 - local) / 0.2, 1);
      element.style.setProperty(`--p${index + 1}`, Math.max(0, envelope).toFixed(3));
      element.style.setProperty(`--l${index + 1}`, local.toFixed(3));
    }
  }, []);

  const { phase } = useScrollTimeline(sectionRef, { phases: PHASES.length, onUpdate });
  const active = PHASES[phase] ?? PHASES[0];

  return (
    <section className="journey" id="journey" ref={sectionRef} aria-label="The SpiceChain journey">
      <div className="journey-stage">
        <div className="journey-backdrop" aria-hidden="true">
          <div className="journey-wash" />
          <SpiceParticles count={reduced ? 0 : 40} />
        </div>

        <div className="journey-frames" aria-hidden="true">
          {FRAMES.map((frame, index) => {
            // Two frames per chapter: frame 1 anchors the chapter while frame 2
            // smoothly fades in over the second half without dipping to black.
            const chapter = Math.floor(index / 2) + 1;
            const isFirst = index % 2 === 0;
            const opacity = isFirst
              ? `var(--p${chapter}, 0)`
              : `calc(var(--p${chapter}, 0) * max(0, min(1, (var(--l${chapter}, 0) - 0.35) * 3.33)))`;
            const zoom = `calc(1.14 - var(--l${chapter}, 0) * 0.14)`;
            return (
              <div className="journey-frame" key={frame.src} style={{ opacity, "--frame-zoom": zoom } as CSSProperties}>
                <Image src={frame.src} alt={frame.alt} fill sizes="100vw" quality={72} priority={index === 0} className="journey-frame-image" {...imageBlurProps("dark")} />
              </div>
            );
          })}
          <div className="journey-shade" />
        </div>

        <div className="journey-visual" aria-hidden="true">
          <div className="journey-glyphs" aria-hidden="true">
            {GLYPHS.map((glyph, index) => (
              <span
                key={`${glyph.kind}-${index}`}
                className="journey-glyph"
                style={{
                  left: `${glyph.x}%`,
                  top: `${glyph.y}%`,
                  animationDelay: `${glyph.delay}s`,
                } as CSSProperties}
              >
                <svg viewBox="-20 -20 40 40" width="46" height="46" overflow="visible">
                  <SpiceGlyph kind={glyph.kind} scale={glyph.scale} rotate={glyph.rotate} />
                </svg>
              </span>
            ))}
          </div>

          <div className="journey-grinder">
            <span className="grinder-stone grinder-stone-outer" />
            <span className="grinder-stone grinder-stone-inner" />
            <span className="grinder-core" />
          </div>

          <div className="journey-bloom">
            <span className="bloom-layer bloom-1" />
            <span className="bloom-layer bloom-2" />
            <span className="bloom-layer bloom-3" />
          </div>

          <div className="journey-pack">
            <div className="journey-pack-art">
              <svg viewBox="0 0 120 160" width="150" height="200" role="img" aria-label="Concept packaging illustration">
                <path d="M12 26h96v118a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8Z" fill="#2f1a12" />
                <path d="M12 26h96v118a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8Z" fill="none" stroke="#d4a52a" strokeWidth="2" />
                <path d="M8 18h104v10H8z" fill="#4a2a1a" />
                <path d="M8 18h104v10H8z" fill="none" stroke="#d4a52a" strokeWidth="1.4" />
              </svg>
              <BrandLogo variant="seal" className="journey-pack-logo" alt="Yashoda Masale"/>
            </div>
            <span className="journey-pack-note">Concept packaging</span>
          </div>
        </div>

        <div className="journey-caption">
          <span className="eyebrow journey-eyebrow">{active.chapter}</span>
          <h2 key={active.id} className="journey-title">
            <SplitText text={active.title} as="span" stagger={0.05} />
          </h2>
          <p key={`${active.id}-body`} className="journey-body">
            {active.body}
          </p>
          {phase === PHASES.length - 1 ? (
            <div className="journey-actions">
              <Link className="button button-light" href="/shop">
                Explore the collection <ArrowRight size={16} />
              </Link>
              <Link className="journey-secondary" href="/trace">
                <ShieldCheck size={15} /> Trace a batch
              </Link>
            </div>
          ) : null}
        </div>

        <div className="journey-chapters" aria-hidden="true">
          {PHASES.map((item, index) => (
            <span key={item.id} className={index === phase ? "is-active" : ""}>
              <i />
              {item.chapter}
            </span>
          ))}
        </div>

        <div className="journey-progress" aria-hidden="true">
          <span />
        </div>
      </div>

      <div className="journey-track" aria-hidden="true" />
    </section>
  );
}
