"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowDownToLine, ArrowRight, Check, CircleHelp, CircleX, ClipboardCheck, ScanLine, Send, ShieldAlert, Sparkles } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest, API_BASE, formatINR, prettyDate, readToken, UNAUTHORIZED_EVENT, writeToken } from "@/lib/api";
import { formatPaymentMethodLabel, formatShippingSummary } from "@/lib/checkout-utils.mjs";
import { buildForecastChartGeometry, formatWapePercent } from "@/lib/forecast-utils.mjs";
import type { BatchMaterialLot, Invoice, Order, Product } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState } from "@/components/api-feedback";
import type { LoadingVariant } from "@/components/api-feedback";
import { TypedText } from "@/components/motion/typed-text";
import { CoaAssistantSection } from "@/components/portal/coa-section";
import { useApi } from "@/components/portal/use-api";
import { useCart } from "@/components/providers";

type SalesGroup = { group_key: string; label: string; revenue: string | number; units_sold: string | number; order_count: number; line_count: number };
type SalesSummary = { period: string; group_by: string; start_date: string | null; end_date: string | null; total_revenue: string | number; total_units_sold: string | number; total_order_count: number; total_line_count: number; groups: SalesGroup[] };
type SlowMover = { variant_id: string; sku: string; product_name: string; units_sold: string | number; revenue: string | number; order_count: number; last_sold_on: string | null; available_stock: string | number; earliest_expiring_batch_code: string | null; earliest_expiry_date: string | null };
type Forecast = { id: string; model: string; mae: string | number; rmse: string | number; mape: string | number | null; wape?: string | number | null; test_period: string; notes: string | null; mase: string | number | null };
type ForecastSeries = { variant_id: string; sku: string; product_name: string; is_synthetic: boolean; data_source_note: string; recommended_model: string; series: Array<{ period: string; actual_quantity: string | number | null; is_train: boolean | null; predictions: Record<string, string | number> }> };
type Recommendation = { variant_id: string; sku: string; product_name: string; available_stock: number; monthly_forecast: number; predicted_monthly_demand?: number; expected_shortfall?: number; recommended_action?: string; daily_demand: number; lead_time_days: number; safety_stock: number; reorder_point: number; reorder_needed: boolean; recommended_order_quantity: number; forecast_source?: string; earliest_expiry_date?: string | null; expiring_stock_30d?: number; supplier_name?: string | null; explanation?: string };
type MaterialLotOption = { id: string; lot_code: string; raw_material_name?: string | null; supplier_name?: string | null; quantity: string | number };
type ExpiryItem = { batch_code: string; variant_id: string; sku: string; product_name: string; warehouse_id: string; warehouse_name: string; expiry_date: string; days_until_expiry: number; available_quantity: string | number };
type ExpiryResponse = { days_ahead: number; total: number; items: ExpiryItem[] };
type LowStockItem = { variant_id: string; sku: string; product_name: string; pack_size_g: number; total_available: string | number; threshold: string | number; status_flag: string };
type LowStockResponse = { threshold: string | number; total: number; items: LowStockItem[] };
type WarehouseOption = { id: string; code: string; name: string; is_primary: boolean; is_active: boolean };
type InventoryBalance = { balance_id: string; warehouse_id: string; warehouse_code: string; warehouse_name: string; warehouse_is_active: boolean; batch_id: string; batch_code: string; batch_status: string; expiry_date: string; variant_id: string; sku: string; product_name: string; on_hand: string | number; reserved: string | number; available: string | number };
type InventoryBalanceList = { total: number; limit: number; offset: number; items: InventoryBalance[] };
type InventoryBatchOption = { batch_id: string; batch_code: string; batch_status: string; expiry_date: string; variant_id: string; sku: string; product_name: string };
type InventoryBatchOptionList = { total: number; limit: number; offset: number; items: InventoryBatchOption[] };
type StockMovement = { id: string; warehouse_id: string; warehouse_code: string; warehouse_name: string; batch_id: string; batch_code: string; movement_type: string; quantity: string | number; reference_type: string; reference_id: string; reason_category: string | null; notes: string | null; created_at: string };
type StockMovementList = { total: number; limit: number; offset: number; items: StockMovement[] };
type Batch = { id: string; batch_code: string; variant_id: string; planned_qty: string | number | null; actual_qty: string | number | null; manufactured_at: string | null; expiry_date: string; status: string; stages: Array<{ id: string; stage_name: string; status: string; sequence: number; notes: string | null }> };
type ProductionPlan = { id: string; plan_no: string; variant_id: string; planned_qty: string | number; planned_start: string; planned_end: string; status: string; notes: string | null };
type QualityParameter = { id: string; code: string; name: string; unit: string; min_value: string | number | null; max_value: string | number | null; is_placeholder: boolean; is_active: boolean };
type QualityStatus = { batch_id: string; batch_status: string; released_allowed: boolean; parameters: Array<{ parameter_id: string; code: string; name: string; unit: string; is_placeholder: boolean; checked: boolean; measured_value: string | number | null; passed: boolean | null; checked_at: string | null }>; outstanding: string[]; failed: string[] };
type TraceToken = { batch_id: string; batch_code: string; public_token: string; issued_at: string; rotated: boolean };
type Scan = { id: string; batch_id: string | null; result: string; token_fingerprint: string; ip_fingerprint: string; scanned_at: string };
type ScanResponse = { total: number; items: Scan[] };
type Shipment = { id: string; order_id: string; shipment_number: string; carrier: string; tracking_ref: string | null; status: string; dispatched_at: string | null; delivered_at: string | null; notes: string | null; events: Array<{ id: string; event_type: string; location: string | null; description: string; event_at: string }> };
type ChatResponse = { answer: string; sources: Array<{ document: string; section: string; excerpt: string }>; cited_sources: Array<{ document: string; section: string; excerpt: string }>; invalid_citations: number };
type AgentResponse = { message: string; tool_used: string | null; result: Record<string, unknown> | null };
type ApprovalResponse = { draft_id: string; status: string; message: string; order_id: string | null; reservation_status: string; reservation_message: string | null };

function PageState<T>({
  loading,
  error,
  data,
  emptyTitle,
  emptyDetail,
  emptyAction,
  loadingVariant = "bar",
  loadingLabel,
  children,
}: {
  loading: boolean;
  error: string;
  data: T | null;
  emptyTitle: string;
  emptyDetail: string;
  emptyAction?: React.ReactNode;
  loadingVariant?: LoadingVariant;
  loadingLabel?: string;
  children: (value: T) => React.ReactNode;
}) {
  if (loading) return <LoadingState variant={loadingVariant} label={loadingLabel}/>;
  if (error) return <ErrorState message={error}/>;
  if (data === null) return <EmptyState title={emptyTitle} detail={emptyDetail} action={emptyAction}/>;
  if (Array.isArray(data) && data.length === 0) return <EmptyState title={emptyTitle} detail={emptyDetail} action={emptyAction}/>;
  return <>{children(data)}</>;
}

