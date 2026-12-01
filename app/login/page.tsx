import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { IDLE_COOKIE, createIdleCookieOptions } from "@/lib/auth/idle-session";
import SubmitButton from "@/components/ui/submit-button";
import PasswordInput from "@/components/auth/password-input";
import BrandLogo from "@/components/ui/brand-logo";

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
    redirect(`/login?error=${encodeURIComponent("Email dan password wajib diisi.")}&next=${encodeURIComponent(nextPath)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect(`/login?error=${encodeURIComponent("Email atau password tidak valid.")}&next=${encodeURIComponent(nextPath)}`);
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

  return (
    <main
      className="flex min-h-screen min-h-svh min-h-dvh items-center justify-center p-4"
      style={{ backgroundColor: "var(--lk-bg)" }}
    >
      <div className="w-full max-w-[420px]">
        {/* Logo */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex justify-center">
            <BrandLogo size={56} />
          </div>
          <h1 className="text-2xl font-medium" style={{ color: "var(--lk-text)", fontFamily: "var(--font-display, inherit)" }}>Finance Journal</h1>
          <p className="mt-1.5 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Masuk ke akun kamu
          </p>
        </div>

        <div
          className="rounded-2xl p-7"
          style={{
            backgroundColor: "var(--lk-surface)",
            border: "1px solid var(--lk-border)",
            boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
          }}
        >
          {params?.message && (
            <div
              className="mb-5 rounded-xl px-4 py-3 text-sm"
              style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)", border: "1px solid rgba(117,218,168,0.2)" }}
            >
              {params.message}
            </div>
          )}

          {params?.error && (
            <div
              className="mb-5 rounded-xl px-4 py-3 text-sm"
              style={{ backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)", border: "1px solid rgba(255,180,171,0.2)" }}
            >
              {params.error}
            </div>
          )}

          <form action={login} className="space-y-5">
            <input type="hidden" name="next" value={nextPath} />

            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                Alamat email
              </label>
              <input
                aria-label="Alamat email"
                type="email"
                name="email"
                autoComplete="email"
                id="email"
                placeholder="nama@email.com"
                className="input-base placeholder:[font:inherit]"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Kata sandi
                </label>
              </div>
              <PasswordInput />
            </div>

            <SubmitButton className="btn-primary mt-1 w-full py-2.5 text-sm font-medium rounded-xl" pendingText="Memeriksa...">
              Masuk
            </SubmitButton>
          </form>

          <p className="mt-6 text-center text-xs" style={{ color: "var(--lk-text-muted)" }}>
            Belum punya akun?{" "}
            <Link
              href={`/signup?next=${encodeURIComponent(nextPath)}`}
              className="font-medium hover:underline"
              style={{ color: "var(--lk-primary-light)" }}
            >
              Daftar
            </Link>
          </p>
        </div>

        <p className="mt-4 text-center text-xs figure" style={{ color: "var(--lk-text-faint)" }}>
          Finance Journal · v0.1.0
        </p>
      </div>
    </main>
  );
}
