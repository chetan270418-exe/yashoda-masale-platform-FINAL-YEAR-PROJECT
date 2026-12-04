"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { horizontalRailDistance } from "@/lib/motion/progress.mjs";
import { useScrollTimeline } from "@/lib/motion/use-scroll-timeline";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { SplitText } from "@/components/motion/split-text";
import { SpiceParticles } from "@/components/motion/spice-particles";
import { BrandLogo } from "@/components/brand/logo";
import { imageBlurProps } from "@/lib/image-blur.mjs";

type Card = {
  src: string;
  alt: string;
  title: string;
  body: string;
};

/**
 * The second scroll sequence: a horizontal gallery.
 *
 * The vertical scroll drives a horizontal rail, so the page reads like a
 * filmstrip. It is the same scrubbed-progress mechanism as the opening
 * sequence, so the two feel like one system.
 *
 * The photographs are licence-free stock stored locally. They are illustrative
 * photography of spices, not photographs of Yashoda Masale products, and the
 * section says so on screen.
 */
const CARDS: Card[] = [
  {
    src: "/images/gallery/gallery-03-ceramic-bowls.jpg",
    alt: "Assorted spices arranged beside white ceramic bowls",
    title: "Whole spices",
    body: "Cinnamon, cardamom, clove and pepper arrive as a recorded lot, with the supplier and the receipt attached to it.",
  },
  {
    src: "/images/gallery/gallery-04-market-stall.jpg",
    alt: "Colourful spices displayed in bowls at a market stall",
    title: "A row of colour",
    body: "Every blend starts as separate ingredients. Each one is weighed, ground and sieved against the batch it belongs to.",
  },
  {
    src: "/images/gallery/gallery-01-colourful-bowls.jpg",
    alt: "Vibrant spices in colourful bowls",
    title: "Ground and blended",
    body: "Grinding is a recorded stage, not a guess, so you can see what happened to a batch before it reached your kitchen.",
  },
  {
    src: "/images/gallery/gallery-02-black-bowls.jpg",
    alt: "Assorted spices in black bowls seen from above",
    title: "Ready for the counter",
    body: "Packed against a released batch, priced by the server for your role, and traceable from the pack code.",
  },
  {
    src: "/images/gallery/gallery-05-single-spoon.jpg",
    alt: "A single wooden spoon holding a ground spice",
    title: "One spoon at a time",
    body: "Every measure of a blend is recorded, so the same flavour comes back to the same kitchen.",
  },
];

export function SpiceGallery() {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const onUpdate = useCallback(({ progress }: { progress: number }) => {
    const rail = railRef.current;
    const stage = pinRef.current;
    if (!rail || !stage || reduced) return;
    const distance = horizontalRailDistance(rail.scrollWidth, stage.clientWidth);
    stage.style.setProperty("--rail-shift", `${(progress * distance).toFixed(1)}px`);
  }, [reduced]);

  useEffect(() => {
    if (reduced && pinRef.current) {
      pinRef.current.style.setProperty("--rail-shift", "0px");
    }
  }, [reduced]);

  useScrollTimeline(pinRef, { phases: 1, disabled: reduced, onUpdate });

  return (
    <section className={`gallery${reduced ? " is-reduced" : ""}`} id="gallery" ref={sectionRef} aria-label="A look at the spices we work with">
      <div className="gallery-pin-wrap" ref={pinRef}>
        <div className="gallery-stage">
          <div className="gallery-particles" aria-hidden="true"><SpiceParticles count={reduced ? 0 : 18} seed={4242} speed={0.55}/></div>

          <div className="gallery-intro">
            <span className="eyebrow">The shelf</span>
            <h2><SplitText text="From a handful of ingredients to the pack you open." as="span" stagger={0.05}/></h2>
            <p>Illustrative photography of spices. Product images come from the live catalogue.</p>
          </div>

          <div className="gallery-rail" ref={railRef}>
            {CARDS.map((card, index) => (
              <figure className="gallery-card" key={card.src} style={{ "--card-index": index } as CSSProperties}>
                <div className="gallery-card-media">
                  <Image src={card.src} alt={card.alt} width={720} height={900} sizes="(max-width: 760px) 74vw, 30vw" className="gallery-card-image" {...imageBlurProps("dark")} />
                </div>
                <figcaption>
                  <span className="gallery-card-index">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </figcaption>
              </figure>
            ))}
            <div className="gallery-card gallery-card-end">
              <BrandLogo variant="seal" className="gallery-end-mark" alt=""/>
              <span className="eyebrow">Next</span>
              <h3>See what is actually in the catalogue.</h3>
              <p>Every product on that shelf is a real row in SpiceChain, priced for your role.</p>
              <Link className="button button-light" href="/shop">Browse the collection</Link>
            </div>
          </div>

          <div className="gallery-hint" aria-hidden="true">
            <span className="gallery-hint-line"/>
            <span>Keep scrolling</span>
          </div>
          <div className="gallery-progress" aria-hidden="true"><span /></div>
        </div>

        <div className="gallery-track" aria-hidden="true" />
      </div>

      {/* The closing panel fills the run-out below the pinned stage, so the
          section never ends on an empty band of colour. */}
      <div className="gallery-outro">
        <div className="gallery-outro-inner page-width">
          <BrandLogo variant="seal" className="gallery-outro-mark" alt="Yashoda Masale"/>
          <div>
            <span className="eyebrow">From our kitchen, with care</span>
            <h2>Rooted in the everyday. Made to bring us together.</h2>
            <p>Pick a masala, build a bag, and follow the batch behind it all the way to the pack.</p>
          </div>
          <div className="gallery-outro-actions">
            <Link className="button button-light" href="/shop">Browse the collection</Link>
            <Link className="gallery-outro-link" href="/trace">Trace a batch</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
