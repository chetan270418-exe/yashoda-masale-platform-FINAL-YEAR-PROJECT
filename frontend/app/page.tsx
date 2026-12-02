import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowRight, ArrowUpRight, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { ProductGrid } from "@/components/product-grid";
import { getProducts } from "@/lib/api";
import type { Product } from "@/lib/types";
import { HeroDepth } from "@/components/cinematic/hero-depth";
import { SpiceJourney } from "@/components/cinematic/spice-journey";
import { ProcessRail } from "@/components/cinematic/process-rail";
import { SpiceGallery } from "@/components/cinematic/spice-gallery";
import { Reveal } from "@/components/motion/reveal";
import { SplitText } from "@/components/motion/split-text";
import { Magnetic } from "@/components/motion/magnetic";
import { SpiceParticles } from "@/components/motion/spice-particles";

export const dynamic = "force-dynamic";

async function loadProducts(): Promise<Product[]> {
  try { return await getProducts(); } catch { return []; }
}

export default async function HomePage() {
  const products = await loadProducts();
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
            <em><SplitText text="begins with" as="span"/></em>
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

    <SpiceJourney/>

    <Reveal as="section" className="section section-products page-width" id="collection">
      <div className="section-heading"><div><span className="eyebrow">The Yashoda pantry</span><h2>Find your <em>favourite.</em></h2><p>Everyday staples and bold new favourites, made for your kitchen.</p></div><Link className="underlined-link" href="/shop">View all spices <ArrowUpRight size={16}/></Link></div>
      <ProductGrid products={products} limit={4} compact/>
    </Reveal>

    <Reveal as="section" className="story-section" id="our-story">
      <div className="story-inner page-width">
        <div className="story-media">
          <div className="story-arch">
            <Image src="/images/story/story-01-wooden-spoons.jpg" alt="Wooden spoons holding ground spices" width={900} height={1125} sizes="(max-width: 900px) 80vw, 26vw" className="story-photo" />
          </div>
          <div className="story-stamp"><span>Y</span><small>For good meals<br/>and good company</small></div>
        </div>
        <div className="story-copy"><span className="eyebrow">A little about Yashoda</span><h2>Good things take<br/><em>their own time.</em></h2><p>Some recipes are passed down. Others are made up on a busy Tuesday. We make masalas that feel at home in both — with familiar flavours, careful grinding and a place in the everyday.</p><Link className="underlined-link" href="/shop">Cook something lovely <ArrowUpRight size={16}/></Link></div>
        <div className="story-aside"><span className="story-quote-mark">“</span><p>The most memorable ingredient is the one that brings everyone back for seconds.</p><small>— YASHODA MASALE</small></div>
      </div>
    </Reveal>

    <ProcessRail/>

    <SpiceGallery/>

    <Reveal as="section" className="trace-promo page-width">
      <div className="trace-promo-mark"><ScanLine size={30}/></div>
      <div><span className="eyebrow">A little more to know</span><h2>Curious about a batch?</h2><p>Scan the pack code or enter its link to see the product details recorded in SpiceChain.</p></div>
      <figure className="trace-promo-media"><Image src="/images/promo/promo-02-table-spoons.jpg" alt="Measured spoons of ground spices" width={480} height={360} sizes="220px" className="trace-promo-image"/></figure>
      <Link className="button button-dark" href="/trace">Trace a batch <ArrowRight size={16}/></Link>
    </Reveal>

    <Reveal as="section" className="closing-band">
      <div className="closing-band-media" aria-hidden="true"><Image src="/images/promo/promo-01-dark-array.jpg" alt="" fill sizes="100vw" className="closing-band-image"/></div>
      <span>From our kitchen, with care.</span>
      <Link href="/shop">Bring home the flavour <ArrowUpRight size={15}/></Link>
    </Reveal>
  </>;
}
