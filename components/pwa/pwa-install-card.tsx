"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, LoaderCircle, PlusSquare, Share, X } from "lucide-react";
import BrandLogo from "@/components/ui/brand-logo";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};

type PwaInstallCardProps = {
  dismissible?: boolean;
  compact?: boolean;
  className?: string;
};

const DISMISS_STORAGE_KEY = "fj-pwa-install-dismissed-until";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function subscribeToNoChanges() {
  return () => {};
}

function getClientPlatformSnapshot() {
  if (typeof window === "undefined") return "server" as const;
  const ua = window.navigator.userAgent;
  if (/Android/i.test(ua)) return "android" as const;
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios" as const;
  return "desktop" as const;
}

function getServerPlatformSnapshot() {
  return "server" as const;
}

function subscribeToStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

function getServerStandaloneSnapshot() {
  return false;
}

function subscribeDismissed(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("fj-pwa-dismissed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("fj-pwa-dismissed", callback);
  };
}

function getDismissedSnapshot() {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

function getServerDismissedSnapshot() {
  return false;
}

export default function PwaInstallCard({
  dismissible = false,
  compact = false,
  className = "",
}: PwaInstallCardProps) {
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [wasInstalled, setWasInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  const platform = useSyncExternalStore(
    subscribeToNoChanges,
    getClientPlatformSnapshot,
    getServerPlatformSnapshot,
  );
  const isStandalone = useSyncExternalStore(
    subscribeToStandalone,
    getStandaloneSnapshot,
    getServerStandaloneSnapshot,
  );
  const isDismissed = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    getServerDismissedSnapshot,
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setWasInstalled(true);
      setInstallPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const isInstalled = wasInstalled || isStandalone;
  if (platform === "server" || isInstalled) {
    return null;
  }

  if (dismissible && isDismissed) {
    return null;
  }

  // On desktop, only show if browser actually offers native install prompt
  if (platform === "desktop" && !installPromptEvent) {
    return null;
  }

  const handleInstall = async () => {
    if (!installPromptEvent) {
      return;
    }

    setIsInstalling(true);
    try {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
    } finally {
      setIsInstalling(false);
      setInstallPromptEvent(null);
    }
  };

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_TTL_MS));
      window.dispatchEvent(new Event("fj-pwa-dismissed"));
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  };

  const platformBadge =
    platform === "ios" ? "iOS Safari" : platform === "android" ? "Android" : "Desktop";

  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 ${className}`}
      style={{
        backgroundColor: "var(--lk-surface)",
        borderColor: "var(--lk-border)",
        boxShadow: "0 1px 3px rgba(17, 66, 50, 0.04)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <BrandLogo size={compact ? 36 : 42} className="shrink-0 shadow-xs" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-semibold" style={{ color: "var(--lk-text)" }}>
                Install Finance Journal
              </h2>
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                style={{
                  borderColor: "var(--lk-border)",
                  backgroundColor: "var(--lk-surface-raised)",
                  color: "var(--lk-text-muted)",
                }}
              >
                {platformBadge}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
              Pasang ke layar utama agar lebih cepat dibuka dan terasa seperti aplikasi native.
            </p>
          </div>
        </div>

        {dismissible && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup ajakan install aplikasi"
            title="Sembunyikan 14 hari"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[var(--lk-text-faint)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
            style={{ borderColor: "var(--lk-border)" }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="mt-3.5">
        {installPromptEvent ? (
          <button
            type="button"
            onClick={() => void handleInstall()}
            disabled={isInstalling}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl text-sm font-medium"
          >
            {isInstalling ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}
            {isInstalling ? "Menyiapkan instalasi..." : "Pasang Aplikasi Sekarang"}
          </button>
        ) : platform === "ios" ? (
          <div
            className="rounded-xl border p-3.5 space-y-2 text-xs leading-relaxed"
            style={{
              borderColor: "var(--lk-border)",
              backgroundColor: "var(--lk-surface-raised)",
              color: "var(--lk-text-muted)",
            }}
          >
            <p className="flex items-center gap-2 font-medium" style={{ color: "var(--lk-text)" }}>
              <Share size={14} style={{ color: "var(--lk-primary)" }} />
              <span>1. Ketuk tombol Share di bar bawah Safari</span>
            </p>
            <p className="flex items-center gap-2 font-medium" style={{ color: "var(--lk-text)" }}>
              <PlusSquare size={14} style={{ color: "var(--lk-primary)" }} />
              <span>2. Pilih &ldquo;Add to Home Screen&rdquo; / &ldquo;Tambahkan ke Layar Utama&rdquo;</span>
            </p>
          </div>
        ) : (
          <div
            className="rounded-xl border border-dashed px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              borderColor: "var(--lk-border-strong)",
              backgroundColor: "var(--lk-surface-raised)",
              color: "var(--lk-text-muted)",
            }}
          >
            Buka menu browser Chrome lalu pilih{" "}
            <span className="font-semibold" style={{ color: "var(--lk-text)" }}>
              Add to Home screen
            </span>{" "}
            atau{" "}
            <span className="font-semibold" style={{ color: "var(--lk-text)" }}>
              Install app
            </span>
            .
          </div>
        )}
      </div>
    </article>
  );
}
