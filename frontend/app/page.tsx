import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowRight, ArrowUpRight, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { getCategories, getProducts } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { HeroDepth } from "@/components/cinematic/hero-depth";
import { SpiceJourney } from "@/components/cinematic/spice-journey";
import { ProcessRail } from "@/components/cinematic/process-rail";
import { SpiceGallery } from "@/components/cinematic/spice-gallery";
import { SpiceMarquee } from "@/components/cinematic/spice-marquee";
import { StoryVideos } from "@/components/cinematic/scroll-video";
import { Reveal } from "@/components/motion/reveal";
import { SplitText } from "@/components/motion/split-text";
import { GoldSweep } from "@/components/motion/gold-sweep";
import { LineMask } from "@/components/motion/line-mask";
import { ScrollHighlight } from "@/components/motion/scroll-highlight";
import { Magnetic } from "@/components/motion/magnetic";
import { SpiceParticles } from "@/components/motion/spice-particles";
import { HomeCatalogue } from "@/components/home/home-catalogue";
import { ClosingCta, QualitySection, WhyChooseUs } from "@/components/home/home-sections";
import { imageBlurProps } from "@/lib/image-blur.mjs";

export const dynamic = "force-dynamic";

async function loadCatalogue(): Promise<{ products: Product[]; categories: Category[] }> {
  try {
    const [products, categories] = await Promise.all([getProducts(), getCategories()]);
    return { products, categories };
  } catch {
    return { products: [], categories: [] };
  }
}

export default async function HomePage() {
  const { products, categories } = await loadCatalogue();
  const marquee = products.slice(0, 14).map(product => ({
    label: product.name,
    note: product.category_name || undefined,
  }));

  return <>
    <section className="hero-section">
      <HeroDepth image="/images/cinematic-spices.png" alt="A warm assortment of whole spices"/>
      <div className="hero-shade"/>
      <div className="hero-particles" aria-hidden="true"><SpiceParticles count={26} seed={20261202} speed={0.8}/></div>
      <div className="hero-content page-width">
        <div className="hero-copy">
          <span className="eyebrow hero-eyebrow"><i/> A little warmth for the everyday</span>
          <h1 className="hero-title">
            <SplitText text="Good food" as="span"/>
            <br/>
            <GoldSweep>begins with</GoldSweep>
            <br/>
            <SplitText text="a little spice." as="span"/>
          </h1>
          <p>Thoughtfully ground masalas for the meals, memories and people you love.</p>
          <div className="hero-actions">
            <Magnetic strength={6}><Link className="button button-light" href="/shop">Explore the collection <ArrowRight size={17}/></Link></Magnetic>
            <Link className="hero-text-link" href="/#journey">Follow the journey <ArrowDown size={15}/></Link>
          </div>
        </div>
        <div className="hero-note"><span className="note-line"/><p>Rooted in the everyday.<br/>Made to bring us together.</p><small>YASHODA MASALE · INDIA</small></div>
      </div>
      <div className="hero-index"><span>01</span><span className="hero-index-track"/><span>03</span></div>
    </section>

    <div className="trust-strip"><div><ShieldCheck size={17}/><span>Warm, everyday flavour</span></div><i/><div><Sparkles size={16}/><span>Ground with care</span></div><i/><div><ScanLine size={16}/><span>Recorded batch details</span></div></div>

    <SpiceMarquee items={marquee}/>

    <SpiceJourney/>

    <StoryVideos/>

    <HomeCatalogue initialProducts={products} initialCategories={categories}/>

    <Reveal as="section" className="story-section" id="our-story">
      <div className="story-inner page-width">
        <div className="story-media">
          <div className="story-arch">
            <Image src="/images/story/story-01-wooden-spoons.jpg" alt="Wooden spoons holding ground spices" width={900} height={1125} sizes="(max-width: 900px) 80vw, 26vw" className="story-photo" {...imageBlurProps("dark")} />
          </div>
          <div className="story-stamp"><span>Y</span><small>For good meals<br/>and good company</small></div>
        </div>
        <div className="story-copy"><span className="eyebrow">A little about Yashoda</span><LineMask as="h2" lines={["Good things take", <GoldSweep key="time">their own time.</GoldSweep>]} /><ScrollHighlight text="Some recipes are passed down. Others are made up on a busy Tuesday. We make masalas that feel at home in both — with familiar flavours, careful grinding and a place in the everyday."/><Link className="underlined-link" href="/shop">Cook something lovely <ArrowUpRight size={16}/></Link></div>
        <div className="story-aside"><span className="story-quote-mark">“</span><p>The most memorable ingredient is the one that brings everyone back for seconds.</p><small>— YASHODA MASALE</small></div>
      </div>
    </Reveal>

    <QualitySection/>

    <ProcessRail/>

    <WhyChooseUs/>

    <SpiceGallery/>

    <Reveal as="section" className="trace-promo page-width">
      <div className="trace-promo-mark"><ScanLine size={30}/></div>
      <div><span className="eyebrow">A little more to know</span><h2>Curious about a batch?</h2><p>Scan the pack code or enter its link to see the product details recorded in SpiceChain.</p></div>
      <figure className="trace-promo-media"><Image src="/images/promo/promo-02-table-spoons.jpg" alt="Measured spoons of ground spices" width={480} height={360} sizes="220px" className="trace-promo-image" {...imageBlurProps("dark")}/></figure>
      <Link className="button button-dark" href="/trace">Trace a batch <ArrowRight size={16}/></Link>
    </Reveal>

    <ClosingCta/>

    <Reveal as="section" className="closing-band">
      <div className="closing-band-media" aria-hidden="true"><Image src="/images/promo/promo-01-dark-array.jpg" alt="" fill sizes="100vw" className="closing-band-image" {...imageBlurProps("dark")}/></div>
      <span>From our kitchen, with care.</span>
      <Link href="/shop">Bring home the flavour <ArrowUpRight size={15}/></Link>
    </Reveal>
  </>;
}
