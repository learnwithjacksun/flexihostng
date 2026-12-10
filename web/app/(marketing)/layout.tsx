import ForceLightTheme from "@/components/force-light-theme";
import Footer from "@/components/footer";
import Header from "@/components/header";
import LandingMotion from "@/components/landing/motion-config";
import WhatsAppFab from "@/components/whatsapp-fab";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Marketing pages are always light (see lib/theme.ts), so there's no theme toggle here. */}
      <ForceLightTheme />
      <LandingMotion>
        <Header themeToggle={false} />
        <main className="flex-1">{children}</main>
        <Footer />
        <WhatsAppFab />
      </LandingMotion>
    </>
  );
}
