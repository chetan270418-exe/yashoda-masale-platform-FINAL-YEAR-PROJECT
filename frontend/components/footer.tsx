import Link from "next/link";
import { SplitText } from "@/components/motion/split-text";
import { SpiceParticles } from "@/components/motion/spice-particles";
import { BrandLogo } from "@/components/brand/logo";

export function SiteFooter() {
  return <>
    <footer className="site-footer">
      <div className="footer-particles" aria-hidden="true"><SpiceParticles count={18} seed={7710} speed={0.7}/></div>
      <div className="footer-inner">
        <Link className="wordmark footer-mark" href="/"><BrandLogo variant="seal" className="wordmark-seal" alt=""/><span>YASHODA<span className="wordmark-sub">MASALE · SPICECHAIN</span></span></Link>
        <p className="footer-closing"><SplitText text="Warm flavour for everyday tables." stagger={0.07}/></p>
        <div className="footer-links"><Link href="/shop">Shop</Link><Link href="/trace">Trace a batch</Link><Link href="/portal">SpiceChain portal</Link></div>
        <small>© {new Date().getFullYear()} Yashoda Masale</small>
      </div>
    </footer>
  </>;
}
