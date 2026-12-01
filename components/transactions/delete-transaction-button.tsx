"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmationModal from "@/components/ui/confirmation-modal";

type DeleteTransactionButtonProps = {
  id: string;
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  label?: string;
  iconSize?: number;
  redirectOnSuccess?: boolean;
};

function isRedirectError(error: unknown) {
  return (
    Boolean(error) &&
    typeof error === "object" &&
    "digest" in (error as object) &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

export default function DeleteTransactionButton({
  id,
  action,
  className,
  label,
  iconSize = 16,
  redirectOnSuccess = false,
}: DeleteTransactionButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const openModal = () => {
    setErrorMsg("");
    setIsOpen(true);
  };

  const closeModal = () => {
    if (isPending) return;
    setIsOpen(false);
    setErrorMsg("");
  };

  useEffect(() => {
    if (!isOpen) return;
    cancelButtonRef.current?.focus();
  }, [isOpen]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

    const formData = new FormData(event.currentTarget);
    setErrorMsg("");

    startTransition(async () => {
      try {
        await action(formData);
        if (!redirectOnSuccess) {
          setIsOpen(false);
          toast.success("Transaksi berhasil dihapus.");
          router.refresh();
        }
      } catch (error: unknown) {
        if (isRedirectError(error)) {
          throw error;
        }
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Transaksi gagal dihapus.";
        setErrorMsg(message);
        toast.error(message);
      }
    });
  };

  return (
    <>
      <button
        type="button"
        aria-label="Hapus transaksi"
        title="Hapus transaksi"
        className={className || "btn-danger-icon"}
        onClick={openModal}
        disabled={isPending}
      >
        <Trash2 size={iconSize} className={label ? "mr-1.5 inline-block" : ""} />
        {label}
      </button>

      <ConfirmationModal
        isOpen={isOpen}
        onClose={closeModal}
        closeDisabled={isPending}
        title="Hapus transaksi?"
        description="Tindakan ini tidak bisa dibatalkan."
        icon={
          <div className="inline-flex rounded-full bg-[var(--lk-expense-bg)] p-2 text-[var(--lk-expense)]">
            <AlertTriangle size={18} />
          </div>
        }
      >
        {errorMsg ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border px-3 py-2 text-xs font-medium" style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" }}
          >
            {errorMsg}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            className="btn-secondary w-full sm:w-auto"
            onClick={closeModal}
            disabled={isPending}
          >
            Batal
          </button>
          <form onSubmit={handleSubmit} className="inline-block sm:w-auto w-full">
            <input type="hidden" name="id" value={id} />
            <button
              type="submit"
              aria-busy={isPending}
              className="inline-flex w-full items-center justify-center rounded-lg bg-[var(--lk-expense)] px-4 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              disabled={isPending}
            >
              {isPending ? (
                <span className="inline-flex items-center gap-2">
                  <LoaderCircle size={16} className="animate-spin" />
                  Menghapus...
                </span>
              ) : (
                "Hapus"
              )}
            </button>
          </form>
        </div>
      </ConfirmationModal>
    </>
  );
}
