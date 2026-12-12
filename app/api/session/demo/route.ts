import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getDemoCredentials } from "@/lib/auth/demo";
import { IDLE_COOKIE, createIdleCookieOptions } from "@/lib/auth/idle-session";
import { checkRateLimit } from "@/lib/security/rate-limit";

function resolveClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "anonymous";
}

export async function POST(request: Request) {
  const credentials = getDemoCredentials();
  if (!credentials) {
    return NextResponse.json(
      { error: "Mode demo belum diaktifkan pada server ini." },
      { status: 503 },
    );
  }

  const rateLimit = checkRateLimit(`demo-login:${resolveClientKey(request)}`, {
    limit: 15,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan masuk demo. Coba lagi sebentar." },
      { status: 429 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error) {
    return NextResponse.json(
      { error: "Gagal membuka sesi demo saat ini. Silakan coba lagi." },
      { status: 500 },
    );
  }

  const response = NextResponse.json({ ok: true, redirectTo: "/" });
  response.cookies.set(
    IDLE_COOKIE,
    String(Date.now()),
    createIdleCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response;
}
