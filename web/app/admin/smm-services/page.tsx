"use client";

import { PageHeader } from "@/components/admin/ui";
import ServicesTable from "@/components/admin/services-tab";

export default function AdminSmmServices() {
  return (
    <div>
      <PageHeader title="SMM services" />
      <ServicesTable />
    </div>
  );
}
