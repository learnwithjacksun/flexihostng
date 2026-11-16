"use client";

import { PageHeader } from "@/components/admin/ui";
import OrdersTable from "@/components/admin/orders-tab";

export default function AdminOrders() {
  return (
    <div>
      <PageHeader title="Orders" />
      <OrdersTable />
    </div>
  );
}
