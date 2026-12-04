import type { Metadata } from "next";
import { AppProviders } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/footer";
import { SiteLoader } from "@/components/cinematic/site-loader";
import "./globals.css";
import "./motion.css";

export const metadata: Metadata = {
  title: { default: "Yashoda Masale — Ground with care", template: "%s | Yashoda Masale" },
  description: "Explore Yashoda Masale spices and follow recorded batch details through SpiceChain.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body>
    <noscript><style>{".reveal{opacity:1 !important;transform:none !important}.split-word{opacity:1 !important;transform:none !important}.image-mask-clip{clip-path:inset(0) !important}.line-mask-inner{opacity:1 !important;transform:none !important}.scroll-word{opacity:1 !important}.journey-frame:first-child{opacity:1 !important}"}</style></noscript>
    <AppProviders><SiteLoader/><SiteHeader/><main id="main">{children}</main><SiteFooter/></AppProviders>
  </body></html>;
}
