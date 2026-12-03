import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});
import IdleSessionGuard from "@/components/auth/idle-session-guard";
import PwaRegistration from "@/components/pwa/pwa-registration";
import ToastQueryListener from "@/components/ui/toast-query-listener";
import { Suspense } from "react";

export const metadata: Metadata = {
  applicationName: "Finance Journal",
  title: "Finance Journal",
  description:
    "Personal finance tracker for monitoring income, expenses, budgets, and analytics.",
  manifest: "/manifest.webmanifest",
  formatDetection: {
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Finance Journal",
  },
  icons: {
    icon: [
      { url: "/favicon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png?v=2", sizes: "16x16", type: "image/png" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    shortcut: ["/favicon.ico?v=2"],
    apple: [
      { url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f4" },
    { media: "(prefers-color-scheme: dark)", color: "#111412" },
  ],
};



export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var theme = window.localStorage.getItem("theme");
                  var isDark = theme === "dark";
                  if (isDark) {
                    document.documentElement.classList.add("dark");
                    document.documentElement.style.colorScheme = "dark";
                  } else {
                    document.documentElement.classList.remove("dark");
                    document.documentElement.style.colorScheme = "light";
                  }

                  var themeColor = isDark ? "#111412" : "#f6f7f4";
                  var metas = document.querySelectorAll('meta[name="theme-color"]');
                  if (metas.length) {
                    for (var i = 0; i < metas.length; i++) {
                      metas[i].setAttribute("content", themeColor);
                    }
                  } else {
                    var meta = document.createElement("meta");
                    meta.name = "theme-color";
                    meta.content = themeColor;
                    document.head.appendChild(meta);
                  }
                  
                  var ua = navigator.userAgent || "";
                  if (/android/i.test(ua)) {
                    document.documentElement.classList.add("is-android");
                  }

                  // Enable iOS WebKit active touch feedback (:active pseudo-class)
                  document.addEventListener("touchstart", function () {}, { passive: true });
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <IdleSessionGuard />
        <PwaRegistration />
        <Suspense>
          <ToastQueryListener />
        </Suspense>
        {children}
        <Toaster position="bottom-center" offset={24} mobileOffset={{ bottom: 96, left: 16, right: 16 }} toastOptions={{ style: { background: 'var(--lk-surface)', color: 'var(--lk-text)', border: '1px solid var(--lk-border)' } }} />
      </body>
    </html>
  );
}
