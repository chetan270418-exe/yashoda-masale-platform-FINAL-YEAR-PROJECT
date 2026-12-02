import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { ProductGrid } from "@/components/product-grid";
import { getProducts } from "@/lib/api";
import type { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadProducts(): Promise<Product[]> {
  try { return await getProducts(); } catch { return []; }
}

export default async function HomePage() {
  const products = await loadProducts();
  return <>
    <section className="hero-section">
      <div className="hero-backdrop"><Image src="/images/cinematic-spices.png" alt="A warm assortment of whole spices" fill priority sizes="100vw" className="hero-image"/></div>
      <div className="hero-shade"/>
      <div className="hero-content page-width">
        <div className="hero-copy"><span className="eyebrow hero-eyebrow"><i/> A little warmth for the everyday</span><h1>Good food<br/><em>begins with</em><br/>a little spice.</h1><p>Thoughtfully ground masalas for the meals, memories and people you love.</p><div className="hero-actions"><Link className="button button-light" href="/shop">Explore the collection <ArrowRight size={17}/></Link><Link className="hero-text-link" href="/#our-story">Our story <ArrowDown size={15}/></Link></div></div>
        <div className="hero-note"><span className="note-line"/><p>Rooted in the everyday.<br/>Made to bring us together.</p><small>YASHODA MASALE · INDIA</small></div>
      </div>
      <div className="hero-index"><span>01</span><span className="hero-index-track"/><span>03</span></div>
    </section>

    <section className="trust-strip"><div><ShieldCheck size={17}/><span>Warm, everyday flavour</span></div><i/><div><Sparkles size={16}/><span>Ground with care</span></div><i/><div><ScanLine size={16}/><span>Recorded batch details</span></div></section>

    <section className="section section-products page-width" id="collection">
      <div className="section-heading"><div><span className="eyebrow">The Yashoda pantry</span><h2>Find your <em>favourite.</em></h2><p>Everyday staples and bold new favourites, made for your kitchen.</p></div><Link className="underlined-link" href="/shop">View all spices <ArrowUpRight size={16}/></Link></div>
      <ProductGrid products={products} limit={4} compact/>
    </section>

    <section className="story-section" id="our-story"><div className="story-inner page-width"><div className="story-stamp"><span>Y</span><small>For good meals<br/>and good company</small></div><div className="story-copy"><span className="eyebrow">A little about Yashoda</span><h2>Good things take<br/><em>their own time.</em></h2><p>Some recipes are passed down. Others are made up on a busy Tuesday. We make masalas that feel at home in both — with familiar flavours, careful grinding and a place in the everyday.</p><Link className="underlined-link" href="/shop">Cook something lovely <ArrowUpRight size={16}/></Link></div><div className="story-aside"><span className="story-quote-mark">“</span><p>The most memorable ingredient is the one that brings everyone back for seconds.</p><small>— YASHODA MASALE</small></div></div></section>

    <section className="trace-promo page-width"><div className="trace-promo-mark"><ScanLine size={30}/></div><div><span className="eyebrow">A little more to know</span><h2>Curious about a batch?</h2><p>Scan the pack code or enter its link to see the product details recorded in SpiceChain.</p></div><Link className="button button-dark" href="/trace">Trace a batch <ArrowRight size={16}/></Link></section>
    <section className="closing-band"><span>From our kitchen, with care.</span><Link href="/shop">Bring home the flavour <ArrowUpRight size={15}/></Link></section>
  </>;
}
