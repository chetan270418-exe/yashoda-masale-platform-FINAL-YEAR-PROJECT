import { AlertCircle, LoaderCircle, PackageOpen } from "lucide-react";

export function LoadingState({ label = "Loading your SpiceChain data" }: { label?: string }) {
  return <div className="state-card" role="status"><LoaderCircle className="spin" size={20}/><span>{label}</span></div>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="state-card state-error" role="alert"><AlertCircle size={20}/><div><strong>We couldn’t load this view.</strong><p>{message}</p>{retry && <button className="button button-small button-outline" onClick={retry}>Try again</button>}</div></div>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return <div className="state-card state-empty"><PackageOpen size={23}/><div><strong>{title}</strong><p>{detail}</p>{action}</div></div>;
}
