import type { Metadata } from "next";
import { AppProviders } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/footer";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Yashoda Masale — Ground with care", template: "%s | Yashoda Masale" },
  description: "Explore Yashoda Masale spices and follow recorded batch details through SpiceChain.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AppProviders><SiteHeader/><main id="main">{children}</main><SiteFooter/></AppProviders></body></html>;
}
