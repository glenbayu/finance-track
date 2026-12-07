"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Image as ImageIcon,
  LoaderCircle,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { createQuickTransaction } from "@/app/(app)/transactions/actions";
import TransferReceivablePanel, {
  type OpenReceivableOption,
} from "@/components/transactions/transfer-receivable-panel";
import { parseNaturalTransaction } from "@/lib/transactions/natural-parser";
import { attachKeyboardSheetViewport } from "@/lib/ui/visual-viewport";
import { getCategoryVisuals } from "@/lib/utils/icons";

export const OPEN_QUICK_ADD_EVENT = "fj:open-quick-add";

export type QuickAddMode = "quick" | "transfer" | "scan" | "voice";

export type QuickAddPrefill = {
  type?: "expense" | "income" | "transfer";
  amount?: number | null;
  walletId?: string | null;
  destinationWalletId?: string | null;
  categoryId?: string | null;
  transactionDate?: string | null;
  note?: string;
};

export type QuickAddOpenDetail = {
  mode?: QuickAddMode;
  prefill?: QuickAddPrefill;
};

export function openQuickAdd(detail?: QuickAddOpenDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<QuickAddOpenDetail>(OPEN_QUICK_ADD_EVENT, { detail }));
}

type QuickWallet = {
  id: string;
  name: string;
  type: string;
};

type QuickCategory = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type QuickTemplate = {
  id: string;
  name: string;
  type: "income" | "expense";
  category_id: string | null;
  amount: number | null;
  note: string | null;
};

type QuickAddContextData = {
  wallets: QuickWallet[];
  categories: QuickCategory[];
  recentCategoryIds: string[];
  templates: QuickTemplate[];
  openReceivables?: OpenReceivableOption[];
  counterpartySuggestions?: string[];
  defaultDate: string;
};

type SpeechRecognitionResultLike = {
  transcript: string;
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike> & { isFinal?: boolean }>;
};

type SpeechRecognitionErrorEventLike = {
  error?: string;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

type WindowWithSpeech = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

const QUICK_AMOUNTS = [
  { label: "+10rb", value: 10000 },
  { label: "+20rb", value: 20000 },
  { label: "+50rb", value: 50000 },
  { label: "+100rb", value: 100000 },
];

const VOICE_EXAMPLES = [
  "Kopi 28rb cash",
  "Bensin 50rb qris",
  "Transfer 200k mandiri ke cash",
  "Gaji 5jt mandiri",
];

function formatRupiahInput(value: string) {
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return "";
  return new Intl.NumberFormat("id-ID").format(Number(numeric));
}

function formatQuickDateDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return "Tanggal";
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function subscribeNoop() {
  return () => {};
}

function getSpeechSupportedSnapshot() {
  return getSpeechConstructor() !== null;
}

function getServerFalseSnapshot() {
  return false;
}

async function compressImageToJpegBase64(
  file: File,
): Promise<{ base64: string; mimeType: "image/jpeg"; dataUrl: string }> {
  const maxDimension = 1280;
  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource | null = null;
  let cleanup: (() => void) | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      drawSource = null;
    }
  }

  if (!drawSource) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Gagal membaca file gambar."));
        el.src = objectUrl;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
      cleanup = () => URL.revokeObjectURL(objectUrl);
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  try {
    if (!width || !height) {
      throw new Error("Dimensi gambar tidak valid.");
    }
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung pemrosesan gambar.");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    if (!base64) {
      throw new Error("Gagal mengompres gambar struk.");
    }
    return { base64, mimeType: "image/jpeg", dataUrl };
  } finally {
    cleanup?.();
  }
}

