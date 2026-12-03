import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowUpRight, Check, Leaf, Scale, Truck } from "lucide-react";
import { GoldSweep } from "@/components/motion/gold-sweep";
import { ImageMask } from "@/components/motion/image-mask";
import { LineMask } from "@/components/motion/line-mask";
import { ParallaxImage } from "@/components/motion/parallax-image";
import { Reveal } from "@/components/motion/reveal";
import { ScrollHighlight } from "@/components/motion/scroll-highlight";
import { SplitText } from "@/components/motion/split-text";
import { getCategoryMedia } from "@/lib/category-images";
import { imageBlurProps } from "@/lib/image-blur.mjs";
import type { Category } from "@/lib/types";

const DEFAULT_CATEGORIES: Array<{ id?: string; name: string; copy: string }> = [
  {
    name: "Blended Masalas",
    copy: "Ready-ground blends for the dishes you cook most weeks.",
  },
  {
    name: "Pure Spices",
    copy: "Single spices ground to order, for the cook who measures twice.",
  },
  {
    name: "Whole Spices",
    copy: "Whole spices with their aroma still intact.",
  },
];

const CATEGORY_COPY: Record<string, string> = {
  "Blended Masalas": "Ready-ground blends for the dishes you cook most weeks.",
  "Masala Blends": "Signature regional spice blends ground in recorded batches.",
  Powders: "Fine single-origin turmeric, chilli and coriander powders.",
  "Pure Spices": "Single spices ground to order, for the cook who measures twice.",
  Seasonings: "Whole and toasted seasoning spices for everyday tempering.",
  "Whole Spices": "Whole spices with their aroma still intact.",
};

const QUALITY_POINTS = [
  {
    icon: Scale,
    title: "Measured, not guessed",
    copy: "Quality parameters and the decision they produced are written to the batch before anything is released.",
  },
  {
    icon: Check,
    title: "Released means released",
    copy: "A batch that has not been released never becomes sellable stock. The rule lives in the database, not on a screen.",
  },
  {
    icon: Truck,
    title: "Followed to your door",
    copy: "Packing, dispatch and delivery are recorded against the order, so the story follows the pack.",
  },
  {
    icon: Leaf,
    title: "One honest record",
    copy: "A pack opens a batch record. What you read is what was recorded — never a marketing claim.",
  },
];

const REASONS = [
  {
    title: "Everyday first",
    copy: "The range is built around the meals that repeat: a weekday curry, a Sunday slow-cook, a quick fried rice.",
  },
  {
    title: "Small-batch grinding",
    copy: "Grinding is a recorded stage of the batch, so a blend has a date and a place in the process.",
  },
  {
    title: "Priced for your role",
    copy: "The catalogue shows the price for the account you signed in with. The server decides, not the page.",
  },
  {
    title: "A code that opens something",
    copy: "Scan the pack and the recorded batch appears. It is information, not decoration.",
  },
];

export function CategoryRow({ categories = [] }: { categories?: Category[] }) {
  const items = categories.length
    ? categories.map(cat => ({
        id: cat.id,
        name: cat.name,
        copy: cat.description?.trim() || CATEGORY_COPY[cat.name] || "Backed by recorded batch traceability in SpiceChain.",
      }))
    : DEFAULT_CATEGORIES;
  const familyLabel = items.length === 1 ? "One family" : items.length === 3 ? "Three families" : `${items.length} spice families`;

  return (
    <section className="home-categories page-width" aria-labelledby="home-categories-title">
      <Reveal className="home-section-head">
        <span className="eyebrow">{familyLabel}</span>
        <LineMask as="h2" id="home-categories-title" lines={[<Fragment key="cat-head">Start with what you <GoldSweep>cook.</GoldSweep></Fragment>]}/>
        <ScrollHighlight text="Every family is backed by the same recorded batch, from the raw lot to the pack."/>
      </Reveal>
      <div className="home-category-grid">
        {items.map((category, index) => {
          const { image, alt } = getCategoryMedia(category.name, index);
          const href = category.id ? `/shop?category=${encodeURIComponent(category.id)}` : "/shop";
          return (
            <article key={category.id || category.name} className="home-category">
              <Link href={href} className="home-category-link">
                <ImageMask delay={Math.min(index, 5) * 0.06}>
                  <ParallaxImage src={image} alt={alt} sizes="(max-width: 760px) 88vw, 30vw" strength={0.12} blurTone="dark"/>
                </ImageMask>
                <span className="home-category-body">
                  <span className="home-category-name">{category.name}</span>
                  <span className="home-category-copy">{category.copy}</span>
                  <span className="home-category-go">Browse <ArrowUpRight size={15}/></span>
                </span>
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function QualitySection() {
  return (
    <section className="quality-section" aria-labelledby="quality-title">
      <div className="page-width quality-inner">
        <Reveal className="quality-head">
          <span className="eyebrow">How we hold the bar</span>
          <LineMask as="h2" id="quality-title" lines={[<Fragment key="q1">Quality is a <GoldSweep>record,</GoldSweep></Fragment>, "not a promise."]}/>
          <ScrollHighlight text="These four things are enforced by SpiceChain itself, not by a page."/>
        </Reveal>
        <div className="quality-grid">
          {QUALITY_POINTS.map((point, index) => {
            const Icon = point.icon;
            return (
              <Reveal as="article" key={point.title} className="quality-card" delay={index * 0.09}>
                <span className="quality-icon"><Icon size={19}/></span>
                <h3>{point.title}</h3>
                <p>{point.copy}</p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function WhyChooseUs() {
  return (
    <section className="why-section page-width" aria-labelledby="why-title">
      <Reveal className="home-section-head">
        <span className="eyebrow">Why here</span>
        <LineMask as="h2" id="why-title" lines={[<Fragment key="why1">Four reasons to <GoldSweep>stay curious.</GoldSweep></Fragment>]}/>
      </Reveal>
      <div className="why-grid">
        {REASONS.map((reason, index) => (
          <Reveal as="article" key={reason.title} className="why-card" delay={index * 0.08}>
            <span className="why-index">{String(index + 1).padStart(2, "0")}</span>
            <h3>{reason.title}</h3>
            <p>{reason.copy}</p>
          </Reveal>
        ))}
      </div>
      <Reveal className="why-cta" delay={0.2}>
        <SplitText text="Open the catalogue and find your next favourite." as="span" stagger={0.03}/>
        <Link className="button button-dark" href="/shop">Browse the collection <ArrowUpRight size={16}/></Link>
      </Reveal>
    </section>
  );
}

export function ClosingCta() {
  return (
    <section className="closing-cta page-width">
      <div className="closing-cta-inner">
        <Image src="/images/promo/promo-03-cooked-table.jpg" alt="A table laid with spices and a warm meal" fill sizes="(max-width: 900px) 100vw, 1200px" className="closing-cta-image" {...imageBlurProps("dark")}/>
        <div className="closing-cta-shade"/>
        <div className="closing-cta-copy">
          <span className="eyebrow">Ready when you are</span>
          <LineMask as="h2" lines={[<Fragment key="close1">Bring the flavour <GoldSweep>home.</GoldSweep></Fragment>]}/>
          <p>Pick a masala, build a bag, and follow the batch behind it.</p>
          <div className="closing-cta-actions">
            <Link className="button button-light" href="/shop">Shop the collection</Link>
            <Link className="closing-cta-link" href="/trace">Trace a batch</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
