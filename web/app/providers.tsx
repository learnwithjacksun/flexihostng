"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import AuthModal from "@/components/auth-modal";
import SignupBonusModal from "@/components/signup-bonus-modal";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 60 * 1000 } },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <AuthModal />
      <SignupBonusModal />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
