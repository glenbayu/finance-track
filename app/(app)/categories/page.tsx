import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import CreateCategoryModal from "@/components/categories/create-category-modal";
import FormSelect from "@/components/ui/form-select";
import SubmitButton from "@/components/ui/submit-button";
import ConfirmSubmitButton from "@/components/ui/confirm-submit-button";
import { requireUser } from "@/lib/supabase/auth";
import { getCategoryVisuals } from "@/lib/utils/icons";
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  editCategory,
  mergeCategory,
  unarchiveCategory,
} from "@/app/(app)/categories/actions";
import { Archive, ChevronRight, FolderSearch } from "lucide-react";

type CategoryType = "income" | "expense";

type CategoriesPageProps = {
  searchParams?: Promise<{
    tab?: string;
  }>;
};

type CategoryRow = {
  id: string;
  user_id: string | null;
  name: string;
  type: CategoryType;
  created_at: string | null;
  archived_at: string | null;
};

type UsageCounter = {
  transactions: number;
  budgets: number;
  templates: number;
  total: number;
};

function isMissingTableError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  return code === "42P01";
}

function usageSummaryText(counter: UsageCounter) {
  if (counter.total <= 0) return "Belum dipakai";
  return `${counter.total} pemakaian`;
}

export default async function CategoriesPage({ searchParams }: CategoriesPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const rawTab = params?.tab || "all";
  const activeTab = ["all", "income", "expense", "archived"].includes(rawTab) ? rawTab : "all";

  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, user_id, name, type, created_at, archived_at")
    .or(`user_id.eq.${user.id},user_id.is.null`)
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat kategori: ${error.message}`);
  }

  const allCategories = (categories ?? []) as CategoryRow[];
  const activeCategories = allCategories.filter((item) => !item.archived_at);
  const archivedCategories = allCategories.filter((item) => Boolean(item.archived_at));

  const userCategoryIds = allCategories
    .filter((item) => item.user_id === user.id)
    .map((item) => item.id);

  const usageMap = new Map<string, UsageCounter>();
  userCategoryIds.forEach((id) => {
    usageMap.set(id, { transactions: 0, budgets: 0, templates: 0, total: 0 });
  });

  if (userCategoryIds.length > 0) {
    const [txUsage, budgetUsage, templateUsage] = await Promise.all([
      supabase
        .from("transactions")
        .select("category_id")
        .eq("user_id", user.id)
        .in("category_id", userCategoryIds),
      supabase
        .from("budgets")
        .select("category_id")
        .eq("user_id", user.id)
        .in("category_id", userCategoryIds),
      supabase
        .from("quick_add_templates")
        .select("category_id")
        .eq("user_id", user.id)
        .in("category_id", userCategoryIds),
    ]);

    if (txUsage.error) throw new Error(txUsage.error.message);
    if (budgetUsage.error && !isMissingTableError(budgetUsage.error)) {
      throw new Error(budgetUsage.error.message);
    }
    if (templateUsage.error && !isMissingTableError(templateUsage.error)) {
      throw new Error(templateUsage.error.message);
    }

    (txUsage.data ?? []).forEach((row) => {
      const categoryId = row.category_id ?? "";
      const current = usageMap.get(categoryId);
      if (!current) return;
      current.transactions += 1;
      current.total += 1;
    });

    (budgetUsage.data ?? []).forEach((row) => {
      const categoryId = row.category_id ?? "";
      const current = usageMap.get(categoryId);
      if (!current) return;
      current.budgets += 1;
      current.total += 1;
    });

    (templateUsage.data ?? []).forEach((row) => {
      const categoryId = row.category_id ?? "";
      const current = usageMap.get(categoryId);
      if (!current) return;
      current.templates += 1;
      current.total += 1;
    });
  }

  const activeByType = {
    income: activeCategories.filter((item) => item.type === "income"),
    expense: activeCategories.filter((item) => item.type === "expense"),
  };

  const renderCategoryCard = (category: CategoryRow, archived = false) => {
    const isOwned = category.user_id === user.id;
    const usage = usageMap.get(category.id) ?? {
      transactions: 0,
      budgets: 0,
      templates: 0,
      total: 0,
    };
    const mergeTargets = activeCategories.filter(
      (target) => target.type === category.type && target.id !== category.id,
    );
    const visuals = getCategoryVisuals(category.name, category.type, 18);

    return (
      <details
        key={category.id}
        className="group overflow-hidden rounded-2xl border transition-colors hover:bg-[var(--lk-surface-hover)] shadow-2xs"
        style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
      >
        <summary className="flex cursor-pointer items-center justify-between gap-4 p-4 outline-none list-none [&::-webkit-details-marker]:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
              {visuals.icon}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                {category.name}
              </p>
              <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                {isOwned ? usageSummaryText(usage) : "Kategori sistem"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {archived && category.archived_at ? (
              <span className="chip-neutral">
                Arsip
              </span>
            ) : null}
            <div className="transition-transform group-open:rotate-90" style={{ color: "var(--lk-text-faint)" }}>
              <ChevronRight size={18} />
            </div>
          </div>
        </summary>

        <div
          className="mx-4 mb-4 mt-1 space-y-4 rounded-lg border-t px-4 pb-4 pt-3"
          style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-bg)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className={category.type === "income" ? "chip-income" : "chip-expense"}>
              {category.type === "income" ? "Pemasukan" : "Pengeluaran"}
            </span>
            <span className="chip-neutral">{isOwned ? "Kustom" : "Default"}</span>
          </div>

          {isOwned ? (
            <p className="text-xs text-[var(--lk-text-muted)]">
              Terpakai di: {usage.transactions} Transaksi &bull; {usage.budgets} Anggaran &bull; {usage.templates} Template
            </p>
          ) : (
            <p className="text-xs text-[var(--lk-text-muted)]">
              Kategori bawaan sistem bersifat statis dan tidak bisa diubah atau dihapus.
            </p>
          )}

          {isOwned ? (
            <div className="flex gap-2">
              {archived ? (
                <form action={unarchiveCategory} className="flex-1">
                  <input type="hidden" name="id" value={category.id} />
                  <SubmitButton className="btn-secondary min-h-11 md:min-h-9 h-auto w-full text-xs" pendingText="Proses...">
                    Batal arsip
                  </SubmitButton>
                </form>
              ) : (
                <form action={archiveCategory} className="flex-1">
                  <input type="hidden" name="id" value={category.id} />
                  <SubmitButton className="btn-secondary min-h-11 md:min-h-9 h-auto w-full text-xs" pendingText="Proses...">
                    Arsipkan
                  </SubmitButton>
                </form>
              )}

              <form action={deleteCategory} className="flex-1">
                <input type="hidden" name="id" value={category.id} />
                <ConfirmSubmitButton
                  title="Hapus kategori?"
                  description={`Kategori ${category.name} akan dihapus permanen. Arsipkan jika hanya ingin menyembunyikannya.`}
                  className="btn-secondary min-h-11 md:min-h-9 h-auto w-full text-xs" style={{ color: "var(--lk-expense)" }}
                >
                  Hapus
                </ConfirmSubmitButton>
              </form>
            </div>
          ) : null}

          {isOwned ? (
            <>
              <details
                className="group/edit mb-2 rounded-lg border p-3"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between outline-none [&::-webkit-details-marker]:hidden text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  <span>Edit kategori</span>
                  <ChevronRight size={14} className="text-[var(--lk-text-faint)] transition-transform group-open/edit:rotate-90" />
                </summary>
                <form action={editCategory} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={category.id} />
                  <div>
                    <label className="mb-1 block text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                      Nama kategori
                    </label>
                    <input
                      aria-label="Nama kategori"
                      type="text"
                      name="name"
                      defaultValue={category.name}
                      className="input-base text-sm py-1.5"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>Tipe</label>
                    <FormSelect
                      name="type"
                      defaultValue={category.type}
                      options={[
                        { value: "expense", label: "Pengeluaran" },
                        { value: "income", label: "Pemasukan" },
                      ]}
                      required
                    />
                  </div>
                  <SubmitButton className="btn-primary min-h-11 md:min-h-8 h-auto px-3 text-xs" pendingText="Menyimpan...">
                    Simpan perubahan
                  </SubmitButton>
                </form>
              </details>

              <details
                className="group/merge rounded-lg border p-3"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between outline-none [&::-webkit-details-marker]:hidden text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  <span>Gabungkan (Merge) Kategori</span>
                  <ChevronRight size={14} className="text-[var(--lk-text-faint)] transition-transform group-open/merge:rotate-90" />
                </summary>
                <form action={mergeCategory} className="mt-3 space-y-3">
                  <input type="hidden" name="source_id" value={category.id} />
                  <div>
                    <FormSelect
                      name="target_id"
                      defaultValue=""
                      placeholder="Pilih kategori tujuan..."
                      options={[
                        { value: "", label: "Pilih kategori tujuan...", disabled: true },
                        ...mergeTargets.map((target) => ({
                          value: target.id,
                          label: target.name,
                        })),
                      ]}
                      required
                    />
                  </div>
                  <p className="text-xs text-[var(--lk-text-muted)]">
                    Data yang memakai kategori ini akan dipindahkan ke kategori tujuan di atas.
                  </p>
                  <SubmitButton
                    className="btn-primary min-h-11 md:min-h-8 h-auto px-3 text-xs"
                    pendingText="Merge..."
                    disabled={mergeTargets.length === 0}
                  >
                    Merge sekarang
                  </SubmitButton>
                </form>
              </details>
            </>
          ) : null}
        </div>
      </details>
    );
  };

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="categories"
      maxWidth="6xl"
      eyebrow="Organisasi data"
      heroIcon={<PageHeaderIcon variant="categories" />}
      title="Kategori transaksi"
      description="Kelola kategori pemasukan dan pengeluaran dengan rapi"
      headerActions={<CreateCategoryModal createAction={createCategory} />}
      mobileActions={
        <CreateCategoryModal
          createAction={createCategory}
          className="btn-primary w-full h-10 justify-center gap-2 text-sm font-medium"
        />
      }
    >
      <section className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <article className="lk-hero-balance flex flex-col justify-between !p-5">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
              Kategori aktif
            </span>
            <p className="mt-2 text-2xl font-bold figure text-white">
              {activeCategories.length}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--lk-hero-muted)" }}>
                pos
              </span>
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: "var(--lk-hero-accent)" }}>
              <span>{activeByType.expense.length} Pengeluaran</span>
              <span>&middot;</span>
              <span>{activeByType.income.length} Pemasukan</span>
            </div>
          </article>

          <article className="stat-card flex flex-col justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Kategori kustom aktif
            </span>
            <p className="mt-2 text-2xl font-bold figure" style={{ color: "var(--lk-text)" }}>
              {activeCategories.filter((c) => c.user_id === user.id).length}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--lk-text-muted)" }}>
                buatanmu
              </span>
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Dapat diedit, digabung, atau diarsipkan
            </p>
          </article>

          <article className="stat-card flex flex-col justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Diarsipkan
            </span>
            <p className="mt-2 text-2xl font-bold figure" style={{ color: "var(--lk-text)" }}>
              {archivedCategories.length}{" "}
              <span className="text-sm font-normal" style={{ color: "var(--lk-text-muted)" }}>
                kategori
              </span>
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Riwayat transaksi lama tetap terjaga
            </p>
          </article>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              {activeTab === "archived"
                ? `Arsip kategori (${archivedCategories.length})`
                : `Kategori aktif (${activeCategories.length})`}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Klik kartu kategori untuk melihat detail pemakaian, mengedit, menggabungkan, atau mengarsipkan.
            </p>
          </div>

          <div className="flex rounded-xl p-1 w-full sm:w-auto shrink-0 border" style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}>
            {[
              { key: "all", label: "Semua" },
              { key: "income", label: "Pemasukan" },
              { key: "expense", label: "Pengeluaran" },
              { key: "archived", label: `Arsip (${archivedCategories.length})` },
            ].map((tab) => (
              <Link
                key={tab.key}
                href={`/categories?tab=${tab.key}`}
                scroll={false}
                className={`flex-1 sm:flex-none rounded-md px-3 py-1.5 text-center text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.key
                    ? "bg-[var(--lk-surface)] text-[var(--lk-text)] shadow-[0_0_0_1px_var(--lk-border-strong)]"
                    : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>

        {activeTab === "archived" ? (
          !archivedCategories.length ? (
            <div
              className="flex flex-col items-center rounded-xl border p-10 text-center"
              style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
            >
              <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
                <Archive size={22} />
              </span>
              <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                Tidak ada kategori yang diarsipkan
              </p>
              <p className="mt-1 text-xs max-w-sm" style={{ color: "var(--lk-text-muted)" }}>
                Kategori yang kamu arsipkan akan muncul di sini dan bisa diaktifkan kembali kapan saja.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {archivedCategories.map((category) => renderCategoryCard(category, true))}
            </div>
          )
        ) : !activeCategories.length ? (
          <div className="flex flex-col items-center rounded-xl border border-[var(--lk-border)] bg-[var(--lk-surface)] p-8 text-center">
            <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
              <FolderSearch size={24} />
            </span>
            <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>Belum ada kategori aktif</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <CreateCategoryModal createAction={createCategory} />
              <Link href="/" className="btn-secondary px-4 py-2 text-sm font-medium">
                Kembali ke Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {(activeTab === "all" || activeTab === "income") && activeByType.income.length > 0 && (
              <div>
                <h3 className="mb-2 px-1 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Pemasukan ({activeByType.income.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
                  {activeByType.income.map((category) => renderCategoryCard(category))}
                </div>
              </div>
            )}

            {(activeTab === "all" || activeTab === "expense") && activeByType.expense.length > 0 && (
              <div>
                <h3 className="mb-2 px-1 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Pengeluaran ({activeByType.expense.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
                  {activeByType.expense.map((category) => renderCategoryCard(category))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}
