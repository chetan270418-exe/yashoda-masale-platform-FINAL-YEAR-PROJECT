import { LoadingState } from "@/components/api-feedback";

export default function TraceLoading() {
  return (
    <section className="content-section">
      <LoadingState variant="rows" rows={4} label="Loading batch traceability records" />
    </section>
  );
}
