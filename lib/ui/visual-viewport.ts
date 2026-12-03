/**
 * Keeps mobile bottom sheets positioned above the soft keyboard and scrolls
 * focused inputs cleanly into view using VisualViewport metrics.
 */
export function attachKeyboardSheetViewport(sheet: HTMLElement): () => void {
  if (typeof window === "undefined") return () => {};

  const viewport = window.visualViewport;

  const syncViewport = () => {
    if (!viewport) return;
    const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    sheet.style.setProperty("--dialog-kb", `${keyboard}px`);
    sheet.style.setProperty("--dialog-vvh", `${viewport.height}px`);

    if (keyboard > 0) {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        sheet.contains(active) &&
        active.matches("input, select, textarea")
      ) {
        requestAnimationFrame(() => {
          active.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
      }
    }
  };

  const revealField = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches("input, select, textarea")) return;
    window.setTimeout(() => {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 280);
  };

  syncViewport();
  viewport?.addEventListener("resize", syncViewport);
  viewport?.addEventListener("scroll", syncViewport);
  sheet.addEventListener("focusin", revealField);

  return () => {
    viewport?.removeEventListener("resize", syncViewport);
    viewport?.removeEventListener("scroll", syncViewport);
    sheet.removeEventListener("focusin", revealField);
    sheet.style.removeProperty("--dialog-kb");
    sheet.style.removeProperty("--dialog-vvh");
  };
}
