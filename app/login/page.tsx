import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowRight, AtSign } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { IDLE_COOKIE, createIdleCookieOptions } from "@/lib/auth/idle-session";
import { resolveAuthErrorMessage, resolveAuthInfoMessage } from "@/lib/auth/messages";
import SubmitButton from "@/components/ui/submit-button";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";
import DemoEntryButton from "@/components/auth/demo-entry-card";
import { isDemoModeEnabled } from "@/lib/auth/demo";

type LoginPageProps = {
  searchParams?: Promise<{
    error?: string;
    message?: string;
    next?: string;
  }>;
};

function sanitizeNext(nextValue?: string) {
  if (!nextValue) return "/";
  if (!nextValue.startsWith("/") || nextValue.startsWith("//")) return "/";
  return nextValue;
}

async function login(formData: FormData) {
  "use server";

  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const nextPath = sanitizeNext(String(formData.get("next") || "/"));

  if (!email || !password) {
    redirect(`/login?error=required_fields&next=${encodeURIComponent(nextPath)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect(`/login?error=invalid_credentials&next=${encodeURIComponent(nextPath)}`);
  }

  // Refresh cookie aktivitas agar timestamp hari sebelumnya tidak terbawa dan langsung trigger logout
  const cookieStore = await cookies();
  cookieStore.set(
    IDLE_COOKIE,
    String(Date.now()),
    createIdleCookieOptions(process.env.NODE_ENV === "production"),
  );

  redirect(nextPath);
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNext(params?.next);
  const infoMessage = resolveAuthInfoMessage(params?.message);
  const errorMessage = resolveAuthErrorMessage(params?.error);
  const demoEnabled = isDemoModeEnabled();

  return (
    <AuthShell
      eyebrow="Selamat datang"
      title="Masuk ke akunmu"
      subtitle="Pantau pemasukan, pengeluaran, dan anggaran harianmu."
    >
      {infoMessage && (
        <div
          className="mb-5 rounded-xl px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--lk-income-bg)",
            color: "var(--lk-income)",
            border: "1px solid var(--lk-border)",
          }}
        >
          {infoMessage}
        </div>
      )}

      {errorMessage && (
        <div
          className="mb-5 rounded-xl px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--lk-expense-bg)",
            color: "var(--lk-expense)",
            border: "1px solid var(--lk-border)",
          }}
        >
          {errorMessage}
        </div>
      )}

      <form action={login} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider"
            style={{ color: "var(--lk-text-muted)" }}
          >
            Alamat email
          </label>
          <div className="relative">
            <input
              aria-label="Alamat email"
              type="email"
              name="email"
              autoComplete="email"
              id="email"
              placeholder="nama@email.com"
              className="input-base h-11 rounded-xl pr-10 text-sm placeholder:[font:inherit]"
              required
            />
            <AtSign
              size={15}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--lk-text-faint)]"
              aria-hidden="true"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-wider"
            style={{ color: "var(--lk-text-muted)" }}
          >
            Kata sandi
          </label>
          <PasswordInput />
        </div>

        <SubmitButton
          className="btn-primary mt-2 h-11 w-full justify-center gap-2 rounded-xl text-sm font-semibold"
          pendingText="Memeriksa…"
        >
          <span>Masuk</span>
          <ArrowRight size={15} />
        </SubmitButton>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1" style={{ backgroundColor: "var(--lk-border)" }} />
        <span
          className="font-mono text-[10px] uppercase tracking-widest"
          style={{ color: "var(--lk-text-faint)" }}
        >
          atau
        </span>
        <div className="h-px flex-1" style={{ backgroundColor: "var(--lk-border)" }} />
      </div>

      {demoEnabled && (
        <div className="mb-5">
          <DemoEntryButton label="Coba Mode Demo (Tanpa Daftar)" variant="secondary" />
        </div>
      )}

      <p className="text-center text-sm" style={{ color: "var(--lk-text-muted)" }}>
        Belum punya akun?{" "}
        <Link
          href={`/signup?next=${encodeURIComponent(nextPath)}`}
          className="font-semibold hover:underline underline-offset-4"
          style={{ color: "var(--lk-primary)" }}
        >
          Daftar sekarang
        </Link>
      </p>
    </AuthShell>
  );
}
