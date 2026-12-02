import Link from "next/link";

export function SiteFooter() {
  return <footer className="site-footer"><div className="footer-inner"><Link className="wordmark footer-mark" href="/"><span className="wordmark-seal">Y</span><span>YASHODA<span className="wordmark-sub">MASALE · SPICECHAIN</span></span></Link><p>Warm flavour for everyday tables.</p><div className="footer-links"><Link href="/shop">Shop</Link><Link href="/trace">Trace a batch</Link><Link href="/portal">SpiceChain portal</Link></div><small>© {new Date().getFullYear()} Yashoda Masale</small></div></footer>;
}
