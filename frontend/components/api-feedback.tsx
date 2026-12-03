import { AlertCircle, LoaderCircle, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";

export type LoadingVariant = "bar" | "cards" | "table" | "metrics" | "rows";

export function LoadingState({
  label = "Loading your SpiceChain data",
  cards = 0,
  rows = 4,
  variant,
}: {
  label?: string;
  cards?: number;
  rows?: number;
  variant?: LoadingVariant;
}) {
  const mode: LoadingVariant = variant ?? (cards > 0 ? "cards" : "bar");
  const cardCount = cards > 0 ? cards : 4;
  const rowCount = Math.max(1, rows);

  return (
    <div className="state-card state-loading" role="status">
      {mode === "cards" ? (
        <div className="skeleton-list" aria-hidden="true">
          {Array.from({ length: cardCount }, (_, index) => (
            <div className="skeleton-card" key={index}>
              <span className="skeleton skeleton-art"/>
              <span className="skeleton skeleton-line"/>
              <span className="skeleton skeleton-line short"/>
            </div>
          ))}
        </div>
      ) : mode === "metrics" ? (
        <div className="skeleton-metrics-wrap" aria-hidden="true">
          <div className="skeleton-kpis">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="skeleton-kpi" key={index}>
                <span className="skeleton skeleton-line short"/>
                <span className="skeleton skeleton-kpi-value"/>
              </div>
            ))}
          </div>
          <div className="skeleton-panels">
            <span className="skeleton skeleton-panel"/>
            <span className="skeleton skeleton-panel"/>
          </div>
        </div>
      ) : mode === "table" ? (
        <div className="skeleton-table" aria-hidden="true">
          <span className="skeleton skeleton-table-head"/>
          {Array.from({ length: rowCount }, (_, index) => (
            <div className="skeleton-table-row" key={index}>
              <span className="skeleton skeleton-line"/>
              <span className="skeleton skeleton-line short"/>
            </div>
          ))}
        </div>
      ) : mode === "rows" ? (
        <div className="skeleton-rows" aria-hidden="true">
          {Array.from({ length: rowCount }, (_, index) => (
            <div className="skeleton-row" key={index}>
              <span className="skeleton skeleton-thumb"/>
              <div className="skeleton-row-copy">
                <span className="skeleton skeleton-line"/>
                <span className="skeleton skeleton-line short"/>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="skeleton-inline">
          <span className="skeleton skeleton-bar" aria-hidden="true"/>
          <span className="skeleton-label">
            <LoaderCircle className="spin" size={18}/>
            <span>{label}</span>
          </span>
        </div>
      )}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="state-card state-error" role="alert"><AlertCircle size={20}/><div><strong>We couldn’t load this view.</strong><p>{message}</p>{retry && <button className="button button-small button-outline" onClick={retry}>Try again</button>}</div></div>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="state-card state-empty"><PackageOpen size={23}/><div><strong>{title}</strong><p>{detail}</p>{action ? <div className="state-empty-action">{action}</div> : null}</div></div>;
}
