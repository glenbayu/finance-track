import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowRight, AtSign } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { IDLE_COOKIE, createIdleCookieOptions } from "@/lib/auth/idle-session";
import { resolveAuthErrorMessage } from "@/lib/auth/messages";
import { validateEmail } from "@/lib/auth/email-validator";
import SubmitButton from "@/components/ui/submit-button";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";

type SignupPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

async function signup(formData: FormData) {
  "use server";

  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    redirect("/signup?error=required_fields");
  }

  const emailCheck = await validateEmail(email);
  if (!emailCheck.isValid) {
    const code = emailCheck.error?.includes("disposable")
      ? "disposable_email"
      : "invalid_email";
    redirect(`/signup?error=${code}`);
  }

  if (password.length < 6) {
    redirect("/signup?error=weak_password");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    redirect("/signup?error=signup_failed");
  }

  if (data.session) {
    const cookieStore = await cookies();
    cookieStore.set(
      IDLE_COOKIE,
      String(Date.now()),
      createIdleCookieOptions(process.env.NODE_ENV === "production"),
    );
    redirect("/");
  }

  redirect("/login?message=account_created");
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const errorMessage = resolveAuthErrorMessage(params?.error);

  return (
    <AuthShell
      eyebrow="Mulai sekarang"
      title="Daftar akun baru"
      subtitle="Buat akun untuk mulai mencatat keuangan harianmu."
    >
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

      <form action={signup} className="space-y-4">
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
          <PasswordInput
            autoComplete="new-password"
            placeholder="Minimal 6 karakter"
            minLength={6}
          />
        </div>

        <SubmitButton
          className="btn-primary mt-2 h-11 w-full justify-center gap-2 rounded-xl text-sm font-semibold"
          pendingText="Membuat akun…"
        >
          <span>Buat Akun</span>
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

      <p className="text-center text-sm" style={{ color: "var(--lk-text-muted)" }}>
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-semibold hover:underline underline-offset-4"
          style={{ color: "var(--lk-primary)" }}
        >
          Masuk
        </Link>
      </p>
    </AuthShell>
  );
}