export default function QuickAddSheet() {
  const router = useRouter();
  const speechSupported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSupportedSnapshot,
    getServerFalseSnapshot,
  );

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"form" | "scan" | "voice">("form");
  const [context, setContext] = useState<QuickAddContextData | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);

  const [type, setType] = useState<"expense" | "income" | "transfer">("expense");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [walletId, setWalletId] = useState("");
  const [destinationWalletId, setDestinationWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [transactionDate, setTransactionDate] = useState("");
  const [note, setNote] = useState("");
  const [recordAsReceivable, setRecordAsReceivable] = useState(true);
  const [counterpartyName, setCounterpartyName] = useState("");
  const [receivableDueDate, setReceivableDueDate] = useState("");
  const [settleReceivable, setSettleReceivable] = useState(true);
  const [settleReceivableId, setSettleReceivableId] = useState("");
  const [sourceBanner, setSourceBanner] = useState<{
    label: string;
    returnMode: "scan" | "voice";
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [voiceText, setVoiceText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const voiceInputRef = useRef<HTMLTextAreaElement | null>(null);
  const sheetPanelRef = useRef<HTMLDivElement | null>(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition has already ended.
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const loadContext = useCallback(async () => {
    setIsLoadingContext(true);
    setContextError(null);
    try {
      const response = await fetch("/api/quick-add/context", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Gagal memuat dompet dan kategori.");
      }
      const data = (await response.json()) as QuickAddContextData;
      setContext(data);
      setWalletId((prev) => {
        if (prev && data.wallets.some((w) => w.id === prev)) return prev;
        return data.wallets[0]?.id ?? "";
      });
      setDestinationWalletId((prev) => {
        if (prev && data.wallets.some((w) => w.id === prev)) return prev;
        return data.wallets[1]?.id ?? data.wallets[0]?.id ?? "";
      });
    } catch (err) {
      setContextError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setIsLoadingContext(false);
    }
  }, []);

  const applyPrefill = useCallback((prefill: QuickAddPrefill) => {
    if (prefill.type) {
      setType(prefill.type);
    }
    if (typeof prefill.amount === "number" && Number.isFinite(prefill.amount) && prefill.amount > 0) {
      setAmountDisplay(formatRupiahInput(String(Math.round(prefill.amount))));
    } else if (prefill.amount === null) {
      setAmountDisplay("");
    }
    if (prefill.walletId) {
      setWalletId(prefill.walletId);
    }
    if (prefill.destinationWalletId) {
      setDestinationWalletId(prefill.destinationWalletId);
    }
    if (prefill.categoryId !== undefined) {
      setCategoryId(prefill.categoryId ?? "");
    }
    if (prefill.transactionDate) {
      setTransactionDate(prefill.transactionDate);
    }
    if (typeof prefill.note === "string") {
      setNote(prefill.note.slice(0, 140));
    }
  }, []);

  const openSheet = useCallback(
    (detail?: QuickAddOpenDetail) => {
      stopListening();
      const mode: QuickAddMode = detail?.mode ?? "quick";

      setScanError(null);
      setScanPreviewUrl(null);
      setVoiceError(null);
      setSourceBanner(null);

      if (mode === "scan") {
        setView("scan");
      } else if (mode === "voice") {
        setVoiceText("");
        setView("voice");
      } else if (mode === "transfer") {
        setType("transfer");
        setCategoryId("");
        setView("form");
      } else {
        setType("expense");
        setView("form");
      }

      if (detail?.prefill) {
        applyPrefill(detail.prefill);
      }

      setOpen(true);
      void loadContext();
    },
    [applyPrefill, loadContext, stopListening],
  );

  const closeSheet = useCallback(() => {
    stopListening();
    setIsScanning(false);
    setOpen(false);
  }, [stopListening]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const customEvent = event as CustomEvent<QuickAddOpenDetail | undefined>;
      openSheet(customEvent.detail);
    };
    window.addEventListener(OPEN_QUICK_ADD_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_QUICK_ADD_EVENT, onOpen);
  }, [openSheet]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSheet();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const detachViewport = sheetPanelRef.current
      ? attachKeyboardSheetViewport(sheetPanelRef.current)
      : null;

    const raf = requestAnimationFrame(() => {
      if (view === "form") {
        amountInputRef.current?.focus();
      } else if (view === "voice") {
        voiceInputRef.current?.focus();
      }
    });

    return () => {
      cancelAnimationFrame(raf);
      detachViewport?.();
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [closeSheet, open, view]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const effectiveDestinationWalletId = useMemo(() => {
    if (!context || context.wallets.length === 0) return "";
    if (
      destinationWalletId &&
      destinationWalletId !== walletId &&
      context.wallets.some((w) => w.id === destinationWalletId)
    ) {
      return destinationWalletId;
    }
    return context.wallets.find((w) => w.id !== walletId)?.id ?? "";
  }, [context, destinationWalletId, walletId]);

  const sortedCategories = useMemo(() => {
    if (!context || type === "transfer") return [];
    const recentOrder = new Map(context.recentCategoryIds.map((id, idx) => [id, idx]));
    return context.categories
      .filter((c) => c.type === type)
      .sort((a, b) => {
        const ra = recentOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rb = recentOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (ra !== rb) return ra - rb;
        return a.name.localeCompare(b.name, "id-ID");
      });
  }, [context, type]);

  const effectiveCategoryId = useMemo(() => {
    if (type === "transfer") return "";
    if (categoryId && sortedCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return sortedCategories[0]?.id ?? "";
  }, [categoryId, sortedCategories, type]);

  const effectiveDate = transactionDate || context?.defaultDate || "";

  const amountDigits = amountDisplay.replace(/\D/g, "");
  const amountValue = Number(amountDigits);
  const hasAmount = Number.isFinite(amountValue) && amountValue > 0;

  const selectedQuickWallet = useMemo(
    () => context?.wallets.find((w) => w.id === walletId) ?? null,
    [context, walletId],
  );
  const destinationQuickWallet = useMemo(
    () => context?.wallets.find((w) => w.id === effectiveDestinationWalletId) ?? null,
    [context, effectiveDestinationWalletId],
  );
  const quickOpenReceivables = context?.openReceivables ?? [];
  const matchingQuickOpenReceivables = useMemo(
    () =>
      type === "transfer" &&
      selectedQuickWallet?.type === "receivable" &&
      destinationQuickWallet?.type !== "receivable"
        ? quickOpenReceivables.filter((r) => r.receivable_wallet_id === selectedQuickWallet.id)
        : [],
    [type, selectedQuickWallet, destinationQuickWallet, quickOpenReceivables],
  );
  const effectiveQuickSettleRec = useMemo(() => {
    if (matchingQuickOpenReceivables.length === 0) return null;
    return (
      matchingQuickOpenReceivables.find((r) => r.id === settleReceivableId) ??
      matchingQuickOpenReceivables[0]
    );
  }, [matchingQuickOpenReceivables, settleReceivableId]);

  const isReceivableCreateInvalid =
    type === "transfer" &&
    destinationQuickWallet?.type === "receivable" &&
    recordAsReceivable &&
    !counterpartyName.trim();

  const isReceivableSettleInvalid =
    type === "transfer" &&
    matchingQuickOpenReceivables.length > 0 &&
    settleReceivable &&
    (!effectiveQuickSettleRec ||
      amountValue >
        Number(effectiveQuickSettleRec.amount) - Number(effectiveQuickSettleRec.paid_amount));

  const canSubmit = Boolean(
    hasAmount &&
      walletId &&
      effectiveDate &&
      (type === "transfer"
        ? effectiveDestinationWalletId &&
          effectiveDestinationWalletId !== walletId &&
          !isReceivableCreateInvalid &&
          !isReceivableSettleInvalid
        : effectiveCategoryId),
  );

  const handleAddAmount = (delta: number) => {
    const current = Number(amountDigits) || 0;
    setAmountDisplay(formatRupiahInput(String(current + delta)));
  };

  const applyTemplate = (tpl: QuickTemplate) => {
    setType(tpl.type);
    setSourceBanner(null);
    if (tpl.amount && tpl.amount > 0) {
      setAmountDisplay(formatRupiahInput(String(tpl.amount)));
    }
    if (tpl.category_id) {
      setCategoryId(tpl.category_id);
    }
    if (tpl.note) {
      setNote(tpl.note.slice(0, 140));
    }
  };

  const handleReceiptFile = async (file: File | undefined) => {
    if (!file) return;
    setScanError(null);
    setIsScanning(true);

    try {
      const compressed = await compressImageToJpegBase64(file);
      setScanPreviewUrl(compressed.dataUrl);

      const response = await fetch("/api/transactions/scan-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        data?: {
          type: "expense" | "income" | "transfer";
          amount: number | null;
          transactionDate: string | null;
          note: string;
          categoryId: string | null;
          walletId: string | null;
          destinationWalletId: string | null;
          confidence: "high" | "medium" | "low";
        };
      };

      if (!response.ok || !payload.data) {
        throw new Error(payload.error || "Gagal membaca struk.");
      }

      const scanned = payload.data;
      applyPrefill({
        type: scanned.type,
        amount: scanned.amount,
        walletId: scanned.walletId,
        destinationWalletId: scanned.destinationWalletId,
        categoryId: scanned.categoryId,
        transactionDate: scanned.transactionDate,
        note: scanned.note,
      });

      setSourceBanner({
        label:
          scanned.amount && scanned.amount > 0
            ? "Hasil scan struk: periksa lalu simpan"
            : "Nominal struk kurang jelas, lengkapi manual",
        returnMode: "scan",
      });
      setView("form");

      if (!scanned.amount) {
        toast.info("Nominal struk belum terbaca, silakan isi manual.");
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Gagal memproses gambar struk.");
    } finally {
      setIsScanning(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setVoiceError(
        "Mikrofon browser hanya bisa dibuka lewat HTTPS (mis. link Vercel) atau localhost. Saat tes lewat IP lokal (HTTP), ketik langsung atau pakai tombol mic di keyboard HP.",
      );
      return;
    }

    const SpeechCtor = getSpeechConstructor();
    if (!SpeechCtor) {
      setVoiceError("Browser ini belum mendukung pengenalan suara. Ketik langsung di kolom di bawah.");
      return;
    }

    voiceInputRef.current?.blur();
    setVoiceError(null);
    const recognition = new SpeechCtor();
    recognition.lang = "id-ID";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcripts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = event.results[i]?.[0]?.transcript;
        if (piece) transcripts.push(piece);
      }
      setVoiceText(transcripts.join(" ").trim());
    };

    recognition.onerror = (event) => {
      const errCode = event.error;
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        setVoiceError("Izin mikrofon ditolak. Aktifkan izin mic atau ketik langsung di bawah.");
      } else if (errCode === "no-speech") {
        setVoiceError("Suara tidak terdeteksi. Coba ucapkan lebih dekat atau ketik langsung.");
      } else if (errCode === "audio-capture") {
        setVoiceError("Mikrofon tidak terdeteksi atau sedang dipakai aplikasi lain.");
      } else if (errCode === "network") {
        setVoiceError("Pengenalan suara butuh koneksi internet aktif.");
      } else if (errCode !== "aborted") {
        setVoiceError("Pengenalan suara terhenti. Kamu tetap bisa mengetik langsung.");
      }
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    try {
      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError("Tidak dapat mengaktifkan mikrofon di perangkat ini.");
    }
  };

  const parsedVoice = useMemo(() => {
    if (!context || !voiceText.trim()) return null;
    return parseNaturalTransaction(voiceText, {
      wallets: context.wallets,
      categories: context.categories,
      todayDate: context.defaultDate,
    });
  }, [context, voiceText]);

  const handleApplyVoiceToForm = () => {
    stopListening();
    if (!parsedVoice) return;

    applyPrefill({
      type: parsedVoice.type,
      amount: parsedVoice.amount,
      walletId: parsedVoice.walletId,
      destinationWalletId: parsedVoice.destinationWalletId,
      categoryId: parsedVoice.categoryId,
      transactionDate: parsedVoice.transactionDate,
      note: parsedVoice.note,
    });

    setSourceBanner({
      label: "Hasil input cepat: periksa lalu simpan",
      returnMode: "voice",
    });
    setView("form");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || !context) return;

    const formData = new FormData();
    formData.set("type", type);
    formData.set("amount", String(amountValue));
    formData.set("wallet_id", walletId);
    if (type === "transfer") {
      formData.set("destination_wallet_id", effectiveDestinationWalletId);
      if (destinationQuickWallet?.type === "receivable") {
        formData.set("record_as_receivable", recordAsReceivable ? "1" : "0");
        if (recordAsReceivable) {
          formData.set("counterparty_name", counterpartyName.trim());
          if (receivableDueDate) {
            formData.set("receivable_due_date", receivableDueDate);
          }
        }
      } else if (matchingQuickOpenReceivables.length > 0) {
        formData.set("settle_receivable", settleReceivable ? "1" : "0");
        if (settleReceivable && effectiveQuickSettleRec) {
          formData.set("settle_receivable_id", effectiveQuickSettleRec.id);
        }
      }
    } else {
      formData.set("category_id", effectiveCategoryId);
    }
    formData.set("transaction_date", effectiveDate);
    formData.set("note", note.trim());

    startTransition(async () => {
      const result = await createQuickTransaction(formData);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      const formatted = new Intl.NumberFormat("id-ID").format(result.amount);
      const label =
        result.type === "income"
          ? "Pemasukan"
          : result.type === "transfer"
            ? "Transfer"
            : "Pengeluaran";
      toast.success(`${label} Rp ${formatted} tersimpan`);
      setAmountDisplay("");
      setNote("");
      setCounterpartyName("");
      setReceivableDueDate("");
      setTransactionDate("");
      setSourceBanner(null);
      closeSheet();
      router.refresh();
    });
  };

  if (!open) return null;

  const sheetTitle =
    view === "scan"
      ? "Scan struk"
      : view === "voice"
        ? "Suara & ketik cepat"
        : type === "transfer"
          ? "Transfer dompet"
          : "Catat cepat";

  const sheetSubtitle =
    view === "scan"
      ? "Foto struk atau upload QRIS"
      : view === "voice"
        ? "Ucapkan atau ketik 1 baris"
        : "Catat dalam hitungan detik";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={sheetTitle}
      style={{ backgroundColor: "rgba(11, 24, 18, 0.54)" }}
      onClick={closeSheet}
    >
      <div
        ref={sheetPanelRef}
        className="w-full max-w-lg rounded-t-3xl border-t px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl overflow-y-auto overscroll-contain"
        style={{
          backgroundColor: "var(--lk-surface)",
          borderColor: "var(--lk-border)",
          marginBottom: "var(--dialog-kb, 0px)",
          maxHeight: "min(90dvh, calc(var(--dialog-vvh, 100dvh) - 0.5rem))",
          WebkitOverflowScrolling: "touch",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mb-3 h-1.5 w-10 rounded-full"
          style={{ backgroundColor: "var(--lk-border-strong)" }}
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold tracking-tight" style={{ color: "var(--lk-text)" }}>
              {sheetTitle}
            </h2>
            <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
              {sheetSubtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/transactions/new?type=${type}`}
              onClick={closeSheet}
              className="inline-flex min-h-11 items-center gap-1 rounded-full border px-3.5 text-xs font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
              style={{ borderColor: "var(--lk-border)", color: "var(--lk-primary)" }}
            >
              <span>Form lengkap</span>
              <ArrowUpRight size={13} />
            </Link>
            <button
              type="button"
              onClick={closeSheet}
              aria-label="Tutup popup"
              className="compact-header-control inline-flex h-11 w-11 items-center justify-center rounded-full border text-[var(--lk-text-muted)] hover:bg-[var(--lk-surface-hover)]"
              style={{ borderColor: "var(--lk-border)" }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {isLoadingContext && !context ? (
          <div
            className="flex items-center justify-center gap-2 py-12 text-sm"
            style={{ color: "var(--lk-text-muted)" }}
          >
            <LoaderCircle size={18} className="animate-spin" />
            <span>Memuat dompet & kategori…</span>
          </div>
        ) : contextError && !context ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm" style={{ color: "var(--lk-expense)" }}>
              {contextError}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void loadContext()}
                className="btn-secondary rounded-xl text-xs"
              >
                Coba lagi
              </button>
              <Link href="/transactions/new" onClick={closeSheet} className="btn-primary rounded-xl text-xs">
                Buka form lengkap
              </Link>
            </div>
          </div>
        ) : context && context.wallets.length === 0 ? (
          <div className="space-y-3 py-6 text-center">
            <div
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}
            >
              <Wallet size={20} />
            </div>
            <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Belum ada dompet aktif
            </p>
            <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Buat minimal satu dompet terlebih dahulu sebelum mencatat transaksi.
            </p>
            <Link href="/wallets" onClick={closeSheet} className="btn-primary inline-flex rounded-xl text-xs">
              Buat dompet
            </Link>
          </div>
        ) : view === "scan" ? (
          <div className="space-y-3.5 pb-1">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                e.currentTarget.value = "";
                void handleReceiptFile(selected);
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                e.currentTarget.value = "";
                void handleReceiptFile(selected);
              }}
            />

            {scanPreviewUrl ? (
              <div
                className="relative h-44 w-full overflow-hidden rounded-2xl border"
                style={{
                  borderColor: "var(--lk-border)",
                  backgroundColor: "var(--lk-surface-raised)",
                }}
              >
                <Image
                  src={scanPreviewUrl}
                  alt="Pratinjau struk"
                  fill
                  unoptimized
                  className="object-contain p-2"
                />
                {isScanning && (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs font-medium text-white"
                    style={{ backgroundColor: "rgba(11, 24, 18, 0.72)" }}
                  >
                    <LoaderCircle size={22} className="animate-spin" />
                    <span>Membaca nominal & kategori struk…</span>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="rounded-2xl border border-dashed p-5 text-center"
                style={{
                  borderColor: "var(--lk-border-strong)",
                  backgroundColor: "var(--lk-surface-raised)",
                }}
              >
                <div
                  className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary)" }}
                >
                  <Sparkles size={20} />
                </div>
                <p className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                  Otomatis baca struk &amp; bukti transfer
                </p>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
                  Cocok untuk struk kasir, screenshot QRIS, atau resi m-banking. Foto dikompres di HP sebelum dikirim.
                </p>
              </div>
            )}

            {scanError && (
              <div
                className="rounded-xl border p-3 text-xs space-y-2"
                role="alert"
                style={{
                  backgroundColor: "var(--lk-expense-dim)",
                  borderColor: "var(--lk-expense)",
                  color: "var(--lk-expense)",
                }}
              >
                <p className="font-medium">{scanError}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView("form")}
                    className="compact-header-control min-h-11 rounded-lg px-3.5 py-2 font-semibold"
                    style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text)" }}
                  >
                    Isi manual saja
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => cameraInputRef.current?.click()}
                className="btn-primary justify-center gap-2 rounded-xl py-3 text-xs font-semibold disabled:opacity-60"
              >
                <Camera size={16} />
                <span>Ambil foto</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => galleryInputRef.current?.click()}
                className="btn-secondary justify-center gap-2 rounded-xl py-3 text-xs font-semibold disabled:opacity-60"
              >
                <ImageIcon size={16} />
                <span>Pilih galeri</span>
              </button>
            </div>
          </div>
        ) : view === "voice" ? (
          <div className="space-y-3.5 pb-1">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <textarea
                  ref={voiceInputRef}
                  rows={2}
                  value={voiceText}
                  onChange={(e) => setVoiceText(e.target.value)}
                  placeholder='Contoh: "Kopi kenangan 28rb pakai cash" atau "Transfer 200k mandiri ke cash"'
                  aria-label="Ketik atau ucapkan transaksi"
                  className="input-base min-h-[68px] flex-1 resize-none py-2.5 text-sm leading-snug"
                />
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={!speechSupported}
                  aria-label={isListening ? "Hentikan rekaman suara" : "Mulai input suara"}
                  title={speechSupported ? "Input suara (Bahasa Indonesia)" : "Browser tidak mendukung mikrofon"}
                  className="flex h-[68px] w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border text-[10px] font-semibold transition-colors disabled:opacity-45"
                  style={{
                    backgroundColor: isListening ? "var(--lk-expense)" : "var(--lk-primary-dim)",
                    borderColor: isListening ? "var(--lk-expense)" : "var(--lk-border-strong)",
                    color: isListening ? "#ffffff" : "var(--lk-primary)",
                  }}
                >
                  {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                  <span>{isListening ? "Stop" : "Bicara"}</span>
                </button>
              </div>

              {!speechSupported && (
                <p className="text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                  Input suara tidak didukung di browser ini. Ketik 1 baris di atas, hasilnya tetap otomatis terurai.
                </p>
              )}

              {voiceError && (
                <p className="text-[11px] font-medium" style={{ color: "var(--lk-expense)" }}>
                  {voiceError}
                </p>
              )}

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {VOICE_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setVoiceText(example)}
                    className="compact-header-control shrink-0 min-h-11 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                    style={{
                      borderColor: "var(--lk-border)",
                      backgroundColor: "var(--lk-surface-raised)",
                      color: "var(--lk-text-muted)",
                    }}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>

            {parsedVoice && (
              <div
                className="rounded-2xl border p-3 text-xs space-y-2"
                style={{
                  borderColor: "var(--lk-border)",
                  backgroundColor: "var(--lk-surface-raised)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: "var(--lk-text-muted)" }}>
                    Terdeteksi otomatis
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor:
                        parsedVoice.type === "income"
                          ? "var(--lk-income-dim)"
                          : parsedVoice.type === "transfer"
                            ? "var(--lk-primary-dim)"
                            : "var(--lk-expense-dim)",
                      color:
                        parsedVoice.type === "income"
                          ? "var(--lk-income)"
                          : parsedVoice.type === "transfer"
                            ? "var(--lk-primary)"
                            : "var(--lk-expense)",
                    }}
                  >
                    {parsedVoice.type === "income"
                      ? "Pemasukan"
                      : parsedVoice.type === "transfer"
                        ? "Transfer"
                        : "Pengeluaran"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  <div>
                    <p className="text-[10px]" style={{ color: "var(--lk-text-faint)" }}>
                      Nominal
                    </p>
                    <p className="figure font-semibold text-sm" style={{ color: "var(--lk-text)" }}>
                      {parsedVoice.amount
                        ? `Rp ${new Intl.NumberFormat("id-ID").format(parsedVoice.amount)}`
                        : "Belum terbaca"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px]" style={{ color: "var(--lk-text-faint)" }}>
                      {parsedVoice.type === "transfer" ? "Rute dompet" : "Dompet"}
                    </p>
                    <p className="truncate font-medium" style={{ color: "var(--lk-text)" }}>
                      {parsedVoice.type === "transfer"
                        ? `${
                            context?.wallets.find((w) => w.id === parsedVoice.walletId)?.name ?? "Pilih asal"
                          } → ${
                            context?.wallets.find((w) => w.id === parsedVoice.destinationWalletId)?.name ??
                            "Pilih tujuan"
                          }`
                        : (context?.wallets.find((w) => w.id === parsedVoice.walletId)?.name ?? "Default")}
                    </p>
                  </div>
                  {parsedVoice.type !== "transfer" && (
                    <div>
                      <p className="text-[10px]" style={{ color: "var(--lk-text-faint)" }}>
                        Kategori
                      </p>
                      <p className="truncate font-medium" style={{ color: "var(--lk-text)" }}>
                        {context?.categories.find((c) => c.id === parsedVoice.categoryId)?.name ??
                          "Teratas"}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px]" style={{ color: "var(--lk-text-faint)" }}>
                      Tanggal
                    </p>
                    <p className="figure font-medium" style={{ color: "var(--lk-text)" }}>
                      {parsedVoice.transactionDate ?? context?.defaultDate}
                    </p>
                  </div>
                </div>

                {parsedVoice.note && (
                  <p className="truncate border-t pt-1.5" style={{ borderColor: "var(--lk-border)", color: "var(--lk-text-muted)" }}>
                    Catatan: <span style={{ color: "var(--lk-text)" }}>{parsedVoice.note}</span>
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={!voiceText.trim()}
              onClick={handleApplyVoiceToForm}
              className="btn-primary w-full justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
            >
              <Check size={16} />
              <span>Lanjut ke review &amp; simpan</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {sourceBanner && (
              <div
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--lk-primary-dim)",
                  borderColor: "color-mix(in srgb, var(--lk-primary) 26%, var(--lk-border))",
                  color: "var(--lk-primary)",
                }}
              >
                <span className="truncate font-medium">{sourceBanner.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    setView(sourceBanner.returnMode);
                  }}
                  className="compact-header-control min-h-11 shrink-0 px-2 font-semibold underline"
                >
                  Ulangi
                </button>
              </div>
            )}

            <div
              className="relative grid grid-cols-3 rounded-xl border p-1"
              style={{
                backgroundColor: "var(--lk-surface-raised)",
                borderColor: "var(--lk-border)",
              }}
            >
              {(
                [
                  { id: "expense", label: "Pengeluaran", dot: "var(--lk-expense)" },
                  { id: "income", label: "Pemasukan", dot: "var(--lk-income)" },
                  { id: "transfer", label: "Transfer", dot: "var(--lk-primary)" },
                ] as const
              ).map((opt) => {
                const isSelected = type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setType(opt.id);
                      if (opt.id !== type) {
                        setCategoryId("");
                      }
                    }}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isSelected
                        ? "bg-[var(--lk-surface)] text-[var(--lk-text)] shadow-xs"
                        : "text-[var(--lk-text-muted)]"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: opt.dot }}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {type !== "transfer" && context && context.templates.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <span
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium pr-1"
                  style={{ color: "var(--lk-text-faint)" }}
                >
                  <Zap size={12} />
                  Cepat:
                </span>
                {context.templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="shrink-0 min-h-11 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                    style={{
                      borderColor: "var(--lk-border)",
                      backgroundColor: "var(--lk-surface-raised)",
                      color: "var(--lk-text)",
                    }}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            )}

            <div
              className="lk-hero-balance !p-4 cursor-text"
              onClick={() => amountInputRef.current?.focus()}
            >
              <div className="flex items-baseline gap-1.5 overflow-hidden">
                <span
                  className="text-lg font-semibold figure select-none shrink-0"
                  style={{ color: "var(--lk-hero-accent)" }}
                >
                  {type === "expense" ? "− Rp" : type === "income" ? "+ Rp" : "⇄ Rp"}
                </span>
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={amountDisplay}
                  onChange={(e) => setAmountDisplay(formatRupiahInput(e.target.value))}
                  className="min-w-0 flex-1 border-none bg-transparent p-0 text-left text-3xl font-bold figure outline-none text-white placeholder:text-white/40"
                  required
                />
                {hasAmount && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAmountDisplay("");
                      amountInputRef.current?.focus();
                    }}
                    aria-label="Reset nominal"
                    title="Reset nominal"
                    className="compact-header-control inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
              </div>

              <div className="mt-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-white/15">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddAmount(preset.value);
                    }}
                    className="compact-header-control shrink-0 min-h-11 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {context && type === "transfer" ? (
              context.wallets.length < 2 ? (
                <div
                  className="rounded-xl border p-3 text-xs space-y-2"
                  style={{
                    borderColor: "var(--lk-border)",
                    backgroundColor: "var(--lk-surface-raised)",
                  }}
                >
                  <p style={{ color: "var(--lk-text-muted)" }}>
                    Transfer membutuhkan minimal 2 dompet. Buat dompet kedua terlebih dahulu.
                  </p>
                  <Link
                    href="/wallets"
                    onClick={closeSheet}
                    className="inline-flex items-center gap-1 font-semibold"
                    style={{ color: "var(--lk-primary)" }}
                  >
                    <span>Kelola dompet</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                      Dari dompet
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                      {context.wallets.map((w) => {
                        const isSelected = walletId === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWalletId(w.id)}
                            className={`shrink-0 min-h-11 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                              isSelected
                                ? "border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] text-[var(--lk-primary)] font-semibold"
                                : "border-[var(--lk-border)] bg-[var(--lk-surface-raised)] text-[var(--lk-text)]"
                            }`}
                          >
                            {w.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                      Ke dompet tujuan
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                      {context.wallets
                        .filter((w) => w.id !== walletId)
                        .map((w) => {
                          const isSelected = effectiveDestinationWalletId === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => setDestinationWalletId(w.id)}
                              className={`shrink-0 min-h-11 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                isSelected
                                  ? "border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] text-[var(--lk-primary)] font-semibold"
                                  : "border-[var(--lk-border)] bg-[var(--lk-surface-raised)] text-[var(--lk-text)]"
                              }`}
                            >
                              {w.name}
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  <TransferReceivablePanel
                    compact
                    sourceWalletId={walletId}
                    sourceWalletType={selectedQuickWallet?.type}
                    destinationWalletType={destinationQuickWallet?.type}
                    numericAmount={hasAmount ? amountValue : 0}
                    openReceivables={quickOpenReceivables}
                    counterpartySuggestions={context.counterpartySuggestions ?? []}
                    recordAsReceivable={recordAsReceivable}
                    onRecordAsReceivableChange={setRecordAsReceivable}
                    counterpartyName={counterpartyName}
                    onCounterpartyNameChange={setCounterpartyName}
                    receivableDueDate={receivableDueDate}
                    onReceivableDueDateChange={setReceivableDueDate}
                    settleReceivable={settleReceivable}
                    onSettleReceivableChange={setSettleReceivable}
                    settleReceivableId={settleReceivableId}
                    onSettleReceivableIdChange={setSettleReceivableId}
                  />
                </div>
              )
            ) : (
              context && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                    Dompet
                  </p>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                    {context.wallets.map((w) => {
                      const isSelected = walletId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWalletId(w.id)}
                          className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                            isSelected
                              ? "border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] text-[var(--lk-primary)] font-semibold"
                              : "border-[var(--lk-border)] bg-[var(--lk-surface-raised)] text-[var(--lk-text)]"
                          }`}
                        >
                          {w.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            {type !== "transfer" && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Kategori
                </p>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {sortedCategories.map((c) => {
                    const visuals = getCategoryVisuals(c.name, type);
                    const isSelected = effectiveCategoryId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategoryId(c.id)}
                        className={`inline-flex shrink-0 min-h-11 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                          isSelected
                            ? "border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] text-[var(--lk-primary)] font-semibold"
                            : "border-[var(--lk-border)] bg-[var(--lk-surface-raised)] text-[var(--lk-text)]"
                        }`}
                      >
                        <span className="scale-90 shrink-0">{visuals.icon}</span>
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <div
                className="relative flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs transition-colors focus-within:ring-2 focus-within:ring-[var(--lk-focus)]"
                style={{
                  backgroundColor: "var(--lk-surface-raised)",
                  borderColor:
                    transactionDate && transactionDate !== context?.defaultDate
                      ? "var(--lk-primary)"
                      : "var(--lk-border)",
                  color: "var(--lk-text)",
                }}
              >
                <Calendar size={13} className="shrink-0" style={{ color: "var(--lk-text-muted)" }} aria-hidden="true" />
                <span className="text-xs font-medium figure whitespace-nowrap">
                  {formatQuickDateDisplay(effectiveDate)}
                </span>
                {/* Overlay keeps 16px native input for iOS anti-zoom while displaying a compact 12px label. */}
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.();
                    } catch {}
                  }}
                  aria-label="Tanggal transaksi"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              <input
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan (opsional)…"
                aria-label="Catatan singkat"
                className="input-base h-11 min-w-0 flex-1 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={!canSubmit || isPending}
              className="btn-primary w-full justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />
                  <span>Menyimpan…</span>
                </>
              ) : (
                <span>
                  {canSubmit
                    ? `Simpan ${
                        type === "expense"
                          ? "Pengeluaran"
                          : type === "income"
                            ? "Pemasukan"
                            : "Transfer"
                      } (Rp ${amountDisplay})`
                    : "Isi nominal dulu"}
                </span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