function Chip({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const tone = ["released", "delivered", "paid", "passed", "found"].includes(normalized) ? "chip-success" : ["on_hold", "pending", "quality_pending", "packed", "draft", "unpaid"].includes(normalized) ? "chip-warning" : ["rejected", "cancelled", "not_found", "failed"].includes(normalized) ? "chip-danger" : "";
  return <span className={`chip ${tone}`}>{value.replaceAll("_", " ")}</span>;
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="kpi-card"><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</div>;
}

export function AnalyticsPanel({ compact = false }: { compact?: boolean }) {
  const [period, setPeriod] = useState("last_30_days");
  const [groupBy, setGroupBy] = useState("product");
  const path = `/analytics/sales-summary?period=${period}&group_by=${groupBy}`;
  const sales = useApi<SalesSummary>(path);
  const slow = useApi<{ period: string; total_variants: number; items: SlowMover[] }>(`/analytics/slow-movers?period=${period}&limit=8`);
  const [csvError, setCsvError] = useState("");

  async function downloadCsv() {
    setCsvError("");
    try {
      const token = readToken();
      const response = await fetch(`${API_BASE}/analytics/sales-summary.csv?period=${period}&group_by=${groupBy}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (response.status === 401 && token) {
        writeToken(null);
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      if (!response.ok) throw new Error(`CSV export failed (${response.status}).`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = `sales-summary-${groupBy}-${period}.csv`; link.click(); URL.revokeObjectURL(url);
    } catch (error) { setCsvError(error instanceof Error ? error.message : "CSV export is unavailable."); }
  }

  return <div className="panel-stack"><div className="filter-bar"><label><span>Reporting window</span><select value={period} onChange={event => setPeriod(event.target.value)}><option value="last_7_days">Last 7 days</option><option value="last_30_days">Last 30 days</option><option value="last_90_days">Last 90 days</option><option value="all_time">All time</option></select></label><label><span>Group by</span><select value={groupBy} onChange={event => setGroupBy(event.target.value)}><option value="product">Product</option><option value="variant">Variant</option><option value="category">Category</option></select></label>{!compact && <button className="button button-outline button-small" onClick={downloadCsv}><ArrowDownToLine size={14}/> Download CSV</button>}</div>
    {csvError && <div className="form-error">{csvError}</div>}
    <PageState loading={sales.loading} loadingVariant="metrics" error={sales.error} data={sales.data} emptyTitle="No sales in this window." emptyDetail="The selected period has no order-backed sales records." emptyAction={period !== "all_time" ? <button type="button" className="button button-outline button-small" onClick={() => setPeriod("all_time")}>View all time</button> : <Link className="button button-outline button-small" href="/portal/orders">View orders</Link>}>{summary => <><div className="portal-kpis"><Kpi label="Recorded revenue" value={formatINR(summary.total_revenue)}/><Kpi label="Units sold" value={String(summary.total_units_sold)}/><Kpi label="Orders" value={String(summary.total_order_count)}/><Kpi label="Line items" value={String(summary.total_line_count)}/></div><div className="portal-cards"><div className="chart-box"><h3>Revenue by {summary.group_by}</h3><p>{summary.start_date || "All recorded dates"} {summary.end_date ? `— ${summary.end_date}` : ""}</p>{summary.groups.length ? <div className="chart-bars">{summary.groups.slice(0,7).map((group, index) => { const top = Math.max(...summary.groups.slice(0,7).map(row => Number(row.revenue)),1); const height = Math.max(4,Number(group.revenue)/top*100); return <div className="chart-bar-item" key={`${group.group_key}-${index}`}><div className="chart-bar" style={{height:`${height}%`}} title={formatINR(group.revenue)}/><span>{group.label.slice(0,14)}</span></div>; })}</div> : <p className="chart-empty">No groups returned for this window.</p>}</div><div className="dashboard-callout"><span className="eyebrow">Order-backed data</span><h2>Numbers from recorded orders.</h2><p>These totals use the backend summary. Cancelled orders are excluded by the analytics service.</p></div></div></>}</PageState>
    {!compact && <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Product movement</span><h3>Slow movers</h3><p>Sellable stock and latest recorded movement, as returned by the owner analytics endpoint.</p></div></div><PageState loading={slow.loading} loadingVariant="table" error={slow.error} data={slow.data?.items || null} emptyTitle="No slow-mover records." emptyDetail="The service returned no product rows for this period." emptyAction={period !== "all_time" ? <button type="button" className="button button-outline button-small" onClick={() => setPeriod("all_time")}>Check all time</button> : <button type="button" className="button button-outline button-small" onClick={() => slow.reload()}>Refresh</button>}>{items => <Table headers={["Product / SKU","Units","Revenue","Available stock","Earliest expiry"]}>{items.map(item => <tr key={item.variant_id}><td><strong>{item.product_name}</strong><small className="table-subline">{item.sku}</small></td><td>{item.units_sold}</td><td>{formatINR(item.revenue)}</td><td>{item.available_stock}</td><td>{item.earliest_expiry_date ? `${item.earliest_expiring_batch_code || "Batch"} · ${prettyDate(item.earliest_expiry_date)}` : "—"}</td></tr>)}</Table>}</PageState></section>}
  </div>;
}

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="data-table-wrap"><table className="data-table"><thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export function OrdersPanel({ compact = false }: { compact?: boolean }) {
  const { data, error, loading } = useApi<Order[]>("/orders?limit=50");
  const { addBatch } = useCart();
  const router = useRouter();
  const [trackingOrder, setTrackingOrder] = useState("");

  function repeatOrder(order: Order) {
    if (!order.items.length) return;
    addBatch(
      order.items.map(item => ({ variantId: item.variant_id, quantity: Number(item.quantity) })),
      `Added ${order.items.length} ${order.items.length === 1 ? "item" : "items"} from ${order.order_number} to your bag.`,
    );
    router.push("/cart");
  }

  const ORDER_STAGES = ["pending", "reserved", "packed", "dispatched", "delivered"] as const;

  return <PageState loading={loading} loadingVariant="table" error={error} data={data} emptyTitle="No orders to show yet." emptyDetail="New orders created by your account will appear here." emptyAction={<Link className="button button-dark button-small" href="/shop">Explore the shop</Link>}>{orders => {
    const trackedOrder = orders.find(o => o.id === trackingOrder) || null;
    return <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Order history</span><h3>{compact ? "Recent orders" : "Your orders"}</h3><p>Order status, delivery destination, and payment method are read from the order service.</p></div>{!compact && <Link className="button button-outline button-small" href="/shop">Build an order <ArrowRight size={14}/></Link>}</div><Table headers={compact ? ["Order","Placed","Status","Total"] : ["Order","Placed","Status","Delivery & payment","Items","Total","Actions"]}>{orders.map(order => <tr key={order.id}><td><strong>{order.order_number}</strong><small className="table-subline">{order.order_type}</small></td><td>{prettyDate(order.created_at)}</td><td><Chip value={order.status}/></td>{!compact && <td><span>{formatShippingSummary(order) || "Standard order"}</span><small className="table-subline">{formatPaymentMethodLabel(order.payment_method_preference)}</small></td>}{!compact && <td>{order.items.reduce((sum,item)=>sum+Number(item.quantity),0)}</td>}<td>{formatINR(order.total_amount)}</td>{!compact && <td><div className="order-actions"><button className="text-action" onClick={()=>setTrackingOrder(trackingOrder===order.id?"":order.id)}>{trackingOrder===order.id?"Hide tracking":"Track shipment"}</button><button className="text-action" disabled={!order.items.length} onClick={()=>repeatOrder(order)}>Repeat order</button></div></td>}</tr>)}</Table>{trackedOrder && <ShipmentDetails order={trackedOrder} stages={ORDER_STAGES}/>}</section>;
  }}</PageState>;
}

function ShipmentDetails({ order, stages }: { order: Order; stages: readonly string[] }) {
  const { data, error, loading } = useApi<Shipment[]>(`/orders/${encodeURIComponent(order.id)}/shipments`);
  const activeIndex = stages.indexOf(order.status.toLowerCase());
  const progressRatio = activeIndex >= 0 ? activeIndex / (stages.length - 1) : 0;

  return <section className="shipment-details">
    <div className="panel-heading"><div><span className="eyebrow">Order &amp; delivery progress</span><h3>Tracking {order.order_number}</h3></div><Chip value={order.status}/></div>
    {activeIndex >= 0 && (
      <div className="order-progress-wrap" aria-label={`Order progress: ${order.status}`}>
        <div className="order-progress-track">
          <span className="order-progress-fill" style={{ "--order-progress": String(progressRatio) } as React.CSSProperties}/>
        </div>
        <ol className="order-progress-steps">
          {stages.map((stage, idx) => {
            const stateClass = idx < activeIndex ? "is-done" : idx === activeIndex ? "is-current" : "";
            return <li key={stage} className={stateClass}><span className="order-step-dot"/><span>{stage}</span></li>;
          })}
        </ol>
      </div>
    )}
    <PageState loading={loading} loadingVariant="rows" error={error} data={data} emptyTitle="No shipment details yet." emptyDetail="The order has no shipment record in the backend yet." emptyAction={<Link className="button button-outline button-small" href="/portal/invoices">View invoices</Link>}>{shipments => <div className="shipment-list">{shipments.map(shipment=><article className="shipment-card" key={shipment.id}><div className="shipment-card-heading"><div><strong>{shipment.shipment_number}</strong><small>{shipment.carrier}{shipment.tracking_ref?` · ${shipment.tracking_ref}`:""}</small></div><Chip value={shipment.status}/></div>{shipment.events.length?<ol className="timeline">{shipment.events.map((event, index)=><li key={event.id} style={{ "--timeline-index": index } as React.CSSProperties}><strong>{event.event_type.replaceAll("_"," ")}</strong><p>{event.description}{event.location?` · ${event.location}`:""}</p><time dateTime={event.event_at}>{prettyDate(event.event_at)}</time></li>)}</ol>:<p className="form-note">No shipment checkpoints have been recorded.</p>}</article>)}</div>}</PageState>
  </section>;
}

export function InvoicesPanel() {
  const { data, error, loading } = useApi<Invoice[]>("/orders/invoices/all?limit=50");
  return <PageState loading={loading} loadingVariant="table" error={error} data={data} emptyTitle="No invoices recorded." emptyDetail="Invoices linked to your visible orders will appear here." emptyAction={<Link className="button button-outline button-small" href="/portal/orders">View orders</Link>}>{invoices => <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Billing records</span><h3>Your invoices</h3><p>Displays Razorpay payment references and Pay on Delivery settlement status.</p></div></div><Table headers={["Invoice","Order","Date","Method & Ref","Payment status","Total"]}>{invoices.map(invoice => <tr key={invoice.id}><td><strong>{invoice.invoice_number}</strong></td><td className="id-cell">{invoice.order_id}</td><td>{prettyDate(invoice.created_at)}</td><td><span>{formatPaymentMethodLabel(invoice.payment_method)}</span><small className="table-subline">{invoice.razorpay_payment_id || invoice.payment_reference || "—"}</small></td><td><Chip value={invoice.payment_status}/></td><td>{formatINR(invoice.total_amount)}</td></tr>)}</Table></section>}</PageState>;
}

export function WarehousePanel({ compact = false }: { compact?: boolean }) {
  const [refresh, setRefresh] = useState(0);
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [balanceOffset, setBalanceOffset] = useState(0);
  const [movementOffset, setMovementOffset] = useState(0);
  const [adjustmentBatchOffset, setAdjustmentBatchOffset] = useState(0);
  const [movementType, setMovementType] = useState("");
  const [adjustmentWarehouseId, setAdjustmentWarehouseId] = useState("");
  const [adjustmentBatchId, setAdjustmentBatchId] = useState("");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("COUNT_DISCREPANCY");
  const [notes, setNotes] = useState("");
  const [adjustmentError, setAdjustmentError] = useState("");
  const [adjustmentResult, setAdjustmentResult] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const warehouseParam = warehouseFilter ? `&warehouse_id=${encodeURIComponent(warehouseFilter)}` : "";
  const movementTypeParam = movementType ? `&movement_type=${encodeURIComponent(movementType)}` : "";
  const warehouses = useApi<WarehouseOption[]>("/inventory/warehouses", refresh);
  const adjustmentOptions = useApi<InventoryBatchOptionList>(`/inventory/adjustment-options?limit=50&offset=${adjustmentBatchOffset}`, refresh);
  const expiry = useApi<ExpiryResponse>(`/inventory/alerts/expiry?days_ahead=30${warehouseParam}`, refresh);
  const low = useApi<LowStockResponse>(`/inventory/alerts/low-stock?threshold=50${warehouseParam}`, refresh);
  const balances = useApi<InventoryBalanceList>(`/inventory?limit=50&offset=${balanceOffset}${warehouseParam}`, refresh);
  const movements = useApi<StockMovementList>(`/inventory/movements?limit=50&offset=${movementOffset}${warehouseParam}${movementTypeParam}`, refresh);

  function changeWarehouseFilter(value: string) {
    setWarehouseFilter(value);
    setBalanceOffset(0);
    setMovementOffset(0);
  }

  async function adjust(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setAdjustmentError(""); setAdjustmentResult("");
    try {
      const result = await apiRequest<{ on_hand: string | number; available: string | number }>("/inventory/adjustments", { method: "POST", body: JSON.stringify({ warehouse_id: adjustmentWarehouseId, batch_id: adjustmentBatchId, qty_delta: qty, reason_category: reason, notes: notes.trim() || null }) });
      setAdjustmentResult(`Adjustment recorded. New on-hand: ${result.on_hand}; available: ${result.available}.`); setQty(""); setNotes(""); setRefresh(value => value + 1);
    } catch (error) { setAdjustmentError(error instanceof Error ? error.message : "The stock adjustment failed."); }
    finally { setSubmitting(false); }
  }

  return <div className="panel-stack"><div className="portal-kpis"><Kpi label="Expiring batches" value={expiry.data ? String(expiry.data.total) : expiry.loading ? "…" : "—"} note={expiry.data ? `Window: ${expiry.data.days_ahead} days` : "From expiry alert API"}/><Kpi label="Low stock items" value={low.data ? String(low.data.total) : low.loading ? "…" : "—"} note={low.data ? `Threshold: ${low.data.threshold}` : "From stock alert API"}/></div>
    {!compact && <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Inventory filter</span><h3>Choose a warehouse</h3><p>Balance, alert and movement lists use this filter.</p></div></div><label className="field" htmlFor="warehouse-filter"><span>Warehouse</span><select id="warehouse-filter" value={warehouseFilter} onChange={event => changeWarehouseFilter(event.target.value)}><option value="">All warehouses</option>{(warehouses.data || []).map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>{warehouses.error && <ErrorState message={warehouses.error}/>}</section>}
    <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Expiry watch</span><h3>Recorded batches nearing expiry</h3><p>Expiry horizon: {expiry.data?.days_ahead ?? 30} days, returned by the API.</p></div></div><PageState loading={expiry.loading} loadingVariant="table" error={expiry.error} data={expiry.data?.items || null} emptyTitle="No expiry alerts." emptyDetail="The API returned no batches in the current alert window." emptyAction={warehouseFilter ? <button type="button" className="button button-outline button-small" onClick={() => changeWarehouseFilter("")}>Show all warehouses</button> : <button type="button" className="button button-outline button-small" onClick={() => setRefresh(v => v + 1)}>Refresh watch</button>}>{items => <Table headers={["Product / SKU","Batch","Warehouse","Days left","Expiry","Available"]}>{items.map(item => <tr key={`${item.batch_code}-${item.warehouse_id}`}><td><strong>{item.product_name}</strong><small className="table-subline">{item.sku}</small></td><td>{item.batch_code}</td><td>{item.warehouse_name}</td><td><Chip value={item.days_until_expiry <= 30 ? "urgent" : "watch"}/><small className="table-subline">{item.days_until_expiry} days</small></td><td>{prettyDate(item.expiry_date)}</td><td>{item.available_quantity}</td></tr>)}</Table>}</PageState></section>
    {!compact && <><section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Availability watch</span><h3>Low stock</h3><p>Threshold shown is the backend query threshold.</p></div></div><PageState loading={low.loading} loadingVariant="table" error={low.error} data={low.data?.items || null} emptyTitle="No low-stock alerts." emptyDetail="The API returned no items at or below its configured threshold." emptyAction={warehouseFilter ? <button type="button" className="button button-outline button-small" onClick={() => changeWarehouseFilter("")}>Show all warehouses</button> : <button type="button" className="button button-outline button-small" onClick={() => setRefresh(v => v + 1)}>Refresh stock check</button>}>{items => <Table headers={["Product","SKU","Pack","Available","Threshold","Status"]}>{items.map(item => <tr key={item.variant_id}><td>{item.product_name}</td><td>{item.sku}</td><td>{item.pack_size_g} g</td><td>{item.total_available}</td><td>{item.threshold}</td><td><Chip value={item.status_flag}/></td></tr>)}</Table>}</PageState></section>
      <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">On-hand balances</span><h3>Batch inventory</h3><p>Available = on-hand less reserved; exact quantities come from the stock balance table.</p></div></div><PageState loading={balances.loading} loadingVariant="table" error={balances.error} data={balances.data?.items || null} emptyTitle="No inventory balances." emptyDetail="No balance rows match the current warehouse filter." emptyAction={warehouseFilter ? <button type="button" className="button button-outline button-small" onClick={() => changeWarehouseFilter("")}>Clear warehouse filter</button> : <button type="button" className="button button-outline button-small" onClick={() => document.getElementById("adjustment-warehouse")?.focus()}>Record adjustment</button>}>{items => <><Table headers={["Warehouse","Product / SKU","Batch","Batch status","Expiry","On hand","Reserved","Available"]}>{items.map(item => <tr key={item.balance_id}><td>{item.warehouse_code}<small className="table-subline">{item.warehouse_name}{!item.warehouse_is_active ? " · inactive" : ""}</small></td><td><strong>{item.product_name}</strong><small className="table-subline">{item.sku}</small></td><td>{item.batch_code}</td><td><Chip value={item.batch_status}/></td><td>{prettyDate(item.expiry_date)}</td><td>{item.on_hand}</td><td>{item.reserved}</td><td>{item.available}</td></tr>)}</Table><div className="pagination-row"><small>Showing {(balances.data?.offset || 0) + 1}–{(balances.data?.offset || 0) + items.length} of {balances.data?.total}</small><div className="inline-actions"><button className="button button-outline button-small" disabled={!balances.data?.offset} onClick={() => setBalanceOffset(Math.max(0, balanceOffset - 50))}>Previous</button><button className="button button-outline button-small" disabled={!balances.data || balanceOffset + items.length >= balances.data.total} onClick={() => setBalanceOffset(balanceOffset + 50)}>Next</button></div></div></>}</PageState></section>
      <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Append-only ledger</span><h3>Stock movements</h3><p>Each entry records a stock change or reservation event.</p></div><label className="field movement-filter"><span>Movement type</span><select value={movementType} onChange={event => { setMovementType(event.target.value); setMovementOffset(0); }}><option value="">All movement types</option><option value="receipt">Receipt</option><option value="reserve">Reserve</option><option value="release">Release</option><option value="dispatch">Dispatch</option><option value="adjustment_in">Adjustment in</option><option value="adjustment_out">Adjustment out</option></select></label></div><PageState loading={movements.loading} loadingVariant="table" error={movements.error} data={movements.data?.items || null} emptyTitle="No stock movements." emptyDetail="No ledger entries match the current filters." emptyAction={(warehouseFilter || movementType) ? <button type="button" className="button button-outline button-small" onClick={() => { changeWarehouseFilter(""); setMovementType(""); }}>Reset filters</button> : <button type="button" className="button button-outline button-small" onClick={() => setRefresh(v => v + 1)}>Refresh ledger</button>}>{items => <><Table headers={["Type","Recorded","Warehouse","Batch","Quantity","Reference","Reason"]}>{items.map(item => <tr key={item.id}><td><Chip value={item.movement_type}/></td><td>{prettyDate(item.created_at)}</td><td>{item.warehouse_code}</td><td>{item.batch_code}</td><td>{item.quantity}</td><td><span>{item.reference_type}</span><small className="table-subline id-cell">{item.reference_id}</small></td><td>{item.reason_category || "—"}</td></tr>)}</Table><div className="pagination-row"><small>Showing {(movements.data?.offset || 0) + 1}–{(movements.data?.offset || 0) + items.length} of {movements.data?.total}</small><div className="inline-actions"><button className="button button-outline button-small" disabled={!movements.data?.offset} onClick={() => setMovementOffset(Math.max(0, movementOffset - 50))}>Previous</button><button className="button button-outline button-small" disabled={!movements.data || movementOffset + items.length >= movements.data.total} onClick={() => setMovementOffset(movementOffset + 50)}>Next</button></div></div></>}</PageState></section>
      <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Logged stock action</span><h3>Record an adjustment</h3><p>The action is validated and audited by the backend.</p></div></div><form className="form-grid" onSubmit={adjust}><div className="field"><label htmlFor="adjustment-warehouse">Warehouse</label><select id="adjustment-warehouse" required value={adjustmentWarehouseId} onChange={event => setAdjustmentWarehouseId(event.target.value)}><option value="">Choose an active warehouse</option>{(warehouses.data || []).map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></div><div className="field"><label htmlFor="adjustment-batch">Production batch</label><select id="adjustment-batch" required value={adjustmentBatchId} onChange={event => setAdjustmentBatchId(event.target.value)}><option value="">Choose a recorded batch</option>{(adjustmentOptions.data?.items || []).map(item => <option key={item.batch_id} value={item.batch_id}>{item.batch_code} · {item.product_name} · {item.sku} · {item.batch_status}</option>)}</select>{adjustmentOptions.error && <small className="form-error">{adjustmentOptions.error}</small>}{adjustmentOptions.data && adjustmentOptions.data.total > adjustmentOptions.data.items.length && <div className="pagination-row"><small>{adjustmentBatchOffset + 1}–{adjustmentBatchOffset + adjustmentOptions.data.items.length} of {adjustmentOptions.data.total}</small><div className="inline-actions"><button type="button" className="button button-outline button-small" disabled={!adjustmentBatchOffset} onClick={() => setAdjustmentBatchOffset(Math.max(0, adjustmentBatchOffset - 50))}>Previous</button><button type="button" className="button button-outline button-small" disabled={adjustmentBatchOffset + adjustmentOptions.data.items.length >= adjustmentOptions.data.total} onClick={() => setAdjustmentBatchOffset(adjustmentBatchOffset + 50)}>Next</button></div></div>}</div><div className="field"><label htmlFor="qty-delta">Quantity change</label><input id="qty-delta" required type="number" step="0.001" value={qty} onChange={event=>setQty(event.target.value)}/><small className="field-help">Positive adds on-hand stock; negative removes it.</small></div><div className="field"><label htmlFor="reason">Reason</label><select id="reason" value={reason} onChange={event=>setReason(event.target.value)}><option value="DAMAGE">Damage</option><option value="SPOILAGE">Spoilage</option><option value="COUNT_DISCREPANCY">Count discrepancy</option><option value="FOUND">Found</option></select></div><div className="field field-wide"><label htmlFor="adjustment-notes">Notes</label><textarea id="adjustment-notes" maxLength={500} value={notes} onChange={event=>setNotes(event.target.value)}/></div>{adjustmentError && <div className="form-error field-wide" role="alert">{adjustmentError}</div>}{adjustmentResult && <div className="form-success field-wide" role="status">{adjustmentResult}</div>}<div className="field-wide"><button disabled={submitting || !warehouses.data?.length || !adjustmentOptions.data?.items.length} className="button button-dark">{submitting ? "Recording…" : "Record stock adjustment"}</button></div></form><p className="form-note">A batch that is not released cannot be reserved or dispatched; the backend continues to enforce that rule after an adjustment.</p></section></>}
  </div>;
}

export function ForecastPanel() {
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const products = useApi<Product[]>("/products");
  const variantParam = selectedVariantId ? `?variant_id=${encodeURIComponent(selectedVariantId)}` : "";
  const { data, error, loading } = useApi<Forecast[]>(`/ai/forecasts${variantParam}`);
  const seriesRes = useApi<ForecastSeries>(`/ai/forecasts/series${variantParam}`);

  const variants = (products.data || []).flatMap(p => p.variants.filter(v => v.is_active).map(v => ({ id: v.id, label: `${p.name} · ${v.sku}` })));
  const chart = seriesRes.data ? buildForecastChartGeometry(seriesRes.data.series, 760, 250) : null;

  return <div className="panel-stack">
    <div className="data-caveat"><Sparkles size={16}/><p><strong>Explainable demand backtesting (24-month chronological split).</strong> First 18 months train, last 6 months held-out test. Evaluates MAE, RMSE, MAPE, MASE, and WAPE honestly.</p></div>
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Actual vs predicted sales</span>
          <h3>{seriesRes.data ? `${seriesRes.data.product_name} (${seriesRes.data.sku})` : "Demand trajectory"}</h3>
          <p>{seriesRes.data?.data_source_note || "Select a variant to compare actual demand against seasonal naive, moving average, and linear trend forecasts."}</p>
        </div>
        <label className="field">
          <span>Variant</span>
          <select value={selectedVariantId} onChange={e => setSelectedVariantId(e.target.value)}>
            <option value="">Default active variant</option>
            {variants.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </label>
      </div>
      {seriesRes.loading ? <LoadingState variant="bar" label="Building forecast chart"/> : seriesRes.error ? <ErrorState message={seriesRes.error}/> : chart && chart.actualPoints ? (
        <div className="forecast-chart-wrap">
          <svg viewBox={`0 0 ${chart.width} ${chart.height}`} className="forecast-chart-svg" role="img" aria-label="Actual versus predicted monthly spice demand chart">
            {chart.ticks.map(t => (
              <g key={t.value}>
                <line x1={chart.padLeft} y1={t.y} x2={chart.width - (chart.padRight || 20)} y2={t.y} stroke="rgba(122,46,29,0.12)" strokeDasharray="3 3"/>
                <text x={(chart.padLeft || 52) - 8} y={t.y + 4} textAnchor="end" fontSize="10" fill="#6b5c4d">{t.value}</text>
              </g>
            ))}
            {chart.splitX !== null && (
              <g>
                <line x1={chart.splitX} y1={chart.padTop} x2={chart.splitX} y2={chart.height - (chart.padBottom || 34)} stroke="#c2501f" strokeDasharray="5 4" strokeWidth="1.5"/>
                <text x={chart.splitX + 6} y={(chart.padTop || 18) + 12} fontSize="10" fill="#c2501f">Held-out test ({chart.splitLabel})</text>
              </g>
            )}
            {chart.actualPoints && <polyline fill="none" stroke="#3c2818" strokeWidth="2.6" points={chart.actualPoints}/>}
            {chart.modelLines.seasonal_naive && <polyline fill="none" stroke="#c2501f" strokeWidth="2.2" strokeDasharray="6 3" points={chart.modelLines.seasonal_naive}/>}
            {chart.modelLines.moving_average_3m && <polyline fill="none" stroke="#d4a52a" strokeWidth="2" strokeDasharray="2 3" points={chart.modelLines.moving_average_3m}/>}
            {chart.modelLines.linear_trend_seasonal && <polyline fill="none" stroke="#2e7d4f" strokeWidth="1.8" points={chart.modelLines.linear_trend_seasonal}/>}
            {chart.labels.map(lbl => (
              <text key={lbl.period} x={lbl.x} y={chart.height - 10} textAnchor="middle" fontSize="10" fill="#6b5c4d">{lbl.period}</text>
            ))}
          </svg>
          <div className="forecast-legend">
            <span><i style={{ background: "#3c2818" }}/> Actual demand</span>
            <span><i style={{ background: "#c2501f" }}/> Seasonal Naive (recommended baseline)</span>
            <span><i style={{ background: "#d4a52a" }}/> Moving Average (3M)</span>
            <span><i style={{ background: "#2e7d4f" }}/> Linear Trend Seasonal</span>
          </div>
        </div>
      ) : null}
    </section>
    <PageState loading={loading} loadingVariant="cards" error={error} data={data} emptyTitle="No evaluation records returned." emptyDetail="The forecast service did not return an evaluation record." emptyAction={<Link className="button button-outline button-small" href="/portal/reorder">View reorder advice</Link>}>{items => <div className="forecast-grid">{items.map(item => <article className="forecast-card" key={item.id}><div className="forecast-card-top"><span className="eyebrow">Forecast evaluation</span><Chip value={item.model}/></div><h3>{item.model.replaceAll("_"," ")}</h3><p className="forecast-period">Test period · {item.test_period}</p><div className="forecast-metrics"><div><small>MAE</small><strong>{item.mae}</strong></div><div><small>WAPE</small><strong>{formatWapePercent(item.wape)}</strong></div><div><small>RMSE</small><strong>{item.rmse}</strong></div><div><small>MAPE</small><strong>{item.mape ?? "—"}</strong></div>{item.mase !== null && <div><small>MASE</small><strong>{item.mase}</strong></div>}</div>{item.notes && <p className="forecast-note">{item.notes}</p>}</article>)}</div>}</PageState>
  </div>;
}

export function ReorderPanel() {
  const { data, error, loading } = useApi<Recommendation[]>("/ai/recommendations/reorder");
  const [expandedSku, setExpandedSku] = useState("");
  return <div className="panel-stack"><div className="data-caveat"><AlertCircle size={16}/><p><strong>Explainable 30-day planning breakdown.</strong> Displays predicted 30-day demand, available stock, expected shortfall, 14-day supplier lead time, earliest batch expiry, and plain-language AI rationale.</p></div><PageState loading={loading} loadingVariant="table" error={error} data={data} emptyTitle="No reorder rows returned." emptyDetail="No active product variants were returned by the recommendation service." emptyAction={<Link className="button button-outline button-small" href="/portal/forecasts">Check forecasts</Link>}>{items => <Table headers={["Product / SKU","Available","30d Demand","Shortfall","Lead / Safety","Earliest Expiry","Action","Explanation"]}>{items.map(item => <tr key={item.variant_id}><td><strong>{item.product_name}</strong><small className="table-subline">{item.sku} · {(item.forecast_source || "baseline").replaceAll("_", " ")}</small></td><td>{item.available_stock}</td><td>{item.predicted_monthly_demand ?? item.monthly_forecast}</td><td>{item.expected_shortfall ?? 0}</td><td>{item.lead_time_days}d / {item.safety_stock}</td><td>{item.earliest_expiry_date ? prettyDate(item.earliest_expiry_date) : "—"}</td><td><Chip value={item.reorder_needed ? `${(item.recommended_action || "REORDER").replaceAll("_", " ")} (${item.recommended_order_quantity})` : (item.recommended_action || "SUFFICIENT_STOCK").replaceAll("_", " ")}/></td><td>{item.explanation ? <><button type="button" className="text-action" onClick={() => setExpandedSku(expandedSku === item.sku ? "" : item.sku)}>{expandedSku === item.sku ? "Hide note" : "Why?"}</button>{expandedSku === item.sku && <p className="reorder-explanation">{item.explanation}</p>}</> : "—"}</td></tr>)}</Table>}</PageState></div>;
}

export function FactoryPanel({ compact = false }: { compact?: boolean }) {
  const [refresh, setRefresh] = useState(0);
  const plans = useApi<ProductionPlan[]>("/production/plans", refresh);
  const batches = useApi<Batch[]>("/production/batches", refresh);
  const parameters = useApi<QualityParameter[]>("/production/quality-parameters", refresh);
  const products = useApi<Product[]>("/products", refresh);
  const machine = useApi<Record<string,string[]>>("/production/state-machine", refresh);
  const [selectedBatch, setSelectedBatch] = useState("");
  const quality = useApi<QualityStatus>(selectedBatch ? `/production/batches/${selectedBatch}/quality-status` : "", refresh);
  const lotLinks = useApi<BatchMaterialLot[]>(selectedBatch ? `/production/batches/${selectedBatch}/material-lots` : "", refresh);
  const availableLots = useApi<MaterialLotOption[]>("/procurement/lots?limit=100", refresh);
  const [linkLotId, setLinkLotId] = useState("");
  const [linkQtyUsed, setLinkQtyUsed] = useState("");
  const [linkNotes, setLinkNotes] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [planVariant, setPlanVariant] = useState("");
  const [planQty, setPlanQty] = useState("");
  const [planStart, setPlanStart] = useState("");
  const [planEnd, setPlanEnd] = useState("");
  const [planNotes, setPlanNotes] = useState("");
  const [batchPlan, setBatchPlan] = useState("");
  const [batchCode, setBatchCode] = useState("");
  const [manufacturedAt, setManufacturedAt] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [actualQty, setActualQty] = useState("");
  const [parameterId, setParameterId] = useState("");
  const [measuredValue, setMeasuredValue] = useState("");
  const [qualityNotes, setQualityNotes] = useState("");
  const [decision, setDecision] = useState("released");
  const [decisionRemarks, setDecisionRemarks] = useState("");
  const [transition, setTransition] = useState("");

  const variants = (products.data || []).flatMap(product => product.variants.filter(item => item.is_active).map(item => ({ ...item, productName: product.name })));
  const selected = batches.data?.find(batch => batch.id === selectedBatch);
  const allowedTransitions = selected ? machine.data?.[selected.status] || [] : [];

  async function submit(event: React.FormEvent<HTMLFormElement>, path: string, payload: Record<string, string | null | undefined>, confirmation?: string) {
    event.preventDefault(); setError(""); setNotice("");
    if (confirmation && !window.confirm(confirmation)) return;
    setBusy(true);
    try { await apiRequest(path, { method: "POST", body: JSON.stringify(payload) }); setNotice("The record was saved by SpiceChain."); setRefresh(value => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The record could not be saved."); }
    finally { setBusy(false); }
  }

  return <div className="panel-stack"><div className="portal-kpis"><Kpi label="Production plans" value={plans.data ? String(plans.data.length) : plans.loading ? "…" : "—"}/><Kpi label="Recorded batches" value={batches.data ? String(batches.data.length) : batches.loading ? "…" : "—"}/><Kpi label="Quality parameters" value={parameters.data ? String(parameters.data.filter(item=>item.is_active).length) : parameters.loading ? "…" : "—"}/><Kpi label="Current release gate" value="API checked" note="No limits are invented in this screen"/></div>
    {notice && <div className="form-success" role="status">{notice}</div>}{error && <div className="form-error" role="alert">{error}</div>}
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Plan a run</span><h3>Create production plan</h3><p>Product variants and plan fields are loaded from the current API contract.</p></div></div><form className="form-grid" onSubmit={event=>submit(event,"/production/plans",{variant_id:planVariant,planned_qty:planQty,planned_start:planStart,planned_end:planEnd,notes:planNotes||null})}><div className="field field-wide"><label htmlFor="plan-variant">Product variant</label><select id="plan-variant" required value={planVariant} onChange={event=>setPlanVariant(event.target.value)}><option value="">Choose a current variant</option>{variants.map(variant=><option key={variant.id} value={variant.id}>{variant.productName} · {variant.pack_size_g} g · {variant.sku}</option>)}</select></div><div className="field"><label htmlFor="plan-qty">Planned quantity</label><input id="plan-qty" type="number" min="0.001" step="0.001" required value={planQty} onChange={event=>setPlanQty(event.target.value)}/></div><div className="field"><label htmlFor="plan-notes">Plan notes</label><input id="plan-notes" maxLength={1000} value={planNotes} onChange={event=>setPlanNotes(event.target.value)}/></div><div className="field"><label htmlFor="plan-start">Planned start</label><input id="plan-start" type="date" required value={planStart} onChange={event=>setPlanStart(event.target.value)}/></div><div className="field"><label htmlFor="plan-end">Planned end</label><input id="plan-end" type="date" required value={planEnd} onChange={event=>setPlanEnd(event.target.value)}/></div><div className="field-wide"><button className="button button-dark" disabled={busy || variants.length===0}>{busy ? "Saving…" : "Create plan"}</button></div></form></section>

    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Record a batch</span><h3>Create batch from a plan</h3><p>Use the real plan ID and recorded manufacturing and expiry dates.</p></div></div><form className="form-grid" onSubmit={event=>submit(event,"/production/batches",{plan_id:batchPlan,batch_code:batchCode,manufactured_at:manufacturedAt,expiry_date:expiryDate,actual_qty:actualQty||undefined})}><div className="field field-wide"><label htmlFor="batch-plan">Production plan</label><select id="batch-plan" required value={batchPlan} onChange={event=>setBatchPlan(event.target.value)}><option value="">Choose a recorded plan</option>{(plans.data||[]).map(plan=><option key={plan.id} value={plan.id}>{plan.plan_no} · {plan.planned_qty} planned</option>)}</select></div><div className="field"><label htmlFor="batch-code">Batch code</label><input id="batch-code" maxLength={80} required value={batchCode} onChange={event=>setBatchCode(event.target.value)}/></div><div className="field"><label htmlFor="actual-qty">Actual quantity (optional)</label><input id="actual-qty" type="number" min="0.001" step="0.001" value={actualQty} onChange={event=>setActualQty(event.target.value)}/></div><div className="field"><label htmlFor="manufactured-at">Manufactured on</label><input id="manufactured-at" type="date" required value={manufacturedAt} onChange={event=>setManufacturedAt(event.target.value)}/></div><div className="field"><label htmlFor="expiry-date">Expiry date</label><input id="expiry-date" type="date" required value={expiryDate} onChange={event=>setExpiryDate(event.target.value)}/></div><div className="field-wide"><button className="button button-dark" disabled={busy || !(plans.data?.length)}>{busy ? "Saving…" : "Create batch"}</button></div></form></section>

    <section className="panel panel-table"><div className="panel-heading"><div><span className="eyebrow">Production schedule</span><h3>Plans & batches</h3></div><button className="button button-outline button-small" onClick={()=>setRefresh(value=>value+1)}>Refresh records</button></div><div className="two-tables"><div><h4>Plans</h4><PageState loading={plans.loading} loadingVariant="table" error={plans.error} data={plans.data} emptyTitle="No production plans." emptyDetail="Create a plan when product variants are available." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("plan-variant")?.focus()}>Create production plan</button>}>{items=><Table headers={["Plan","Variant","Quantity","Dates","Status"]}>{items.map(item=><tr key={item.id}><td><strong>{item.plan_no}</strong><small className="table-subline id-cell">{item.id}</small></td><td className="id-cell">{item.variant_id}</td><td>{item.planned_qty}</td><td>{prettyDate(item.planned_start)} – {prettyDate(item.planned_end)}</td><td><Chip value={item.status}/></td></tr>)}</Table>}</PageState></div><div><h4>Batches</h4><PageState loading={batches.loading} loadingVariant="table" error={batches.error} data={batches.data} emptyTitle="No production batches." emptyDetail="Create a batch from a recorded plan." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("batch-plan")?.focus()}>Create batch</button>}>{items=><Table headers={["Batch","Status","Qty","Expiry","Inspect"]}>{items.map(item=><tr key={item.id}><td><strong>{item.batch_code}</strong><small className="table-subline id-cell">{item.id}</small></td><td><Chip value={item.status}/></td><td>{item.actual_qty ?? item.planned_qty ?? "—"}</td><td>{prettyDate(item.expiry_date)}</td><td><button className="text-action" onClick={()=>setSelectedBatch(item.id)}>{selectedBatch===item.id?"Selected":"Quality view"}</button></td></tr>)}</Table>}</PageState></div></div></section>

    {!compact && <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Quality gate</span><h3>Check a batch</h3><p>Limit values and pass/fail decisions are supplied by the backend. Placeholder checks are clearly marked.</p></div></div><div className="field"><label htmlFor="quality-batch">Batch</label><select id="quality-batch" value={selectedBatch} onChange={event=>setSelectedBatch(event.target.value)}><option value="">Select a batch record</option>{(batches.data||[]).map(batch=><option key={batch.id} value={batch.id}>{batch.batch_code} · {batch.status}</option>)}</select></div>{selected && <div className="quality-detail"><div className="detail-grid"><div className="detail-field"><small>Batch status</small><strong><Chip value={selected.status}/></strong></div><div className="detail-field"><small>Release allowed by quality status</small><strong>{quality.data ? quality.data.released_allowed ? "Yes" : "No" : "Loading from API"}</strong></div></div>{quality.error && <ErrorState message={quality.error}/ >}{quality.data && <><ul className="quality-list">{quality.data.parameters.map(item=><li key={item.parameter_id}><span><strong>{item.name}</strong><small>{item.code} · {item.unit} {item.is_placeholder && "· placeholder; limits unconfirmed"}</small></span><span>{item.checked ? item.measured_value : "Not checked"} {item.checked && item.passed !== null ? item.passed ? <Check size={14}/> : <CircleX size={14}/> : <CircleHelp size={14}/>}</span></li>)}</ul><p className="form-note">Outstanding: {quality.data.outstanding.join(", ") || "none reported"}. Failed: {quality.data.failed.join(", ") || "none reported"}.</p></>}
        <div className="separator"/><form className="form-grid" onSubmit={event=>submit(event,`/production/batches/${selectedBatch}/quality-checks`,{parameter_id:parameterId,measured_value:measuredValue,notes:qualityNotes||null})}><div className="field"><label htmlFor="quality-param">Parameter</label><select id="quality-param" required value={parameterId} onChange={event=>setParameterId(event.target.value)}><option value="">Choose a parameter</option>{(parameters.data||[]).filter(item=>item.is_active).map(item=><option key={item.id} value={item.id}>{item.name} ({item.unit}){item.is_placeholder?" · limits unconfirmed":""}</option>)}</select></div><div className="field"><label htmlFor="measure">Measured value</label><input id="measure" required type="number" step="0.0001" value={measuredValue} onChange={event=>setMeasuredValue(event.target.value)}/></div><div className="field field-wide"><label htmlFor="quality-notes">Check notes</label><textarea id="quality-notes" maxLength={1000} value={qualityNotes} onChange={event=>setQualityNotes(event.target.value)}/></div><div className="field-wide"><button className="button button-outline" disabled={busy}>{busy?"Saving…":"Record quality check"}</button></div></form>
        <form className="form-grid decision-form" onSubmit={event=>submit(event,`/production/batches/${selectedBatch}/quality-decisions`,{decision,remarks:decisionRemarks||null},`Record the ${decision.replaceAll("_"," ")} decision for ${selected.batch_code}? The backend will validate whether release is allowed.`)}><div className="field"><label htmlFor="quality-decision">Decision</label><select id="quality-decision" value={decision} onChange={event=>setDecision(event.target.value)}><option value="released">Release</option><option value="on_hold">Place on hold</option><option value="rejected">Reject</option></select></div><div className="field"><label htmlFor="decision-remarks">Decision remarks</label><input id="decision-remarks" maxLength={1000} value={decisionRemarks} onChange={event=>setDecisionRemarks(event.target.value)}/></div><div className="field-wide"><button className="button button-dark" disabled={busy}>{busy?"Recording…":"Record quality decision"}</button></div></form>
        {allowedTransitions.length>0 && <form className="inline-actions transition-row" onSubmit={event=>submit(event,`/production/batches/${selectedBatch}/transition`,{to_status:transition})}><label className="field"><span>Allowed state transition</span><select required value={transition} onChange={event=>setTransition(event.target.value)}><option value="">Choose an allowed status</option>{allowedTransitions.map(value=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label><button className="button button-outline button-small" disabled={busy}>Update batch state</button></form>}
        <div className="separator"/>
        <div>
          <h4>Raw material lots consumed (Traceability)</h4>
          {lotLinks.data?.length ? (
            <ul className="quality-list">{lotLinks.data.map(l => <li key={l.id}><span><strong>{l.lot_code}</strong><small>{l.raw_material_name} · {l.supplier_name}</small></span><span>{l.quantity_used} {l.unit}</span></li>)}</ul>
          ) : <p className="form-note">No raw material lots linked to this batch yet.</p>}
          <form className="form-grid" onSubmit={event => submit(event, `/production/batches/${selectedBatch}/material-lots`, { material_lot_id: linkLotId, quantity_used: linkQtyUsed, notes: linkNotes || null })}>
            <div className="field"><label htmlFor="link-lot">Raw material lot</label><select id="link-lot" required value={linkLotId} onChange={e => setLinkLotId(e.target.value)}><option value="">Choose raw material lot</option>{(availableLots.data || []).map(l => <option key={l.id} value={l.id}>{l.lot_code} · {l.raw_material_name || "Lot"} ({l.quantity})</option>)}</select></div>
            <div className="field"><label htmlFor="link-qty">Quantity used</label><input id="link-qty" type="number" step="0.001" min="0.001" required value={linkQtyUsed} onChange={e => setLinkQtyUsed(e.target.value)}/></div>
            <div className="field field-wide"><label htmlFor="link-notes">Lineage notes (optional)</label><input id="link-notes" maxLength={500} value={linkNotes} onChange={e => setLinkNotes(e.target.value)}/></div>
            <div className="field-wide"><button className="button button-outline button-small" disabled={busy || !(availableLots.data?.length)}>Link raw material lot</button></div>
          </form>
        </div>
      </div>}
    </section>}
    {!compact && <CoaAssistantSection batches={batches.data || []} selectedBatchId={selectedBatch} onReviewed={() => setRefresh(v => v + 1)}/>}
  </div>;
}

export function QrPanel() {
  const [batchId,setBatchId]=useState(""); const [token,setToken]=useState<TraceToken|null>(null); const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const [copied,setCopied]=useState(false);
  async function issue(event:React.FormEvent<HTMLFormElement>) { event.preventDefault(); setError(""); setToken(null); setBusy(true); try { const value=await apiRequest<TraceToken>(`/traceability/batches/${encodeURIComponent(batchId.trim())}/token`,{method:"POST"}); setToken(value); } catch(reason) { setError(reason instanceof Error?reason.message:"The token could not be issued."); } finally { setBusy(false); } }
  const traceUrl=token&&typeof window!=="undefined"?`${window.location.origin}/trace/${encodeURIComponent(token.public_token)}`:"";
  async function copy() { try { await navigator.clipboard.writeText(traceUrl); setCopied(true); window.setTimeout(()=>setCopied(false),1500); } catch { setError("Clipboard access was blocked. Copy the link from the text field instead."); } }
  return <div className="panel-stack"><div className="data-caveat"><ShieldAlert size={16}/><p><strong>One-time public token.</strong> The API returns this raw token once for printing. Keep it with the intended batch; rotation invalidates the previous link.</p></div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Print traceability</span><h3>Issue a batch QR</h3><p>Use the production batch UUID from an authorised factory record.</p></div></div><form className="trace-form qr-issue-form" onSubmit={issue}><label className="sr-only" htmlFor="qr-batch-id">Production batch UUID</label><input id="qr-batch-id" required value={batchId} onChange={event=>setBatchId(event.target.value)} placeholder="Production batch UUID"/><button className="button button-dark" disabled={busy}>{busy?"Issuing…":"Issue public trace token"} <ScanLine size={15}/></button></form>{error&&<div className="form-error" role="alert">{error}</div>}{token&&<div className="qr-result-grid"><div className="qr-card print-card"><QRCodeSVG value={traceUrl} size={220} level="M" includeMargin/><p>Batch {token.batch_code}</p></div><div className="qr-link-panel"><span className="eyebrow">Ready to print</span><h3>{token.batch_code}</h3><p>Token issued {prettyDate(token.issued_at)}. The QR opens only the public fields approved by the traceability API.</p><label className="field"><span>Trace link</span><input readOnly value={traceUrl}/></label><div className="inline-actions"><button className="button button-outline button-small" onClick={copy}>{copied?<Check size={14}/>:<ClipboardCheck size={14}/>} {copied?"Copied":"Copy link"}</button><button className="button button-dark button-small" onClick={()=>window.print()}>Print QR</button></div></div></div>}</section></div>;
}

export function ScanLogPanel() {
  const {data,error,loading}=useApi<ScanResponse>("/traceability/scans?limit=50");
  return <PageState loading={loading} loadingVariant="table" error={error} data={data?.items||null} emptyTitle="No scan records returned." emptyDetail="The owner scan-log endpoint has no rows in its current response." emptyAction={<Link className="button button-outline button-small" href="/portal/batch-qr">Issue a batch QR</Link>}>{items=><div className="panel-stack"><div className="data-caveat"><ShieldAlert size={16}/><p>Token and IP values are shown as short fingerprints from the API response. Raw values are not available in this view.</p></div><Table headers={["Result","Batch ID","Token fingerprint","IP fingerprint","Scanned at"]}>{items.map(item=><tr key={item.id}><td><Chip value={item.result}/></td><td className="id-cell">{item.batch_id||"—"}</td><td><code>{item.token_fingerprint}</code></td><td><code>{item.ip_fingerprint}</code></td><td>{prettyDate(item.scanned_at)}</td></tr>)}</Table></div>}</PageState>;
}

type ChatLine = { role: "you" | "assistant"; text: string; response?: ChatResponse; animate?: boolean };
export function AssistantPanel() {
  const [query,setQuery]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [messages,setMessages]=useState<ChatLine[]>([]); const [agentResult,setAgentResult]=useState<AgentResponse|null>(null); const [approval,setApproval]=useState<ApprovalResponse|null>(null); const [agentPrompt,setAgentPrompt]=useState("");
  async function ask(event:React.FormEvent<HTMLFormElement>,kind:"chat"|"agent") { event.preventDefault(); setBusy(true); setError(""); setAgentResult(null); setApproval(null); try { if(kind==="chat") { const answer=await apiRequest<ChatResponse>("/ai/chat",{method:"POST",body:JSON.stringify({query:query.trim()})}); setMessages(current=>[...current.map(line => ({ ...line, animate: false })),{role:"you",text:query.trim()},{role:"assistant",text:answer.answer,response:answer,animate:true}]); setQuery(""); } else { const result=await apiRequest<AgentResponse>("/ai/agent/query",{method:"POST",body:JSON.stringify({prompt:agentPrompt.trim()})}); setAgentResult(result); setAgentPrompt(""); } } catch(reason) { setError(reason instanceof Error?reason.message:"The AI request could not be completed."); } finally { setBusy(false); } }
  async function approveDraft() { const id=agentResult?.result?.draft_id; if(typeof id!=="string")return; if(!window.confirm("Approve this reviewed AI order draft and let SpiceChain create the order?"))return; setBusy(true);setError("");try{const result=await apiRequest<ApprovalResponse>(`/ai/drafts/${encodeURIComponent(id)}/approve`,{method:"POST"});setApproval(result);}catch(reason){setError(reason instanceof Error?reason.message:"The draft could not be approved.");}finally{setBusy(false);} }
  const draftId=agentResult?.result?.draft_id; const draftItems=agentResult?.result?.items;
  return <div className="assistant-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Approved knowledge</span><h3>Ask a spice question</h3><p>Answers include citations returned by the API.</p></div></div><div className="chat-log">{messages.length?messages.map((message,index)=><article className={`chat-message ${message.role}`} key={`${index}-${message.role}`}><small>{message.role==="you"?"You":"Yashoda SpiceChain AI"}</small>{message.role==="assistant"?<TypedText text={message.text} animate={Boolean(message.animate && index===messages.length-1)}/>:<p>{message.text}</p>}{message.response&&<>{message.response.invalid_citations>0&&<div className="form-error">Some citation labels could not be validated by the service ({message.response.invalid_citations}). Check the approved source excerpts below.</div>}<div className="source-list">{message.response.cited_sources.length?message.response.cited_sources.map((source,i)=><details className="source-chip" style={{ "--chip-index": i } as React.CSSProperties} key={`${source.document}-${i}`}><summary>{source.document} · {source.section}</summary><p>{source.excerpt}</p></details>):<span className="draft-note">No approved source was cited for this answer.</span>}</div></>}</article>):<div className="chat-welcome"><Sparkles size={18}/><p>Ask about a product, preparation, or information in the approved Yashoda knowledge base.</p></div>}{busy && <div className="chat-message assistant chat-typing" role="status" aria-live="polite"><small>Yashoda SpiceChain AI</small><div className="typing-dots" aria-hidden="true"><span/><span/><span/></div><span className="sr-only">Checking approved knowledge sources…</span></div>}</div>{error&&<div className="form-error" role="alert">{error}</div>}<form className="assistant-form" onSubmit={event=>ask(event,"chat")}><label className="sr-only" htmlFor="ai-question">Ask an approved knowledge question</label><textarea id="ai-question" minLength={2} maxLength={500} required value={query} onChange={event=>setQuery(event.target.value)} placeholder="Ask a question about Yashoda Masale…"/><button className="button button-dark" disabled={busy}>{busy?"Thinking…":"Ask SpiceChain"}<Send size={15}/></button></form></section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Permission-aware tools</span><h3>Ask SpiceChain to look something up</h3><p>Tool access depends on your role and is checked by the backend.</p></div></div><div className="data-caveat"><AlertCircle size={15}/><p>If an action creates an order draft, it will pause for your review. It is not submitted automatically.</p></div><form className="form-stack agent-form" onSubmit={event=>ask(event,"agent")}><div className="field"><label htmlFor="agent-prompt">Workspace query</label><textarea id="agent-prompt" minLength={2} maxLength={500} required value={agentPrompt} onChange={event=>setAgentPrompt(event.target.value)} placeholder="For example: check available stock for an SKU"/></div><button className="button button-outline" disabled={busy}>{busy?"Checking…":"Run permitted query"}<ArrowRight size={15}/></button></form>{agentResult&&<div className="agent-result"><div className="form-success"><strong>{agentResult.tool_used||"Assistant response"}</strong><p>{agentResult.message}</p></div>{agentResult.tool_used==="create_order_draft"&&<div className="draft-review"><div className="draft-note"><strong>Draft, needs approval.</strong> Review items and estimated total before submitting.</div>{Array.isArray(draftItems)&&<ul className="draft-items">{draftItems.map((raw,index)=>{const item=raw as Record<string,unknown>;return <li key={`${String(item.variant_id)}-${index}`}><span className="id-cell">{String(item.sku||item.variant_id)}</span><span>{String(item.quantity)} × {formatINR(String(item.unit_price||""))}</span><strong>{formatINR(String(item.line_total||""))}</strong></li>;})}</ul>}<p>Estimated total · <strong>{formatINR(String(agentResult.result?.total_estimated||""))}</strong></p>{typeof draftId==="string"&&!approval&&<button className="button button-dark" disabled={busy} onClick={approveDraft}>Approve this order draft</button>}</div>}{agentResult.result&&!Array.isArray(draftItems)&&<pre className="result-json">{JSON.stringify(agentResult.result,null,2)}</pre>}</div>}{approval&&<div className="form-success approval-result"><strong>Draft {approval.status}</strong><p>{approval.message}</p>{approval.order_id&&<p>Order ID: <code>{approval.order_id}</code></p>}<p>Reservation: {approval.reservation_status}. {approval.reservation_message}</p></div>}</section></div>;
}
