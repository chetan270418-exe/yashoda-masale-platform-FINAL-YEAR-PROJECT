"use client";

import Link from "next/link";
import { ArrowUpRight, Menu, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth, useCart } from "@/components/providers";
import { Magnetic } from "@/components/motion/magnetic";
import { BrandLogo } from "@/components/brand/logo";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [bumped, setBumped] = useState(false);
  const { user, logout } = useAuth();
  const { count, setOpen: setBagOpen } = useCart();
  const previousCount = useRef(count);
  const close = () => setOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (previousCount.current === count) return;
    previousCount.current = count;
    setBumped(true);
    const timer = window.setTimeout(() => setBumped(false), 480);
    return () => window.clearTimeout(timer);
  }, [count]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="site-header-inner">
        <Link className="wordmark" href="/" aria-label="Yashoda Masale home"><BrandLogo variant="seal" priority className="wordmark-seal" alt=""/><span>YASHODA<span className="wordmark-sub">MASALE · SPICECHAIN</span></span></Link>
        <nav className={`site-nav ${open ? "is-open" : ""}`} aria-label="Main navigation">
          <Link href="/shop" onClick={close}>Shop spices</Link>
          <Link href="/#journey" onClick={close}>Our journey</Link>
          <Link href="/#our-story" onClick={close}>Our story</Link>
          <Link href="/trace" onClick={close}>Batch trace</Link>
          <Link className="nav-portal" href={user ? "/portal" : "/account/login"} onClick={close}>SpiceChain <ArrowUpRight size={15}/></Link>
          {user ? <button className="nav-text-button" onClick={() => { logout(); close(); }}>Sign out</button> : <Link className="nav-mobile-login" href="/account/login" onClick={close}>Sign in</Link>}
        </nav>
        <div className="header-actions">
          {user ? <Link className="header-account" href="/portal">Hi, {user.full_name.split(" ")[0]}</Link> : <Link className="header-login" href="/account/login">Sign in</Link>}
          <Magnetic strength={5} className="cart-magnetic">
            <button className={`cart-link ${bumped ? "is-bumped" : ""}`} data-cart-target onClick={() => setBagOpen(true)} aria-label={`Open your bag, ${count} items`}><ShoppingBag size={19}/><span>Bag</span>{count > 0 && <b>{count}</b>}</button>
          </Magnetic>
          <button className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
        </div>
      </div>
    </header>
    <div className={`menu-scrim ${open ? "is-open" : ""}`} onClick={close} aria-hidden="true" />
  </>;
}
