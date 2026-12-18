import { Suspense } from "react";
import Breadcrumbs from "@/components/breadcrumbs";
import Header from "@/components/header";
import { getSiteLinks } from "@/lib/site-links";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const links = await getSiteLinks();
  return (
    <>
      <Header links={links} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-6">
        <Suspense fallback={<div className="mb-6 h-5" />}>
          <Breadcrumbs />
        </Suspense>
        {children}
      </main>
    </>
  );
}
