import ForceLightTheme from "@/components/force-light-theme";
import Footer from "@/components/footer";
import Header from "@/components/header";
import LandingMotion from "@/components/landing/motion-config";
import WhatsAppFab from "@/components/whatsapp-fab";
import { getSiteLinks } from "@/lib/site-links";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const links = await getSiteLinks();
  return (
    <>
      {/* Marketing pages are always light (see lib/theme.ts), so there's no theme toggle here. */}
      <ForceLightTheme />
      <LandingMotion>
        <Header themeToggle={false} links={links} />
        <main className="flex-1">{children}</main>
        <Footer links={links} />
        <WhatsAppFab links={links} />
      </LandingMotion>
    </>
  );
}
