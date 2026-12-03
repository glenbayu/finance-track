export const AUTH_ERROR_MESSAGES = {
  required_fields: "Email dan password wajib diisi.",
  invalid_credentials: "Email atau password tidak valid.",
  session_expired: "Sesi berakhir karena tidak ada aktivitas. Silakan masuk kembali.",
  invalid_email: "Format alamat email tidak valid atau domain tidak dapat menerima email.",
  disposable_email: "Pendaftaran menggunakan email sementara/disposable tidak diizinkan.",
  weak_password: "Password minimal 6 karakter.",
  signup_failed:
    "Pendaftaran belum dapat diproses. Periksa kembali data kamu atau coba masuk jika sudah punya akun.",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERROR_MESSAGES;

export const AUTH_INFO_MESSAGES = {
  account_created: "Akun berhasil dibuat. Silakan login.",
} as const;

export type AuthInfoCode = keyof typeof AUTH_INFO_MESSAGES;

const LEGACY_ERROR_ALIASES: Record<string, AuthErrorCode> = {
  "Session Expired": "session_expired",
  "Sesi berakhir": "session_expired",
};

export function resolveAuthErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  const trimmed = code.trim();
  if (Object.prototype.hasOwnProperty.call(AUTH_ERROR_MESSAGES, trimmed)) {
    return AUTH_ERROR_MESSAGES[trimmed as AuthErrorCode];
  }
  const alias = LEGACY_ERROR_ALIASES[trimmed];
  return alias ? AUTH_ERROR_MESSAGES[alias] : null;
}

export function resolveAuthInfoMessage(code?: string | null): string | null {
  if (!code) return null;
  const trimmed = code.trim();
  if (Object.prototype.hasOwnProperty.call(AUTH_INFO_MESSAGES, trimmed)) {
    return AUTH_INFO_MESSAGES[trimmed as AuthInfoCode];
  }
  return null;
}
