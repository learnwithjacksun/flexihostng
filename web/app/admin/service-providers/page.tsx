"use client";

import { PageHeader } from "@/components/admin/ui";
import ProvidersTab from "@/components/admin/providers-tab";

export default function AdminServiceProviders() {
  return (
    <div>
      <PageHeader
        title="Service providers"
        subtitle="The APIs that fulfil orders: SMM panels (Perfect Panel or any standard API v2), virtual numbers and accounts. Keys are encrypted before they're stored and are never shown again."
      />
      <ProvidersTab />
    </div>
  );
}
