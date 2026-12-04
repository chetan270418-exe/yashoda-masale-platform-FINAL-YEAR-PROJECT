"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, AlertTriangle, ArrowUpRight, Boxes, ChartNoAxesCombined, ClipboardList, FileText, Factory, LayoutDashboard, LogOut, MessageCircle, PackageSearch, ScanLine, ShieldAlert, ShoppingBasket, Tag, Truck, Warehouse } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useAuth } from "@/components/providers";
import { LoadingState } from "@/components/api-feedback";
import { AnalyticsPanel, AssistantPanel, FactoryPanel, ForecastPanel, InvoicesPanel, OrdersPanel, QrPanel, ReorderPanel, ScanLogPanel, WarehousePanel } from "@/components/portal/panels";
import { CatalogAdminPanel } from "@/components/portal/catalog-panel";
import { ProcurementPanel } from "@/components/portal/procurement-panel";
import { RecallPanel } from "@/components/portal/recall-panel";

type NavLink = { href: string; label: string; icon: typeof LayoutDashboard };

function linksFor(role: string): NavLink[] {
  const common: NavLink[] = [{ href: "/portal", label: "Overview", icon: LayoutDashboard }, { href: "/portal/orders", label: "Orders", icon: ClipboardList }, { href: "/portal/invoices", label: "Invoices", icon: FileText }, { href: "/portal/assistant", label: "SpiceChain AI", icon: MessageCircle }];
  if (role === "owner") return [{ href: "/portal", label: "Overview", icon: LayoutDashboard }, { href: "/portal/analytics", label: "Sales insight", icon: ChartNoAxesCombined }, { href: "/portal/products", label: "Products", icon: Tag }, { href: "/portal/materials", label: "Materials", icon: Truck }, { href: "/portal/factory", label: "Factory", icon: Factory }, { href: "/portal/warehouse", label: "Warehouse", icon: Warehouse }, { href: "/portal/forecasts", label: "Forecasts", icon: Activity }, { href: "/portal/reorder", label: "Reorder advice", icon: Boxes }, { href: "/portal/orders", label: "Orders", icon: ClipboardList }, { href: "/portal/invoices", label: "Invoices", icon: FileText }, { href: "/portal/assistant", label: "SpiceChain AI", icon: MessageCircle }, { href: "/portal/batch-qr", label: "Batch QR", icon: ScanLine }, { href: "/portal/scan-log", label: "Scan log", icon: PackageSearch }, { href: "/portal/recalls", label: "Recall Intel", icon: AlertTriangle }];
  if (role === "factory") return [{ href: "/portal", label: "Overview", icon: LayoutDashboard }, { href: "/portal/materials", label: "Materials", icon: Truck }, { href: "/portal/factory", label: "Production & quality", icon: Factory }, { href: "/portal/forecasts", label: "Forecasts", icon: Activity }, { href: "/portal/reorder", label: "Reorder advice", icon: Boxes }, { href: "/portal/orders", label: "Orders", icon: ClipboardList }, { href: "/portal/assistant", label: "SpiceChain AI", icon: MessageCircle }, { href: "/portal/batch-qr", label: "Batch QR", icon: ScanLine }, { href: "/portal/recalls", label: "Recall Intel", icon: AlertTriangle }];
  if (role === "warehouse") return [{ href: "/portal", label: "Overview", icon: LayoutDashboard }, { href: "/portal/warehouse", label: "Stock alerts", icon: Warehouse }, { href: "/portal/reorder", label: "Reorder advice", icon: Boxes }, { href: "/portal/orders", label: "Orders", icon: ClipboardList }, { href: "/portal/invoices", label: "Invoices", icon: FileText }, { href: "/portal/forecasts", label: "Forecasts", icon: Activity }];
  if (["dealer", "distributor", "consumer"].includes(role)) return [...common, { href: "/shop", label: "Build an order", icon: ShoppingBasket }];
  return common;
}

function Overview({ role }: { role: string }) {
  if (role === "owner") return <AnalyticsPanel compact/>;
  if (role === "factory") return <FactoryPanel compact/>;
  if (role === "warehouse") return <WarehousePanel compact/>;
  return <OrdersPanel compact/>;
}

