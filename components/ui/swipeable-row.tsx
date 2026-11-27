"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import type { ReactNode } from "react";
import { MoreVertical } from "lucide-react";

type SwipeableRowProps = {
  children: ReactNode;
  actions: ReactNode;
  actionWidth?: number;
  className?: string;
  showRevealButton?: boolean;
};

export default function SwipeableRow({
  children,
  actions,
  actionWidth = 140,
  className = "rounded-xl",
  showRevealButton = false,
}: SwipeableRowProps) {
  const [isSwiped, setIsSwiped] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const isDragging = useRef(false);
  const hasMoved = useRef(false);
  const isVerticalScroll = useRef(false);
  const swipedRef = useRef(false);
  const translationRef = useRef(0);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const rafId = useRef(0);
  const hideActionsTimeout = useRef<NodeJS.Timeout | null>(null);

  const applyTransform = useCallback((px: number, animate: boolean) => {
    const el = contentRef.current;
    if (!el) return;

    if (actionsRef.current) {
      if (px < 0) {
        if (hideActionsTimeout.current) {
          clearTimeout(hideActionsTimeout.current);
          hideActionsTimeout.current = null;
        }
        actionsRef.current.style.visibility = "visible";
      } else if (px === 0) {
        if (animate) {
          if (hideActionsTimeout.current) clearTimeout(hideActionsTimeout.current);
          hideActionsTimeout.current = setTimeout(() => {
            if (!swipedRef.current && actionsRef.current) {
              actionsRef.current.style.visibility = "hidden";
            }
          }, 300);
        } else {
          actionsRef.current.style.visibility = "hidden";
        }
      }
    }

    if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transition = "transform 280ms cubic-bezier(0.16, 1, 0.3, 1)";
    } else {
      el.style.transition = "none";
    }
    el.style.transform = `translate3d(${px}px, 0, 0)`;
    translationRef.current = px;
  }, []);

  const reset = useCallback(() => {
    applyTransform(0, true);
    swipedRef.current = false;
    setIsSwiped(false);
  }, [applyTransform]);

  const toggleReveal = useCallback(() => {
    if (swipedRef.current) {
      reset();
    } else {
      applyTransform(-actionWidth, true);
      swipedRef.current = true;
      setIsSwiped(true);
    }
  }, [actionWidth, applyTransform, reset]);

  useEffect(() => {
    return () => {
      if (hideActionsTimeout.current) clearTimeout(hideActionsTimeout.current);
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  // Close swipe when tapping outside the row
  useEffect(() => {
    if (!isSwiped) return;

    const handleGlobalTap = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (rowRef.current && !rowRef.current.contains(target)) {
        reset();
      }
    };

    document.addEventListener("pointerdown", handleGlobalTap);
    return () => {
      document.removeEventListener("pointerdown", handleGlobalTap);
    };
  }, [isSwiped, reset]);

  const onStart = (clientX: number, clientY: number) => {
    // Guard against iOS Safari & Android system edge-swipe back navigation
    if (clientX < 24) return;
    startX.current = clientX;
    startY.current = clientY;
    isDragging.current = true;
    hasMoved.current = false;
    isVerticalScroll.current = false;

    if (rafId.current) cancelAnimationFrame(rafId.current);
    const el = contentRef.current;
    if (el) el.style.transition = "none";
  };

  const onMove = (clientX: number, clientY: number) => {
    if (!isDragging.current) return;

    const diffX = clientX - startX.current;
    const diffY = clientY - startY.current;

    // Detect if this gesture is vertical scrolling
    if (!isVerticalScroll.current && !hasMoved.current) {
      if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 6) {
        isVerticalScroll.current = true;
        isDragging.current = false;
        applyTransform(swipedRef.current ? -actionWidth : 0, true);
        return;
      }
      if (Math.abs(diffX) > 6) {
        hasMoved.current = true;
      }
    }

    if (isVerticalScroll.current) return;

    let target = swipedRef.current ? -actionWidth + diffX : diffX;

    // Resistance when pulling right past 0
    if (target > 0) {
      target = target * 0.2;
    }
    // Resistance when pulling left past actionWidth
    if (target < -actionWidth) {
      const excess = target + actionWidth;
      target = -actionWidth + excess * 0.25;
    }

    if (actionsRef.current && target < 0) {
      if (hideActionsTimeout.current) {
        clearTimeout(hideActionsTimeout.current);
        hideActionsTimeout.current = null;
      }
      actionsRef.current.style.visibility = "visible";
    }

    if (rafId.current) cancelAnimationFrame(rafId.current);
    rafId.current = requestAnimationFrame(() => {
      const el = contentRef.current;
      if (el) {
        el.style.transform = `translate3d(${target}px, 0, 0)`;
      }
      translationRef.current = target;
    });
  };

  const onEnd = () => {
    if (!isDragging.current && !hasMoved.current) return;
    isDragging.current = false;

    if (rafId.current) cancelAnimationFrame(rafId.current);

    const threshold = -actionWidth / 3;
    if (translationRef.current < threshold) {
      applyTransform(-actionWidth, true);
      swipedRef.current = true;
      setIsSwiped(true);
    } else {
      applyTransform(0, true);
      swipedRef.current = false;
      setIsSwiped(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden w-full select-none ${className}`}
      ref={rowRef}
      style={{ touchAction: "pan-y" }}
      onKeyDown={(event) => { if (event.key === "Escape") reset(); }}
    >
      {/* Background layer: action buttons panel (hidden when idle to prevent subpixel bleed) */}
      <div
        ref={actionsRef}
        className="absolute inset-y-0 right-0 flex items-stretch justify-end"
        style={{
          width: `${actionWidth}px`,
          visibility: isSwiped ? "visible" : "hidden",
        }}
        inert={!isSwiped}
        aria-hidden={!isSwiped}
      >
        {actions}
      </div>

      {/* Foreground layer: Swipeable card content */}
      <div
        ref={contentRef}
        onPointerDown={(e) => {
          onStart(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (hasMoved.current && !e.currentTarget.hasPointerCapture(e.pointerId)) {
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
          }
          onMove(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
          }
          onEnd();
        }}
        onPointerCancel={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
          }
          onEnd();
        }}
        onClickCapture={(e) => {
          // If the user swiped/dragged, prevent triggering click navigation on inner link
          if (hasMoved.current) {
            e.preventDefault();
            e.stopPropagation();
            hasMoved.current = false;
          } else if (isSwiped) {
            e.preventDefault();
            e.stopPropagation();
            reset();
          }
        }}
        className="relative z-10 w-full min-w-full bg-[var(--lk-surface)] flex items-stretch"
        style={{
          transform: "translate3d(0, 0, 0)",
          willChange: "transform",
          touchAction: "pan-y",
          cursor: "grab",
        }}
      >
        <div className="min-w-0 flex-1">{children}</div>
        {showRevealButton ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleReveal();
            }}
            aria-label={isSwiped ? "Tutup opsi transaksi" : "Buka opsi transaksi"}
            aria-expanded={isSwiped}
            className="flex shrink-0 items-center justify-center px-2.5 text-slate-400 hover:text-slate-600 active:bg-slate-100 dark:text-slate-500 dark:hover:text-slate-300 dark:active:bg-slate-800/70 transition-colors"
            style={{ minWidth: "38px" }}
          >
            <MoreVertical size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
