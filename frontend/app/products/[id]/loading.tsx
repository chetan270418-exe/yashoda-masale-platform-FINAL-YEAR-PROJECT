import { LoadingState } from "@/components/api-feedback";

export default function ProductDetailLoading() {
  return (
    <section className="content-section">
      <div className="product-detail-grid">
        <div className="skeleton" style={{ aspectRatio: "4/4.5", borderRadius: "6px" }} />
        <div style={{ display: "grid", gap: "16px", alignContent: "start" }}>
          <span className="skeleton skeleton-line short" style={{ height: "14px" }} />
          <span className="skeleton skeleton-line" style={{ height: "38px", width: "70%" }} />
          <span className="skeleton skeleton-line" style={{ height: "16px", width: "90%" }} />
          <LoadingState variant="rows" rows={3} label="Loading spice packs and role pricing" />
        </div>
      </div>
    </section>
  );
}
