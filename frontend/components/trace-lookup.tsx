"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ScanLine } from "lucide-react";
import { ScanFrame } from "@/components/cinematic/scan-frame";

export function TraceLookup() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [focused, setFocused] = useState(false);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = token.trim().split("/").filter(Boolean).at(-1);
    if (value) router.push(`/trace/${encodeURIComponent(value)}`);
  }
  const scanning = focused || token.trim().length > 0;
  return <><section className="page-hero"><div className="page-hero-inner"><div className="breadcrumbs"><a href="/">Home</a> / Batch trace</div><span className="eyebrow">Know a little more</span><h1>Follow the details<br/>recorded for your pack.</h1><p>Enter the trace link or code printed on the pack to view its public batch record.</p></div></section><section className="content-section trace-lookup-section"><div className={scanning ? "trace-lookup-card is-scanning" : "trace-lookup-card"}><div className="trace-lookup-visual"><div className="trace-lookup-icon"><ScanLine size={25}/></div><ScanFrame className="trace-scan-frame"/></div><div className="trace-lookup-copy"><span className="eyebrow">SpiceChain traceability</span><h2>Where can I find my code?</h2><p>Look for the QR code on your Yashoda Masale pack. Scan it with your camera, or paste the link here.</p><form onSubmit={submit} className="trace-form"><label className="sr-only" htmlFor="trace-code">QR link or batch token</label><input id="trace-code" required value={token} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={event => setToken(event.target.value)} placeholder="Paste the QR link or token"/><button className="button button-dark">Show batch details <ArrowRight size={15}/></button></form><small>Only the public fields recorded for this batch are shown.</small></div></div></section></>;
}
