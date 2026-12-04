import { LoadingState } from "@/components/api-feedback";

export default function ShopLoading() {
  return (
    <>
      <section className="shop-hero" aria-hidden="true">
        <div className="shop-hero-inner page-width">
          <div className="shop-hero-copy" style={{ display: "grid", gap: "12px" }}>
            <span className="skeleton skeleton-line short" style={{ height: "14px" }} />
            <span className="skeleton skeleton-line" style={{ height: "44px", width: "75%" }} />
            <span className="skeleton skeleton-line" style={{ height: "16px", width: "62%" }} />
          </div>
          <div className="shop-hero-mosaic">
            <div className="skeleton" style={{ aspectRatio: "4/4.3", minHeight: "230px" }} />
            <div className="shop-hero-stack">
              <div className="skeleton" style={{ aspectRatio: "4/3" }} />
              <div className="skeleton" style={{ aspectRatio: "4/3" }} />
            </div>
          </div>
        </div>
      </section>
      <section className="shop-band">
        <div className="content-section shop-content-inner">
          <LoadingState variant="cards" cards={8} label="Loading Yashoda Masale catalogue" />
        </div>
      </section>
    </>
  );
}
