"use client";

import { useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { apiRequest, formatINR, prettyDate } from "@/lib/api";
import { buildMaterialReceiptPayload } from "@/lib/procurement-utils.mjs";
import type { MaterialReceiptDraft } from "@/lib/procurement-utils.mjs";
import { EmptyState, ErrorState, LoadingState } from "@/components/api-feedback";
import type { LoadingVariant } from "@/components/api-feedback";
import { useApi } from "@/components/portal/use-api";

type Supplier = {
  id: string;
  code: string;
  name: string;
  contact_email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
};

type RawMaterial = {
  id: string;
  code: string;
  name: string;
  unit: string;
  is_active: boolean;
  created_at: string;
};

type ReceiptLine = {
  id: string;
  receipt_id: string;
  material_lot_id: string;
  lot_code: string | null;
  quantity: string | number;
  unit_cost: string | number;
};

type MaterialReceipt = {
  id: string;
  receipt_no: string;
  supplier_id: string;
  supplier_name: string | null;
  received_on: string;
  received_by: string;
  notes: string | null;
  created_at: string;
  lines: ReceiptLine[];
};

type MaterialLot = {
  id: string;
  lot_code: string;
  supplier_id: string;
  raw_material_id: string;
  quantity: string | number;
  unit_cost: string | number;
  received_on: string;
  expiry_date: string | null;
  is_active: boolean;
  created_at: string;
};

type DraftLine = MaterialReceiptDraft["lines"][number] & { key: number };

function ApiList<T>({
  loading,
  error,
  data,
  emptyTitle,
  emptyDetail,
  emptyAction,
  loadingVariant = "table",
  children,
}: {
  loading: boolean;
  error: string;
  data: T[] | null;
  emptyTitle: string;
  emptyDetail: string;
  emptyAction?: React.ReactNode;
  loadingVariant?: LoadingVariant;
  children: (items: T[]) => React.ReactNode;
}) {
  if (loading) return <LoadingState variant={loadingVariant}/>;
  if (error) return <ErrorState message={error}/>;
  if (!data || data.length === 0) return <EmptyState title={emptyTitle} detail={emptyDetail} action={emptyAction}/>;
  return <>{children(data)}</>;
}

function ResourceTable({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="data-table-wrap"><table className="data-table"><thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export function ProcurementPanel() {
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const suppliers = useApi<Supplier[]>("/procurement/suppliers", refresh);
  const materials = useApi<RawMaterial[]>("/procurement/raw-materials", refresh);
  const receipts = useApi<MaterialReceipt[]>("/procurement/receipts?limit=50", refresh);
  const lots = useApi<MaterialLot[]>("/procurement/lots", refresh);
  const [supplierCode, setSupplierCode] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierAddress, setSupplierAddress] = useState("");
  const [materialCode, setMaterialCode] = useState("");
  const [materialName, setMaterialName] = useState("");
  const [materialUnit, setMaterialUnit] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [receivedOn, setReceivedOn] = useState("");
  const [receiptNotes, setReceiptNotes] = useState("");
  const [nextLineKey, setNextLineKey] = useState(1);
  const [lines, setLines] = useState<DraftLine[]>([{ key: 0, rawMaterialId: "", lotCode: "", quantity: "", unitCost: "", expiryDate: "" }]);

  async function save(path: string, payload: unknown, successMessage: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest(path, { method: "POST", body: JSON.stringify(payload) });
      setNotice(successMessage);
      setRefresh(value => value + 1);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The record could not be saved.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createSupplier(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await save("/procurement/suppliers", {
      code: supplierCode.trim(),
      name: supplierName.trim(),
      contact_email: supplierEmail.trim() || null,
      phone: supplierPhone.trim() || null,
      address: supplierAddress.trim() || null,
    }, "Supplier recorded.");
    if (saved) {
      setSupplierCode(""); setSupplierName(""); setSupplierEmail(""); setSupplierPhone(""); setSupplierAddress("");
    }
  }

  async function createMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await save("/procurement/raw-materials", {
      code: materialCode.trim(),
      name: materialName.trim(),
      unit: materialUnit.trim(),
    }, "Raw material recorded.");
    if (saved) { setMaterialCode(""); setMaterialName(""); setMaterialUnit(""); }
  }

  function updateLine(key: number, field: keyof Omit<DraftLine, "key">, value: string) {
    setLines(current => current.map(line => line.key === key ? { ...line, [field]: value } : line));
  }

  function addLine() {
    setLines(current => [...current, { key: nextLineKey, rawMaterialId: "", lotCode: "", quantity: "", unitCost: "", expiryDate: "" }]);
    setNextLineKey(value => value + 1);
  }

  async function createReceipt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = buildMaterialReceiptPayload({
      supplierId,
      receivedOn,
      notes: receiptNotes,
      lines: lines.map(({ key: _key, ...line }) => line),
    });
    const saved = await save("/procurement/receipts", payload, "Goods receipt recorded and its lots created.");
    if (saved) {
      setReceivedOn(""); setReceiptNotes("");
      setLines([{ key: nextLineKey, rawMaterialId: "", lotCode: "", quantity: "", unitCost: "", expiryDate: "" }]);
      setNextLineKey(value => value + 1);
    }
  }

  const supplierNames = new Map((suppliers.data || []).map(item => [item.id, item.name]));
  const materialById = new Map((materials.data || []).map(item => [item.id, item]));

  return <div className="panel-stack">
    <div className="data-caveat"><span className="eyebrow">Factory procurement</span><p>Supplier, material, receipt and lot records are read from the procurement API. Recording a receipt creates its material lots in one backend transaction.</p></div>
    {notice && <div className="form-success" role="status">{notice}</div>}
    {error && <div className="form-error" role="alert">{error}</div>}

    <div className="procurement-setup-grid">
      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">Supply partners</span><h2>Register a supplier</h2><p>Supplier codes and contact fields are validated by the service.</p></div></div>
        <form className="form-grid" onSubmit={createSupplier}>
          <div className="field"><label htmlFor="supplier-code">Supplier code</label><input id="supplier-code" required maxLength={60} value={supplierCode} onChange={event => setSupplierCode(event.target.value)}/></div>
          <div className="field"><label htmlFor="supplier-name">Supplier name</label><input id="supplier-name" required maxLength={160} value={supplierName} onChange={event => setSupplierName(event.target.value)}/></div>
          <div className="field"><label htmlFor="supplier-email">Contact email (optional)</label><input id="supplier-email" type="email" maxLength={320} value={supplierEmail} onChange={event => setSupplierEmail(event.target.value)}/></div>
          <div className="field"><label htmlFor="supplier-phone">Phone (optional)</label><input id="supplier-phone" maxLength={40} value={supplierPhone} onChange={event => setSupplierPhone(event.target.value)}/></div>
          <div className="field field-wide"><label htmlFor="supplier-address">Address (optional)</label><input id="supplier-address" maxLength={500} value={supplierAddress} onChange={event => setSupplierAddress(event.target.value)}/></div>
          <div className="field-wide"><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Save supplier"}</button></div>
        </form>
        <div className="resource-list"><h3>Active suppliers</h3><ApiList loading={suppliers.loading} error={suppliers.error} data={suppliers.data} emptyTitle="No active suppliers." emptyDetail="Register a supplier to record incoming materials." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("supplier-code")?.focus()}>Focus supplier form</button>}>{items => <ResourceTable headers={["Code","Supplier","Contact"]}>{items.map(item => <tr key={item.id}><td><strong>{item.code}</strong></td><td>{item.name}</td><td>{item.contact_email || item.phone || "—"}</td></tr>)}</ResourceTable>}</ApiList></div>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">Material catalog</span><h2>Register a raw material</h2><p>Use the unit recorded for this material, such as kg or litre.</p></div></div>
        <form className="form-grid" onSubmit={createMaterial}>
          <div className="field"><label htmlFor="material-code">Material code</label><input id="material-code" required maxLength={60} value={materialCode} onChange={event => setMaterialCode(event.target.value)}/></div>
          <div className="field"><label htmlFor="material-name">Material name</label><input id="material-name" required maxLength={160} value={materialName} onChange={event => setMaterialName(event.target.value)}/></div>
          <div className="field"><label htmlFor="material-unit">Unit</label><input id="material-unit" required maxLength={30} value={materialUnit} onChange={event => setMaterialUnit(event.target.value)}/></div>
          <div className="field-wide"><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Save material"}</button></div>
        </form>
        <div className="resource-list"><h3>Active raw materials</h3><ApiList loading={materials.loading} error={materials.error} data={materials.data} emptyTitle="No active raw materials." emptyDetail="Register a material before recording its receipt." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("material-code")?.focus()}>Focus material form</button>}>{items => <ResourceTable headers={["Code","Material","Unit"]}>{items.map(item => <tr key={item.id}><td><strong>{item.code}</strong></td><td>{item.name}</td><td>{item.unit}</td></tr>)}</ResourceTable>}</ApiList></div>
      </section>
    </div>

    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">Goods received</span><h2>Record a material receipt</h2><p>Each receipt line creates a material lot. Quantities and costs are sent as decimal strings.</p></div></div>
      <form className="form-grid" onSubmit={createReceipt}>
        <div className="field"><label htmlFor="receipt-supplier">Supplier</label><select id="receipt-supplier" required value={supplierId} onChange={event => setSupplierId(event.target.value)}><option value="">Choose an active supplier</option>{(suppliers.data || []).filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></div>
        <div className="field"><label htmlFor="received-on">Received on</label><input id="received-on" type="date" required value={receivedOn} onChange={event => setReceivedOn(event.target.value)}/></div>
        <div className="field field-wide"><label htmlFor="receipt-notes">Receipt notes (optional)</label><textarea id="receipt-notes" maxLength={1000} value={receiptNotes} onChange={event => setReceiptNotes(event.target.value)}/></div>
        <div className="field-wide receipt-lines-heading"><h3>Receipt lines</h3><button className="button button-outline button-small" type="button" onClick={addLine}><Plus size={14}/> Add material line</button></div>
        {lines.map((line, index) => <fieldset className="receipt-line" key={line.key}><legend>Line {index + 1}</legend>
          <div className="field"><label htmlFor={`line-material-${line.key}`}>Raw material</label><select id={`line-material-${line.key}`} required value={line.rawMaterialId} onChange={event => updateLine(line.key, "rawMaterialId", event.target.value)}><option value="">Choose a material</option>{(materials.data || []).filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.code} · {item.name} ({item.unit})</option>)}</select></div>
          <div className="field"><label htmlFor={`line-lot-${line.key}`}>Lot code (optional)</label><input id={`line-lot-${line.key}`} maxLength={80} value={line.lotCode} onChange={event => updateLine(line.key, "lotCode", event.target.value)}/></div>
          <div className="field"><label htmlFor={`line-quantity-${line.key}`}>Quantity</label><input id={`line-quantity-${line.key}`} type="number" min="0.001" step="0.001" required value={line.quantity} onChange={event => updateLine(line.key, "quantity", event.target.value)}/></div>
          <div className="field"><label htmlFor={`line-cost-${line.key}`}>Unit cost (INR)</label><input id={`line-cost-${line.key}`} type="number" min="0" step="0.01" required value={line.unitCost} onChange={event => updateLine(line.key, "unitCost", event.target.value)}/></div>
          <div className="field"><label htmlFor={`line-expiry-${line.key}`}>Expiry date (optional)</label><input id={`line-expiry-${line.key}`} type="date" value={line.expiryDate} onChange={event => updateLine(line.key, "expiryDate", event.target.value)}/></div>
          {lines.length > 1 && <button className="text-action remove-line" type="button" onClick={() => setLines(current => current.filter(item => item.key !== line.key))}><Trash2 size={13}/> Remove line</button>}
        </fieldset>)}
        <div className="field-wide"><button className="button button-dark" disabled={busy || !suppliers.data?.some(item => item.is_active) || !materials.data?.some(item => item.is_active)}>{busy ? "Recording…" : "Record goods receipt"}</button></div>
      </form>
    </section>

    <section className="panel panel-table">
      <div className="panel-heading"><div><span className="eyebrow">Received stock records</span><h2>Material lots</h2><p>Lot quantities and costs reflect backend records. No balance is inferred in this screen.</p></div><button className="button button-outline button-small" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={14}/> Refresh</button></div>
      <ApiList loading={lots.loading} error={lots.error} data={lots.data} emptyTitle="No received lots." emptyDetail="Recorded receipt lines appear here as material lots." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("receipt-supplier")?.focus()}>Record a goods receipt</button>}>{items => <ResourceTable headers={["Lot","Supplier","Material","Quantity","Unit cost","Received","Expiry"]}>{items.map(item => { const material = materialById.get(item.raw_material_id); return <tr key={item.id}><td><strong>{item.lot_code}</strong></td><td>{supplierNames.get(item.supplier_id) || "Supplier record"}</td><td>{material ? `${material.name} · ${material.unit}` : item.raw_material_id}</td><td>{item.quantity}{material ? ` ${material.unit}` : ""}</td><td>{formatINR(item.unit_cost)}</td><td>{prettyDate(item.received_on)}</td><td>{prettyDate(item.expiry_date)}</td></tr>; })}</ResourceTable>}</ApiList>
    </section>

    <section className="panel panel-table">
      <div className="panel-heading"><div><span className="eyebrow">Goods received notes</span><h2>Recent receipts</h2><p>Newest 50 receipt records returned by the procurement service.</p></div></div>
      <ApiList loading={receipts.loading} error={receipts.error} data={receipts.data} emptyTitle="No material receipts." emptyDetail="A recorded goods receipt will appear here with its lot lines." emptyAction={<button type="button" className="button button-outline button-small" onClick={() => document.getElementById("receipt-supplier")?.focus()}>Record a goods receipt</button>}>{items => <ResourceTable headers={["Receipt","Supplier","Received","Lines","Lot codes"]}>{items.map(item => <tr key={item.id}><td><strong>{item.receipt_no}</strong></td><td>{item.supplier_name || item.supplier_id}</td><td>{prettyDate(item.received_on)}</td><td>{item.lines.length}</td><td>{item.lines.map(line => line.lot_code || line.material_lot_id).join(", ")}</td></tr>)}</ResourceTable>}</ApiList>
    </section>
  </div>;
}
