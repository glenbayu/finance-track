"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

type TransactionTableRowProps = {
  href: string;
  children: ReactNode;
};

export default function TransactionTableRow({ href, children }: TransactionTableRowProps) {
  const router = useRouter();

  const handleClick = (event: React.MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    // Ignore clicks originating from interactive controls or modals inside the row
    if (target.closest("a, button, input, select, textarea, dialog, [role='button']")) {
      return;
    }
    router.push(href);
  };

  return (
    <tr
      onClick={handleClick}
      className="group border-b transition-colors tx-row-hover cursor-pointer"
      style={{ borderColor: "var(--lk-border)" }}
    >
      {children}
    </tr>
  );
}
