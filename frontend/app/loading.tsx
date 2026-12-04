import { LoadingState } from "@/components/api-feedback";

export default function HomeLoading() {
  return (
    <div className="content-section" style={{ display: "grid", gap: "24px" }}>
      <div className="panel">
        <span className="skeleton skeleton-line short" style={{ display: "block", height: "14px", marginBottom: "14px" }} />
        <span className="skeleton skeleton-line" style={{ display: "block", height: "42px", width: "68%", marginBottom: "12px" }} />
        <span className="skeleton skeleton-line" style={{ display: "block", height: "16px", width: "45%" }} />
      </div>
      <LoadingState variant="cards" cards={4} label="Loading featured spice collection" />
    </div>
  );
}
