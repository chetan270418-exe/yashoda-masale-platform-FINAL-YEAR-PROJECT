"use client";

import Link from "next/link";
import { ArrowUpRight, Menu, ShoppingBag, X } from "lucide-react";
import { useState } from "react";
import { useAuth, useCart } from "@/components/providers";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { count } = useCart();
  const close = () => setOpen(false);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="wordmark" href="/" aria-label="Yashoda Masale home"><span className="wordmark-seal">Y</span><span>YASHODA<span className="wordmark-sub">MASALE · SPICECHAIN</span></span></Link>
        <nav className={`site-nav ${open ? "is-open" : ""}`} aria-label="Main navigation">
          <Link href="/shop" onClick={close}>Shop spices</Link>
          <Link href="/#our-story" onClick={close}>Our story</Link>
          <Link href="/trace" onClick={close}>Batch trace</Link>
          <Link className="nav-portal" href={user ? "/portal" : "/account/login"} onClick={close}>SpiceChain <ArrowUpRight size={15}/></Link>
          {user ? <button className="nav-text-button" onClick={() => { logout(); close(); }}>Sign out</button> : <Link className="nav-mobile-login" href="/account/login" onClick={close}>Sign in</Link>}
        </nav>
        <div className="header-actions">
          {user ? <Link className="header-account" href="/portal">Hi, {user.full_name.split(" ")[0]}</Link> : <Link className="header-login" href="/account/login">Sign in</Link>}
          <Link href="/cart" className="cart-link" aria-label={`Shopping bag, ${count} items`}><ShoppingBag size={19}/><span>Bag</span>{count > 0 && <b>{count}</b>}</Link>
          <button className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
        </div>
      </div>
    </header>
  </>;
}