const pages: Record<string, { title: string; subtitle: string }> = {
  home: { title: "Your SpiceChain workspace", subtitle: "A clear view of the work connected to your account." },
  analytics: { title: "Sales insight", subtitle: "Order-backed totals from the owner analytics service." },
  products: { title: "Products & pricing", subtitle: "Edit storefront products, pack sizes, studio images and role tier pricing." },
  materials: { title: "Materials & receipts", subtitle: "Record suppliers, raw materials and incoming lots from the procurement service." },
  factory: { title: "Factory records", subtitle: "Plans, batches and recorded quality checks." },
  warehouse: { title: "Warehouse watch", subtitle: "Expiry and low-stock alerts from current inventory records." },
  forecasts: { title: "Forecast evaluation", subtitle: "Compare forecast evaluations returned by the backend." },
  reorder: { title: "Reorder advice", subtitle: "See the inputs behind each backend reorder estimate." },
  orders: { title: "Orders", subtitle: "Orders visible to your account under the backend’s role rules." },
  invoices: { title: "Invoices", subtitle: "Invoices returned for your account or staff role." },
  assistant: { title: "Ask SpiceChain AI", subtitle: "Answers cite approved information; agent actions remain under your control." },
  "batch-qr": { title: "Batch QR print", subtitle: "Issue a one-time public trace link for a recorded batch." },
  "scan-log": { title: "Verification scans", subtitle: "Owner-only scan results with fingerprint fields returned by the API." },
  recalls: { title: "Recall Intelligence", subtitle: "Bi-directional traceability from supplier lots to partners with human-approved notification drafts." },
};

export function PortalApp() {
  const { user, loading, sessionExpired, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const role = user?.role_name.toLowerCase() || "";
  const nav = useMemo(() => linksFor(role), [role]);
  const key = pathname.replace(/^\/portal\/?/, "").split("/").filter(Boolean)[0] || "home";
  const activePage = pages[key];

  useEffect(() => {
    if (!loading && !user) {
      const target = sessionExpired
        ? `/account/login?expired=1&next=${encodeURIComponent(pathname)}`
        : `/account/login?next=${encodeURIComponent(pathname)}`;
      router.replace(target);
    }
  }, [loading, user, sessionExpired, pathname, router]);
  useEffect(() => { if (user && key !== "home" && !nav.some(item => item.href === pathname)) router.replace("/portal"); }, [user, key, nav, pathname, router]);

  if (loading || !user) return <div className="portal-loading"><LoadingState label={loading ? "Opening your secure workspace" : "Taking you to sign in"} variant="metrics"/></div>;
  if (!activePage || (key !== "home" && !nav.some(item => item.href === pathname))) return <div className="portal-loading"><div className="state-card state-error" role="alert"><ShieldAlert size={20}/><div><strong>This area is not part of your role.</strong><p>Your workspace only shows the sections your account is allowed to open. Use the menu on the left to continue.</p></div></div></div>;

  return <div className="portal-layout"><aside className="portal-sidebar"><Link className="portal-brand" href="/"><strong>YASHODA MASALE</strong><small>SPICECHAIN WORKSPACE</small></Link><div className="portal-role-label">{role} workspace</div><nav className="portal-nav" aria-label="Workspace navigation">{nav.map(item => { const Icon = item.icon; const current = item.href === "/portal" ? key === "home" : item.href === pathname; return <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined}><Icon size={16}/><span>{item.label}</span></Link>; })}</nav><button className="portal-logout" onClick={() => { logout(); router.replace("/"); }}><LogOut size={15}/> Sign out</button></aside>
    <section className="portal-main"><div className="portal-topbar"><div><small>SpiceChain workspace / {role}</small><strong>{activePage.title}</strong></div><div className="portal-profile"><span className="demo-badge" title="This workspace reads synthetic seeded data, not live sponsor records.">Demo data</span><span className="profile-avatar" aria-hidden="true">{user.full_name.trim().charAt(0).toUpperCase()}</span><div><b>{user.full_name}</b><small>{user.role_name}</small></div><Link className="portal-exit" href="/" aria-label="Return to storefront"><ArrowUpRight size={16}/></Link></div></div><div className="portal-content"><div className="portal-heading"><div><h1>{activePage.title}</h1><p>{activePage.subtitle}</p></div></div>
      {key === "home" && <Overview role={role}/>}
      {key === "analytics" && <AnalyticsPanel/>}
      {key === "products" && <CatalogAdminPanel/>}
      {key === "materials" && <ProcurementPanel/>}
      {key === "factory" && <FactoryPanel/>}
      {key === "warehouse" && <WarehousePanel/>}
      {key === "forecasts" && <ForecastPanel/>}
      {key === "reorder" && <ReorderPanel/>}
      {key === "orders" && <OrdersPanel/>}
      {key === "invoices" && <InvoicesPanel/>}
      {key === "assistant" && <AssistantPanel/>}
      {key === "batch-qr" && <QrPanel/>}
      {key === "scan-log" && <ScanLogPanel/>}
      {key === "recalls" && <RecallPanel role={role}/>}
    </div></section></div>;
}
