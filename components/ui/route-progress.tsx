"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const SHOW_DELAY_MS = 160;
const HIDE_DELAY_MS = 140;
const FAILSAFE_TIMEOUT_MS = 8000;

export function triggerRouteProgressStart() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("route-progress-start"));
  }
}

export function triggerRouteProgressDone() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("route-progress-done"));
  }
}

/** Shows top progress bar only when navigation/filtering exceeds 160ms, with an 8s failsafe. */
export default function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isVisible, setIsVisible] = useState(false);

  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const routeKey = `${pathname}?${searchParams.toString()}`;
  const prevRouteKeyRef = useRef(routeKey);

  const clearAllTimers = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
  }, []);

  const startProgress = useCallback(() => {
    clearAllTimers();

    showTimerRef.current = setTimeout(() => {
      showTimerRef.current = null;
      setIsVisible(true);

      failsafeTimerRef.current = setTimeout(() => {
        failsafeTimerRef.current = null;
        setIsVisible(false);
      }, FAILSAFE_TIMEOUT_MS);
    }, SHOW_DELAY_MS);
  }, [clearAllTimers]);

  const finishProgress = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (failsafeTimerRef.current) {
      clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }

    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setIsVisible(false);
    }, HIDE_DELAY_MS);
  }, []);

  useEffect(() => {
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      finishProgress();
    }
  }, [routeKey, finishProgress]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      // Ignore clicks already prevented by custom handlers (e.g. mobile quick-add FAB).
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.dataset.noRouteProgress === "true") return;
      if (anchor.target && anchor.target !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      if (
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      try {
        const targetUrl = new URL(rawHref, window.location.href);
        if (targetUrl.origin !== window.location.origin) return;
        if (
          targetUrl.pathname === window.location.pathname &&
          targetUrl.search === window.location.search
        ) {
          return;
        }
      } catch {
        return;
      }

      startProgress();
    };

    document.addEventListener("click", handleClick);
    window.addEventListener("route-progress-start", startProgress);
    window.addEventListener("route-progress-done", finishProgress);
    window.addEventListener("popstate", finishProgress);

    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("route-progress-start", startProgress);
      window.removeEventListener("route-progress-done", finishProgress);
      window.removeEventListener("popstate", finishProgress);
    };
  }, [startProgress, finishProgress]);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  if (!isVisible) return null;

  return <div className="route-progress-bar" aria-hidden="true" />;
}
