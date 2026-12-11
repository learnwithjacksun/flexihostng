"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";

const labels: Record<string, string> = {
  accounts: "Social media accounts",
  boosting: "Social media boosting",
  numbers: "Virtual numbers",
  orders: "My orders",
  wallet: "Fund wallet",
  transactions: "Transactions",
  settings: "Settings",
  developers: "Developers",
  admin: "Admin",
  users: "Users",
  "payment-providers": "Payment providers",
  "service-providers": "Service providers",
  "smm-services": "SMM services",
  activity: "Activity log",
};

export default function Breadcrumbs() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return null;

  const crumbs = parts.map((seg, i) => ({
    href: "/" + parts.slice(0, i + 1).join("/"),
    // Dynamic segments (order ids) get a generic label.
    label:
      parts[0] === "admin" && seg === "orders"
        ? "Orders"
        : (labels[seg] ??
          (parts[i - 1] === "orders" ? "Order details" : parts[0] === "admin" && parts[i - 1] === "users" ? "User details" : decodeURIComponent(seg))),
  }));

  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <li>
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
        </li>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.href} className="flex items-center gap-1.5">
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden />
              {last ? (
                <span aria-current="page" className="font-medium text-foreground">
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="hover:text-foreground">
                  {c.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
