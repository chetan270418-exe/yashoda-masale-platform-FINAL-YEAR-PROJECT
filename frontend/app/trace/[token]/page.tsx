import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CalendarDays, PackageCheck } from "lucide-react";
import { getTraceability, prettyDate } from "@/lib/api";
import type { TraceabilityRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Batch record" };

async function loadRecord(token: string): Promise<TraceabilityRecord | null> {
  try { return await getTraceability(token); } catch { return null; }
}

export default async function TraceRecordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const record = await loadRecord(token);
  if (!record) return <section className="content-section trace-not-found"><div className="trace-not-found-mark"><PackageCheck size={26}/></div><span className="eyebrow">No public record found</span><h1>We couldn’t find that batch.</h1><p>Check the QR link or token on the pack and try again. This result does not confirm whether a product is authentic.</p><Link className="button button-dark" href="/trace"><ArrowLeft size={15}/> Try another code</Link></section>;
  return <section className="content-section"><div className="trace-result trace-result-enter"><Link className="breadcrumbs trace-back" href="/trace"><ArrowLeft size={13}/> Back to trace lookup</Link><div className="trace-hero-card"><div><span className="eyebrow">Public batch record</span><h1>{record.product_name}</h1><p>Batch {record.batch_code}</p><div className="trace-meta"><div><small>Made on</small><span>{prettyDate(record.manufactured_on)}</span></div><div><small>Best before</small><span>{prettyDate(record.expires_on)}</span></div></div></div><span className="status-pill"><BadgeCheck size={13}/>{record.release_status}</span></div><div className="trace-record-note"><BadgeCheck size={16}/><p>This page shows public details recorded for the batch. A QR link by itself does not verify product authenticity.</p></div><section className="panel trace-events"><div className="panel-heading"><div><span className="eyebrow">Recorded journey</span><h2>What’s on record.</h2><p>Events and public notes recorded for this batch.</p></div></div>{record.events.length ? <ol className="timeline">{record.events.map((event,index)=><li key={`${event.event_at}-${index}`} style={{"--timeline-index":index} as React.CSSProperties}><strong>{event.event_type.replaceAll("_"," ")}</strong><p>{event.public_text}</p><time dateTime={event.event_at}>{prettyDate(event.event_at)}</time></li>)}</ol> : <p className="form-note">No public events have been recorded for this batch.</p>}</section><p className="trace-footnote"><CalendarDays size={13}/> Dates and event details reflect the public record available at the time of this visit.</p></div></section>;
}
