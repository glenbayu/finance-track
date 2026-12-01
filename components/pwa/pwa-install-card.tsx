"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, LoaderCircle, Smartphone } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};

function isStandaloneMode() {
  return window.matchMedia("(display-mode: standalone)").matches;
}

function isAndroidDevice() {
  return /Android/i.test(window.navigator.userAgent);
}

function subscribeToNoChanges() {
  return () => {};
}

function getAndroidSnapshot() {
  return typeof window !== "undefined" && isAndroidDevice();
}

function getServerAndroidSnapshot() {
  return false;
}

function subscribeToStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getStandaloneSnapshot() {
  return typeof window !== "undefined" && isStandaloneMode();
}

function getServerStandaloneSnapshot() {
  return false;
}

export default function PwaInstallCard() {
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [wasInstalled, setWasInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const isAndroid = useSyncExternalStore(
    subscribeToNoChanges,
    getAndroidSnapshot,
    getServerAndroidSnapshot,
  );
  const isStandalone = useSyncExternalStore(
    subscribeToStandalone,
    getStandaloneSnapshot,
    getServerStandaloneSnapshot,
  );
  const isInstalled = wasInstalled || isStandalone;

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

  if (!isAndroid || isInstalled) {
    return null;
  }

  const canPromptInstall = installPromptEvent !== null;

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

  return (
    <article className="section-card lg:hidden">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]">
          <Smartphone size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-medium">Install aplikasi</h2>
          <p className="mt-1 text-sm text-[var(--lk-text-muted)]">
            Pasang Finance Tracker ke layar utama Android biar aksesnya lebih cepat.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="soft-inset space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--lk-text)]">
                Tambahkan ke Home Screen
              </p>
              <p className="mt-1 text-xs text-[var(--lk-text-muted)]">
                Tampilan akan terasa seperti aplikasi native saat dibuka dari layar utama.
              </p>
            </div>
            <span className="rounded-md border border-[var(--lk-border)] bg-[var(--lk-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--lk-text-muted)]">
              Android
            </span>
          </div>

          {canPromptInstall ? (
            <button
              type="button"
              onClick={() => void handleInstall()}
              disabled={isInstalling}
              className="btn-primary inline-flex w-full items-center justify-center gap-2"
            >
              {isInstalling ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}
              {isInstalling ? "Menyiapkan instalasi..." : "Install PWA"}
            </button>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--lk-border-strong)] bg-[var(--lk-surface)] px-4 py-3 text-xs leading-6 text-[var(--lk-text-muted)]">
              Kalau tombol install belum muncul, buka menu browser Chrome lalu pilih
              {" "}
              <span className="font-medium text-[var(--lk-text)]">
                Add to Home screen
              </span>
              {" "}
              atau
              {" "}
              <span className="font-medium text-[var(--lk-text)]">
                Install app
              </span>
              .
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
