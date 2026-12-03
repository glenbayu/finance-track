export type Theme = "light" | "dark";

const THEME_KEY = "theme";
const THEME_EVENT = "finance-theme-change";

const THEME_COLOR_LIGHT = "#f6f7f4";
const THEME_COLOR_DARK = "#111412";
const THEME_VT_CLASS = "theme-view-transition";

type ViewTransitionLike = {
  finished: Promise<void>;
  skipTransition?: () => void;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

type NavigatorWithHardwareHints = Navigator & {
  deviceMemory?: number;
};

let activeTransition: ViewTransitionLike | null = null;

function normalizeTheme(value: string | null): Theme {
  return value === "dark" ? "dark" : "light";
}

export function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

export function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    return normalizeTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "light";
  }
}

export function getServerThemeSnapshot(): Theme {
  return "light";
}

function syncThemeColorMeta(isDark: boolean) {
  const color = isDark ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach((meta) => meta.setAttribute("content", color));
  } else {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
  }
}

function applyThemeImmediate(theme: Theme) {
  const isDark = theme === "dark";
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
  syncThemeColorMeta(isDark);

  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors in restricted environments.
  }

  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { theme } }));
}

function canUseSmoothViewTransition(): boolean {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return false;
  }
  if (document.visibilityState === "hidden") {
    return false;
  }

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== "function") {
    return false;
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }

  const nav = navigator as NavigatorWithHardwareHints;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
    return false;
  }
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) {
    return false;
  }

  return true;
}

/** Switches themes via GPU View Transitions crossfade, falling back immediately on low-spec or reduced-motion devices. */
export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const alreadyMatches = root.classList.contains("dark") === (theme === "dark");
  if (alreadyMatches) {
    applyThemeImmediate(theme);
    return;
  }

  if (!canUseSmoothViewTransition()) {
    applyThemeImmediate(theme);
    return;
  }

  if (activeTransition) {
    try {
      activeTransition.skipTransition?.();
    } catch {
      // Ignore if transition already finished or aborted.
    }
    activeTransition = null;
  }

  root.classList.add(THEME_VT_CLASS);

  try {
    const doc = document as DocumentWithViewTransition;
    const transition = doc.startViewTransition!(() => {
      applyThemeImmediate(theme);
    });
    activeTransition = transition;

    Promise.resolve(transition.finished)
      .catch(() => {})
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
          root.classList.remove(THEME_VT_CLASS);
        }
      });
  } catch {
    activeTransition = null;
    root.classList.remove(THEME_VT_CLASS);
    applyThemeImmediate(theme);
  }
}

export function toggleTheme() {
  if (typeof document === "undefined") return;
  const isCurrentlyDark = document.documentElement.classList.contains("dark");
  applyTheme(isCurrentlyDark ? "light" : "dark");
}
