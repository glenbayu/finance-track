"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type DialogProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  closeDisabled?: boolean;
};

/** Native top-layer dialog: independent of shell transforms and navigation stacking. */
export default function Dialog({ isOpen, onClose, title, description, children, closeDisabled = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!isOpen || !dialog) return;
    const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    const initial = dialog.querySelector<HTMLElement>("[data-dialog-initial], input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)");
    (initial ?? dialog.querySelector<HTMLElement>("h2"))?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const syncViewport = () => {
      if (!viewport) return;
      const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty("--dialog-kb", `${keyboard}px`);
      dialog.style.setProperty("--dialog-vvh", `${viewport.height}px`);
    };
    const revealField = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches("input, select, textarea")) return;
      window.setTimeout(() => target.scrollIntoView({ block: "center", behavior: "smooth" }), 280);
    };
    syncViewport();
    viewport?.addEventListener("resize", syncViewport);
    viewport?.addEventListener("scroll", syncViewport);
    dialog.addEventListener("focusin", revealField);
    return () => {
      viewport?.removeEventListener("resize", syncViewport);
      viewport?.removeEventListener("scroll", syncViewport);
      dialog.removeEventListener("focusin", revealField);
      dialog.close();
      document.body.style.overflow = overflow;
      if (invoker?.isConnected) invoker.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen || typeof document === "undefined") return null;
  return createPortal(
    <dialog ref={ref} role="dialog" aria-modal="true" className="app-dialog" aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); if (!closeDisabled) onClose(); }}
      onClick={(event) => {
        if (closeDisabled || event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div
        className="mx-auto mb-3 h-1 w-10 rounded-full sm:hidden"
        style={{ backgroundColor: "var(--lk-border-strong)" }}
        aria-hidden="true"
      />
      <h2 id={titleId} tabIndex={-1} className="pr-12 text-lg font-medium">{title}</h2>
      {description && <div id={descriptionId} className="mt-2 text-sm text-[var(--lk-text-muted)]">{description}</div>}
      <div className="mt-5 sm:mt-6">{children}</div>
      <button type="button" onClick={onClose} disabled={closeDisabled} className="dialog-close" aria-label="Tutup dialog" title="Tutup">
        <X size={16} aria-hidden="true" />
      </button>
    </dialog>, document.body,
  );
}
