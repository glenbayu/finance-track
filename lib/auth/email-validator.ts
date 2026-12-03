import dns from "node:dns/promises";

const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "tempmail.net",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.biz",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "mailinator.com",
  "mailinator2.com",
  "mailinator.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "dispostable.com",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.net",
  "trashmail.org",
  "fakemailgenerator.com",
  "getnada.com",
  "inboxkitten.com",
  "mohmal.com",
  "crazymailing.com",
  "emailondeck.com",
  "generator.email",
  "mytemp.email",
  "minutemail.com",
  "tempinbox.com",
  "burnermail.io",
  "dropmail.me",
  "maildrop.cc",
  "nada.ltd",
  "getairmail.com",
  "disposablemail.com",
  "trash-mail.com",
  "tempail.com",
  "fakeinbox.com",
  "mailcatch.com",
  "tmail.ws",
]);

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export type EmailValidationResult = {
  isValid: boolean;
  error?: string;
};

export async function validateEmail(email: string): Promise<EmailValidationResult> {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail || cleanEmail.length > 254) {
    return { isValid: false, error: "Format alamat email tidak valid." };
  }

  if (!EMAIL_REGEX.test(cleanEmail)) {
    return { isValid: false, error: "Format alamat email tidak valid." };
  }

  const parts = cleanEmail.split("@");
  if (parts.length !== 2) {
    return { isValid: false, error: "Format alamat email tidak valid." };
  }

  const [, domain] = parts;

  if (!domain.includes(".") || domain.endsWith(".")) {
    return { isValid: false, error: "Domain email tidak valid." };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      isValid: false,
      error: "Pendaftaran menggunakan email sementara/disposable tidak diizinkan.",
    };
  }

  try {
    const mxLookup = async () => {
      const records = await dns.resolveMx(domain);
      return records && records.length > 0;
    };

    const hasMx = await Promise.race([
      mxLookup(),
      new Promise<boolean>((_, reject) =>
        setTimeout(() => reject(new Error("DNS_TIMEOUT")), 3000)
      ),
    ]);

    if (!hasMx) {
      return {
        isValid: false,
        error: `Domain "@${domain}" tidak dapat menerima email (MX record tidak ditemukan).`,
      };
    }
  } catch (err: unknown) {
    const error = err as { code?: string; message?: string };

    if (
      error.code === "ENOTFOUND" ||
      error.code === "ENODATA" ||
      error.code === "NXDOMAIN" ||
      error.code === "NOTFOUND"
    ) {
      // Fallback to A record: some small domains accept mail without explicit MX records.
      try {
        const aRecords = await dns.resolve4(domain);
        if (!aRecords || aRecords.length === 0) {
          return {
            isValid: false,
            error: `Domain "@${domain}" tidak ditemukan atau tidak aktif.`,
          };
        }
      } catch {
        return {
          isValid: false,
          error: `Domain "@${domain}" tidak ditemukan atau tidak memiliki server email aktif.`,
        };
      }
    } else if (error.message === "DNS_TIMEOUT") {
      // Fail-open on DNS timeout so transient network issues do not block real users.
      console.warn(`[EmailValidator] DNS timeout untuk domain: ${domain}, membiarkan proses berlanjut.`);
    } else {
      // Fail-open on local/offline DNS network errors.
      console.warn(`[EmailValidator] Error saat memeriksa DNS domain ${domain}:`, error);
    }
  }

  return { isValid: true };
}
