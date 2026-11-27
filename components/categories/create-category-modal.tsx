"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import Dialog from "@/components/ui/dialog";
import FormSelect from "@/components/ui/form-select";
import SubmitButton from "@/components/ui/submit-button";

type CreateCategoryModalProps = {
  createAction: (formData: FormData) => Promise<void>;
  className?: string;
};

export default function CreateCategoryModal({
  createAction,
  className = "btn-primary h-10 px-4 gap-1.5 text-sm font-semibold",
}: CreateCategoryModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleClose = () => {
    if (isPending) return;
    setIsOpen(false);
    setErrorMsg("");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg("");
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      try {
        await createAction(formData);
        setIsOpen(false);
        toast.success("Kategori baru berhasil ditambahkan.");
      } catch (error: unknown) {
        setErrorMsg(error instanceof Error ? error.message : "Gagal menyimpan kategori.");
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setErrorMsg("");
          setIsOpen(true);
        }}
        className={className}
      >
        <Plus size={16} />
        <span>Tambah Kategori</span>
      </button>

      <Dialog
        isOpen={isOpen}
        onClose={handleClose}
        closeDisabled={isPending}
        title="Buat Kategori Baru"
        description="Tambahkan kategori pemasukan atau pengeluaran agar pencatatan lebih rapi."
      >
        {errorMsg ? (
          <div role="alert" className="ui-alert ui-alert--error mb-4">
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Nama kategori
            </label>
            <input
              aria-label="Nama kategori"
              type="text"
              name="name"
              placeholder="Contoh: Belanja Bulanan"
              className="input-base"
              required
              disabled={isPending}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Tipe
            </label>
            <FormSelect
              name="type"
              defaultValue="expense"
              options={[
                { value: "expense", label: "Pengeluaran" },
                { value: "income", label: "Pemasukan" },
              ]}
              required
            />
          </div>

          <div className="pt-2 flex gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={isPending}
              className="btn-secondary flex-1"
            >
              Batal
            </button>
            <SubmitButton
              className="btn-primary flex-1 font-semibold"
              pendingText="Menyimpan..."
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : "Simpan Kategori"}
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
