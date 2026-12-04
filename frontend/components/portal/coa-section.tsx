"use client";

import { useState } from "react";
import { Check, CircleX, FileCheck2, ShieldAlert, Upload } from "lucide-react";
import { apiRequest, prettyDate } from "@/lib/api";
import { arrayBufferToBase64, validateCoaFileSelection } from "@/lib/coa-utils.mjs";
import type { CoaAnalysis } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState } from "@/components/api-feedback";
import { useApi } from "@/components/portal/use-api";

type BatchOption = { id: string; batch_code: string; status: string };
type SupplierOption = { id: string; code: string; name: string };

export function CoaAssistantSection({
  batches,
  selectedBatchId,
  onReviewed,
}: {
  batches: BatchOption[];
  selectedBatchId?: string;
  onReviewed?: () => void;
}) {
  const [refresh, setRefresh] = useState(0);
  const coas = useApi<CoaAnalysis[]>("/production/coa?limit=25", refresh);
  const suppliers = useApi<SupplierOption[]>("/procurement/suppliers", refresh);

  const [batchId, setBatchId] = useState(selectedBatchId || "");
  const [supplierId, setSupplierId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewRemarks, setReviewRemarks] = useState<Record<string, string>>({});
  const [recordChecksFlag, setRecordChecksFlag] = useState<Record<string, boolean>>({});

  async function uploadCoa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const check = validateCoaFileSelection(file);
    if (!check.valid || !file) {
      setError(check.error);
      return;
    }
    setBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const contentBase64 = arrayBufferToBase64(buffer);
      await apiRequest<CoaAnalysis>("/production/coa/analyze", {
        method: "POST",
        body: JSON.stringify({
          filename: file.name,
          content_type: file.type || null,
          content_base64: contentBase64,
          batch_id: batchId || null,
          supplier_id: supplierId || null,
        }),
      });
      setNotice("COA uploaded and analyzed. Human QC review is required before acceptance.");
      setFile(null);
      setRefresh(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "COA upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(coa: CoaAnalysis, decision: "approved" | "rejected") {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest<CoaAnalysis>(`/production/coa/${encodeURIComponent(coa.id)}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          review_remarks: reviewRemarks[coa.id]?.trim() || null,
          record_quality_checks: Boolean(recordChecksFlag[coa.id]),
        }),
      });
      setNotice(`COA '${coa.original_filename}' marked ${decision} by QC.`);
      setRefresh(v => v + 1);
      onReviewed?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to record COA review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">AI Quality Intelligence Assistant</span>
          <h3>Supplier Certificate of Analysis (COA) Review</h3>
          <p>Magic-byte validated PDF, PNG, or JPEG upload (max 5 MB). Extracted test values are compared against configured QualityParameters for mandatory human QC sign-off.</p>
        </div>
        <FileCheck2 size={20}/>
      </div>

      <div className="data-caveat">
        <ShieldAlert size={16}/>
        <p><strong>Review required.</strong> AI extraction never certifies food safety from photos or incomplete documents, and placeholder parameters without sponsor limits remain unconfirmed.</p>
      </div>

      <form className="form-grid" onSubmit={uploadCoa}>
        <div className="field">
          <label htmlFor="coa-file">Certificate file (PDF / PNG / JPEG ≤ 5 MB)</label>
          <input
            id="coa-file"
            type="file"
            accept=".pdf,image/png,image/jpeg"
            required
            onChange={e => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="field">
          <label htmlFor="coa-batch">Link production batch (optional)</label>
          <select id="coa-batch" value={batchId} onChange={e => setBatchId(e.target.value)}>
            <option value="">No batch linked</option>
            {batches.map(b => (
              <option key={b.id} value={b.id}>{b.batch_code} · {b.status}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="coa-supplier">Supplier (optional)</label>
          <select id="coa-supplier" value={supplierId} onChange={e => setSupplierId(e.target.value)}>
            <option value="">Select supplier</option>
            {(suppliers.data || []).map(s => (
              <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
            ))}
          </select>
        </div>
        <div className="field-wide">
          <button className="button button-dark" disabled={busy || !file}>
            <Upload size={15}/> {busy ? "Validating & analyzing…" : "Upload & extract COA"}
          </button>
        </div>
      </form>

      {notice && <div className="form-success" role="status">{notice}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}

      <div className="separator"/>
      {coas.loading ? (
        <LoadingState variant="rows" rows={2} label="Loading COA reviews"/>
      ) : coas.error ? (
        <ErrorState message={coas.error}/>
      ) : !coas.data?.length ? (
        <EmptyState title="No COA documents uploaded yet." detail="Upload a supplier PDF or certificate image above to start an AI-assisted QC review."/>
      ) : (
        <div className="coa-list">
          {coas.data.map(coa => (
            <article key={coa.id} className="coa-card">
              <div className="coa-card-head">
                <div>
                  <strong>{coa.original_filename}</strong>
                  <small>{coa.content_type} · {(coa.file_size_bytes / 1024).toFixed(1)} KB · Uploaded {prettyDate(coa.created_at)}</small>
                </div>
                <span className={`chip ${coa.overall_status === "approved" ? "chip-success" : coa.overall_status === "rejected" ? "chip-danger" : "chip-warning"}`}>
                  {coa.overall_status.replaceAll("_", " ")}
                </span>
              </div>

              <p className="coa-summary">{coa.ai_summary}</p>
              <div className="coa-safety-note">
                <ShieldAlert size={14}/>
                <span>{coa.safety_warning}</span>
              </div>

              <div className="coa-meta-grid">
                <div><small>Product</small><strong>{coa.extracted_data.product || "—"}</strong></div>
                <div><small>Supplier</small><strong>{coa.extracted_data.supplier || "—"}</strong></div>
                <div><small>Batch code</small><strong>{coa.extracted_data.batch_code || "—"}</strong></div>
                <div><small>Test date</small><strong>{coa.extracted_data.test_date || "—"}</strong></div>
                <div><small>Expiry</small><strong>{coa.extracted_data.expiry_date || "—"}</strong></div>
                <div><small>Laboratory</small><strong>{coa.extracted_data.lab_name || "—"}{coa.extracted_data.lab_accreditation ? ` (${coa.extracted_data.lab_accreditation})` : ""}</strong></div>
              </div>

              {Array.isArray(coa.extracted_data.contaminants) && coa.extracted_data.contaminants.length > 0 && (
                <div className="coa-contaminants">
                  <small>Contaminant checks extracted:</small>
                  <div className="coa-pill-row">
                    {coa.extracted_data.contaminants.map((c, idx) => (
                      <span key={`${c.name}-${idx}`} className="chip">{c.name}: {c.result}</span>
                    ))}
                  </div>
                </div>
              )}

              {coa.threshold_comparison.length > 0 && (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Parameter</th>
                        <th>COA Value</th>
                        <th>Configured Range</th>
                        <th>Comparison</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coa.threshold_comparison.map((row, idx) => (
                        <tr key={`${row.code}-${idx}`}>
                          <td><strong>{row.name}</strong><small className="table-subline">{row.code}</small></td>
                          <td>{row.measured_value ? `${row.measured_value} ${row.unit}` : "Not reported"}</td>
                          <td>{row.is_placeholder ? "Placeholder (unconfirmed)" : `${row.min_value ?? "—"} – ${row.max_value ?? "—"} ${row.unit}`}</td>
                          <td><span className={`chip ${row.comparison_status === "within_limit" ? "chip-success" : row.comparison_status === "out_of_range" ? "chip-danger" : "chip-warning"}`}>{row.comparison_status.replaceAll("_", " ")}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {coa.overall_status === "review_required" ? (
                <div className="coa-review-actions">
                  <input
                    className="coa-remarks-input"
                    placeholder="QC reviewer remarks (optional)"
                    value={reviewRemarks[coa.id] || ""}
                    onChange={e => setReviewRemarks(prev => ({ ...prev, [coa.id]: e.target.value }))}
                  />
                  {coa.batch_id && (
                    <label className="catalog-check">
                      <input
                        type="checkbox"
                        checked={Boolean(recordChecksFlag[coa.id])}
                        onChange={e => setRecordChecksFlag(prev => ({ ...prev, [coa.id]: e.target.checked }))}
                      />
                      <span>Copy matched values to batch quality checks</span>
                    </label>
                  )}
                  <div className="inline-actions">
                    <button type="button" className="button button-dark button-small" disabled={busy} onClick={() => submitReview(coa, "approved")}>
                      <Check size={14}/> Approve COA (Human QC)
                    </button>
                    <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => submitReview(coa, "rejected")}>
                      <CircleX size={14}/> Reject COA
                    </button>
                  </div>
                </div>
              ) : (
                <p className="form-note">QC decision: <strong>{coa.overall_status}</strong> {coa.reviewed_at ? `on ${prettyDate(coa.reviewed_at)}` : ""}{coa.review_remarks ? ` · "${coa.review_remarks}"` : ""}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
