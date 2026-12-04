import { LoadingState } from "@/components/api-feedback";

export default function PortalLoading() {
  return (
    <div className="portal-loading">
      <LoadingState variant="metrics" label="Loading SpiceChain workspace" />
    </div>
  );
}
