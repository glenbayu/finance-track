import Link from "next/link";
import { Copy } from "lucide-react";

type DuplicateTransactionButtonProps = {
  id: string;
  className?: string;
  label?: string;
  iconSize?: number;
};

export default function DuplicateTransactionButton({
  id,
  className,
  label = "Duplikat",
  iconSize = 16,
}: DuplicateTransactionButtonProps) {
  return (
    <Link
      href={`/transactions/new?duplicateId=${encodeURIComponent(id)}`}
      aria-label="Duplikat transaksi"
      title="Duplikat transaksi"
      className={className || "btn-secondary h-8 gap-1 px-2 text-xs"}
    >
      <Copy size={iconSize} className={label ? "mr-1.5 inline-block" : ""} />
      {label}
    </Link>
  );
}
