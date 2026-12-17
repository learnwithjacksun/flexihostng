"use client";

import { Badge, isDebit, txLabel, txTone, when } from "@/components/admin/ui";
import type { Column } from "@/components/admin/data-table";
import CopyButton from "@/components/ui/copy-button";
import { formatNaira } from "@/lib/money";

export type AdminTx = {
  id: string;
  type: string;
  status: "pending" | "success" | "failed";
  amount: number;
  gateway: string | null;
  reference: string;
  description: string | null;
  user: string;
  createdAt: string;
};
export type TxResp = { items: AdminTx[]; total: number; totalPages: number; pageSize: number };

/** Reusable transaction columns (the user-details page hides the user column). */
export function txColumns(showUser = true): Column<AdminTx>[] {
  return [
    {
      key: "tx",
      header: "Transaction",
      cell: (t) => (
        <div className="min-w-0">
          <p className="max-w-64 truncate font-medium">{t.description || txLabel[t.type] || t.type}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <span className="max-w-40 truncate">{t.reference}</span>
            <CopyButton text={t.reference} variant="icon" className="!size-6" />
          </p>
        </div>
      ),
    },
    ...(showUser ? [{ key: "user", header: "User", hideOnMobile: true, cell: (t: AdminTx) => <span className="block max-w-48 truncate">{t.user}</span> }] : []),
    { key: "type", header: "Type", hideOnMobile: true, cell: (t) => <span>{txLabel[t.type] ?? t.type}</span> },
    { key: "gateway", header: "Gateway", hideOnMobile: true, cell: (t) => <span className="capitalize text-muted">{t.gateway ?? "-"}</span> },
    { key: "amount", header: "Amount", align: "right", cell: (t) => <b>{isDebit(t.type) ? "-" : "+"}{formatNaira(t.amount)}</b> },
    { key: "status", header: "Status", cell: (t) => <Badge tone={txTone[t.status]}>{t.status}</Badge> },
    { key: "date", header: "Date", hideOnMobile: true, cell: (t) => <span className="text-muted">{when(t.createdAt)}</span> },
  ];
}

export const txFilters = [
  {
    key: "type",
    type: "select" as const,
    label: "All types",
    options: [
      { value: "topup", label: "Top-ups" },
      { value: "purchase", label: "Purchases" },
      { value: "refund", label: "Refunds" },
      { value: "admin_credit", label: "Admin credits" },
      { value: "admin_debit", label: "Admin debits" },
      { value: "bonus", label: "Bonuses" },
      { value: "referral", label: "Referral rewards" },
    ],
  },
  {
    key: "status",
    type: "select" as const,
    label: "All statuses",
    options: [{ value: "success", label: "Success" }, { value: "pending", label: "Pending" }, { value: "failed", label: "Failed" }],
  },
  {
    key: "gateway",
    type: "select" as const,
    label: "All gateways",
    options: [{ value: "paystack", label: "Paystack" }, { value: "korapay", label: "Korapay" }, { value: "questpay", label: "Questpay" }],
  },
  { key: "from", type: "date" as const, label: "From" },
  { key: "to", type: "date" as const, label: "To" },
];

