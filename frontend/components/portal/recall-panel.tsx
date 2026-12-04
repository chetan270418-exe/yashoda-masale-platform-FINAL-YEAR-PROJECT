"use client";

import { useState } from "react";
import { AlertTriangle, Check, CircleX, GitBranch, Search, ShieldAlert } from "lucide-react";
import { apiRequest, prettyDate } from "@/lib/api";
import type {
  RecallApprovalOutcome,
  RecallInvestigation,
  TraceabilityLineage,
} from "@/lib/types";
import { EmptyState, ErrorState, LoadingState } from "@/components/api-feedback";
import { useApi } from "@/components/portal/use-api";

type BatchOption = { id: string; batch_code: string; status: string };
type LotOption = { id: string; lot_code: string; supplier_name?: string; raw_material_name?: string };

export function RecallPanel({ role }: { role: string }) {
  const [refresh, setRefresh] = useState(0);
  const batches = useApi<BatchOption[]>("/production/batches?limit=100", refresh);
  const lots = useApi<LotOption[]>("/procurement/lots?limit=100", refresh);
  const recalls = useApi<RecallInvestigation[]>("/recalls?limit=50", refresh);

  const [lookupType, setLookupType] = useState<"production_batch" | "material_lot" | "order">("production_batch");
  const [lookupId, setLookupId] = useState("");
  const [lineage, setLineage] = useState<TraceabilityLineage | null>(null);
  const [lineageBusy, setLineageBusy] = useState(false);
  const [lineageError, setLineageError] = useState("");

  // Draft recall state
  const [triggerType, setTriggerType] = useState<"material_lot" | "production_batch" | "supplier">("material_lot");
  const [triggerId, setTriggerId] = useState("");
  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [severity, setSeverity] = useState<"low" | "medium" | "high" | "critical">("high");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Approval state per recall ID
  const [holdBatches, setHoldBatches] = useState<Record<string, boolean>>({});
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});

  async function runLineageLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lookupId.trim()) return;
    setLineageBusy(true);
    setLineageError("");
    try {
      const seg = lookupType === "material_lot" ? "material-lot" : lookupType === "production_batch" ? "batch" : "order";
      const data = await apiRequest<TraceabilityLineage>(`/recalls/lineage/${seg}/${encodeURIComponent(lookupId.trim())}`);
      setLineage(data);
    } catch (reasonErr) {
      setLineageError(reasonErr instanceof Error ? reasonErr.message : "Unable to load supply-chain lineage.");
      setLineage(null);
    } finally {
      setLineageBusy(false);
    }
  }

  async function createDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await apiRequest<RecallInvestigation>("/recalls", {
        method: "POST",
        body: JSON.stringify({
          trigger_type: triggerType,
          trigger_id: triggerId.trim(),
          title: title.trim() || null,
          reason: reason.trim(),
          severity,
        }),
      });
      setNotice(`Draft recall investigation ${created.recall_code} created. Owner approval is required before partner notices or batch holds execute.`);
      setTitle("");
      setReason("");
      setRefresh(v => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not draft recall investigation.");
    } finally {
      setBusy(false);
    }
  }

  async function approveRecall(recall: RecallInvestigation) {
    if (!window.confirm(`Approve ${recall.recall_code} notification drafts${holdBatches[recall.id] ? " and place affected released batches ON HOLD" : ""}?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const outcome = await apiRequest<RecallApprovalOutcome>(`/recalls/${encodeURIComponent(recall.id)}/approve`, {
        method: "POST",
        body: JSON.stringify({
          approve_notifications: true,
          hold_affected_batches: Boolean(holdBatches[recall.id]),
          approval_notes: approvalNotes[recall.id]?.trim() || null,
        }),
      });
      const heldInfo = outcome.held_batch_codes.length ? ` Held batches: ${outcome.held_batch_codes.join(", ")}.` : "";
      setNotice(`${outcome.recall.recall_code} approved (${outcome.approved_notification_count} notification drafts approved).${heldInfo}`);
      setRefresh(v => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recall approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function rejectRecall(recall: RecallInvestigation) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest<RecallInvestigation>(`/recalls/${encodeURIComponent(recall.id)}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: approvalNotes[recall.id]?.trim() || "Cancelled by owner" }),
      });
      setNotice(`${recall.recall_code} cancelled.`);
      setRefresh(v => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel recall draft.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel-stack">
      <div className="data-caveat">
        <ShieldAlert size={16}/>
        <p><strong>Bi-directional Recall Intelligence.</strong> Traces <em>Supplier → Raw Material → Lot → Batch → QC → Warehouse → Distributor → Dealer → Consumer</em>. Notification drafts and batch holds require explicit Owner approval (rules.md §8).</p>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Bi-directional Traceability</span>
            <h3>Explore full supply-chain lineage</h3>
            <p>Inspect upstream raw-material suppliers and downstream distributors, dealers, and consumers.</p>
          </div>
          <GitBranch size={20}/>
        </div>

        <form className="form-grid" onSubmit={runLineageLookup}>
          <div className="field">
            <label htmlFor="lineage-type">Trace starting from</label>
            <select id="lineage-type" value={lookupType} onChange={e => { setLookupType(e.target.value as "production_batch" | "material_lot" | "order"); setLookupId(""); }}>
              <option value="production_batch">Production Batch</option>
              <option value="material_lot">Raw Material Lot</option>
              <option value="order">Customer / Partner Order UUID</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="lineage-id">Record</label>
            {lookupType === "production_batch" && (batches.data?.length || 0) > 0 ? (
              <select id="lineage-id" required value={lookupId} onChange={e => setLookupId(e.target.value)}>
                <option value="">Choose a batch</option>
                {(batches.data || []).map(b => <option key={b.id} value={b.id}>{b.batch_code} · {b.status}</option>)}
              </select>
            ) : lookupType === "material_lot" && (lots.data?.length || 0) > 0 ? (
              <select id="lineage-id" required value={lookupId} onChange={e => setLookupId(e.target.value)}>
                <option value="">Choose a raw material lot</option>
                {(lots.data || []).map(l => <option key={l.id} value={l.id}>{l.lot_code} {l.raw_material_name ? `· ${l.raw_material_name}` : ""}</option>)}
              </select>
            ) : (
              <input id="lineage-id" required value={lookupId} onChange={e => setLookupId(e.target.value)} placeholder="Paste UUID"/>
            )}
          </div>
          <div className="field-wide">
            <button className="button button-dark" disabled={lineageBusy || !lookupId.trim()}>
              <Search size={15}/> {lineageBusy ? "Tracing chain…" : "Trace lineage"}
            </button>
          </div>
        </form>

        {lineageError && <div className="form-error" role="alert">{lineageError}</div>}

        {lineage && (
          <div className="lineage-result">
            <div className="portal-kpis">
              <div className="kpi-card"><small>Suppliers &amp; Lots</small><strong>{lineage.impact_summary.affected_suppliers_count} / {lineage.impact_summary.affected_material_lots_count}</strong></div>
              <div className="kpi-card"><small>Affected Batches</small><strong>{lineage.impact_summary.affected_batches_count}</strong></div>
              <div className="kpi-card"><small>Warehouse On-Hand</small><strong>{String(lineage.impact_summary.warehouse_on_hand_units)}</strong><span>Available: {String(lineage.impact_summary.warehouse_available_units)}</span></div>
              <div className="kpi-card"><small>Distributors · Dealers · Consumers</small><strong>{lineage.impact_summary.affected_distributors_count} · {lineage.impact_summary.affected_dealers_count} · {lineage.impact_summary.affected_consumers_count}</strong></div>
            </div>

            <div className="lineage-chain-grid">
              <div className="lineage-stage">
                <span className="eyebrow">1. Upstream Suppliers &amp; Lots</span>
                {lineage.material_lots.length ? (
                  <ul>{lineage.material_lots.map(l => <li key={l.material_lot_id}><strong>{l.lot_code}</strong><small>{l.raw_material_name || "Material"} · {l.supplier_name || "Supplier"} · Qty {l.quantity}</small></li>)}</ul>
                ) : <p className="form-note">No raw material lots linked to this batch yet.</p>}
              </div>
              <div className="lineage-stage">
                <span className="eyebrow">2. Production &amp; QC</span>
                {lineage.production_batches.length ? (
                  <ul>{lineage.production_batches.map(b => <li key={b.batch_id}><strong>{b.batch_code}</strong><small>{b.product_name} ({b.sku}) · {b.status} · Exp {prettyDate(b.expiry_date)}</small></li>)}</ul>
                ) : <p className="form-note">No batches linked.</p>}
              </div>
              <div className="lineage-stage">
                <span className="eyebrow">3. Warehouse Balances</span>
                {lineage.warehouse_balances.length ? (
                  <ul>{lineage.warehouse_balances.map((w, i) => <li key={`${w.warehouse_code}-${i}`}><strong>{w.warehouse_name}</strong><small>{w.batch_code} · On hand {w.on_hand} · Available {w.available}</small></li>)}</ul>
                ) : <p className="form-note">No warehouse balances recorded.</p>}
              </div>
              <div className="lineage-stage">
                <span className="eyebrow">4. Distributors, Dealers &amp; Consumers</span>
                {(lineage.distributors.length + lineage.dealers.length + lineage.consumers.length) > 0 ? (
                  <ul>
                    {[...lineage.distributors, ...lineage.dealers, ...lineage.consumers].map((p, idx) => (
                      <li key={`${p.full_name}-${idx}`}>
                        <strong>{p.full_name} ({p.role_name})</strong>
                        <small>{p.total_units} units across {p.order_numbers.join(", ")}</small>
                      </li>
                    ))}
                  </ul>
                ) : <p className="form-note">No orders allocated from these batches yet.</p>}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Draft Recall Investigation</span>
            <h3>Initiate an impact report &amp; notification drafts</h3>
            <p>Creates a reviewable draft without touching inventory or notifying partners until Owner approval.</p>
          </div>
          <AlertTriangle size={20}/>
        </div>

        {notice && <div className="form-success" role="status">{notice}</div>}
        {error && <div className="form-error" role="alert">{error}</div>}

        <form className="form-grid" onSubmit={createDraft}>
          <div className="field">
            <label htmlFor="rec-trigger-type">Trigger source</label>
            <select id="rec-trigger-type" value={triggerType} onChange={e => { setTriggerType(e.target.value as "material_lot" | "production_batch" | "supplier"); setTriggerId(""); }}>
              <option value="material_lot">Raw Material Lot</option>
              <option value="production_batch">Production Batch</option>
              <option value="supplier">Supplier UUID</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-trigger-id">Target record</label>
            {triggerType === "material_lot" && (lots.data?.length || 0) > 0 ? (
              <select id="rec-trigger-id" required value={triggerId} onChange={e => setTriggerId(e.target.value)}>
                <option value="">Select material lot</option>
                {(lots.data || []).map(l => <option key={l.id} value={l.id}>{l.lot_code} · {l.raw_material_name || "Material"}</option>)}
              </select>
            ) : triggerType === "production_batch" && (batches.data?.length || 0) > 0 ? (
              <select id="rec-trigger-id" required value={triggerId} onChange={e => setTriggerId(e.target.value)}>
                <option value="">Select production batch</option>
                {(batches.data || []).map(b => <option key={b.id} value={b.id}>{b.batch_code} · {b.status}</option>)}
              </select>
            ) : (
              <input id="rec-trigger-id" required value={triggerId} onChange={e => setTriggerId(e.target.value)} placeholder="Target UUID"/>
            )}
          </div>
          <div className="field">
            <label htmlFor="rec-severity">Severity</label>
            <select id="rec-severity" value={severity} onChange={e => setSeverity(e.target.value as "low" | "medium" | "high" | "critical")}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-title">Investigation title (optional)</label>
            <input id="rec-title" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g., Precautionary Chilli Moisture Hold"/>
          </div>
          <div className="field field-wide">
            <label htmlFor="rec-reason">Recall trigger reason</label>
            <textarea id="rec-reason" required minLength={5} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} placeholder="Describe the lab finding, COA discrepancy, or supplier notice"/>
          </div>
          <div className="field-wide">
            <button className="button button-dark" disabled={busy || !triggerId.trim()}>
              {busy ? "Generating draft…" : "Create recall investigation draft"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Human-in-the-loop Queue</span>
            <h3>Recall investigations &amp; notification drafts</h3>
          </div>
        </div>

        {recalls.loading ? (
          <LoadingState variant="rows" rows={2} label="Loading recall investigations"/>
        ) : recalls.error ? (
          <ErrorState message={recalls.error}/>
        ) : !recalls.data?.length ? (
          <EmptyState title="No recall investigations recorded." detail="Create a draft investigation above when tracing a lot or batch concern."/>
        ) : (
          <div className="coa-list">
            {recalls.data.map(rec => (
              <article key={rec.id} className="coa-card">
                <div className="coa-card-head">
                  <div>
                    <strong>{rec.recall_code} · {rec.title}</strong>
                    <small>{rec.trigger_type.replaceAll("_", " ")} · Severity: {rec.severity} · Created {prettyDate(rec.created_at)}</small>
                  </div>
                  <span className={`chip ${rec.status === "approved" ? "chip-success" : rec.status === "cancelled" ? "chip-danger" : "chip-warning"}`}>
                    {rec.status}
                  </span>
                </div>

                <pre className="recall-report-pre">{rec.ai_report}</pre>

                {rec.notification_drafts.length > 0 && (
                  <div className="recall-drafts">
                    <strong>Partner &amp; warehouse notification drafts ({rec.notification_drafts.length})</strong>
                    <ul>
                      {rec.notification_drafts.map((draft, i) => (
                        <li key={`${draft.recipient_id}-${i}`}>
                          <div className="coa-card-head">
                            <strong>{draft.recipient_name} ({draft.recipient_role})</strong>
                            <span className="chip">{draft.approval_status}</span>
                          </div>
                          <small>{draft.subject}</small>
                          <p>{draft.message_body}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {rec.status === "draft" ? (
                  role === "owner" ? (
                    <div className="coa-review-actions">
                      <input
                        className="coa-remarks-input"
                        placeholder="Owner approval notes (optional)"
                        value={approvalNotes[rec.id] || ""}
                        onChange={e => setApprovalNotes(prev => ({ ...prev, [rec.id]: e.target.value }))}
                      />
                      <label className="catalog-check">
                        <input
                          type="checkbox"
                          checked={Boolean(holdBatches[rec.id])}
                          onChange={e => setHoldBatches(prev => ({ ...prev, [rec.id]: e.target.checked }))}
                        />
                        <span>Place affected released batches ON HOLD immediately (blocks FEFO)</span>
                      </label>
                      <div className="inline-actions">
                        <button type="button" className="button button-dark button-small" disabled={busy} onClick={() => approveRecall(rec)}>
                          <Check size={14}/> Approve recall &amp; drafts
                        </button>
                        <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => rejectRecall(rec)}>
                          <CircleX size={14}/> Cancel draft
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="form-note">Awaiting Owner approval. Only an Owner account may approve notifications or place released batches on hold.</p>
                  )
                ) : (
                  <p className="form-note">Status: <strong>{rec.status}</strong>{rec.approved_at ? ` · Decided ${prettyDate(rec.approved_at)}` : ""}{rec.approval_notes ? ` · "${rec.approval_notes}"` : ""}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
