import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveAuthErrorMessage,
  resolveAuthInfoMessage,
} from "../lib/auth/messages.ts";
import { checkRateLimit } from "../lib/security/rate-limit.ts";

test("resolves whitelisted auth error/info codes and rejects arbitrary reflected text", () => {
  assert.equal(resolveAuthErrorMessage("required_fields"), "Email dan password wajib diisi.");
  assert.equal(resolveAuthErrorMessage("invalid_credentials"), "Email atau password tidak valid.");
  assert.match(resolveAuthErrorMessage("session_expired") ?? "", /Sesi berakhir/);
  assert.equal(
    resolveAuthErrorMessage("Session Expired"),
    resolveAuthErrorMessage("session_expired"),
  );
  assert.equal(
    resolveAuthErrorMessage("Sesi berakhir"),
    resolveAuthErrorMessage("session_expired"),
  );

  // Arbitrary attacker-supplied phishing banner text must be rejected.
  assert.equal(resolveAuthErrorMessage("Akun terkunci, hubungi 08123456"), null);
  assert.equal(resolveAuthErrorMessage("<script>alert(1)</script>"), null);
  assert.equal(resolveAuthInfoMessage("account_created"), "Akun berhasil dibuat. Silakan login.");
  assert.equal(resolveAuthInfoMessage("Hadiah gratis klik di sini"), null);
});

test("enforces sliding-window per-user rate limit and resets after window passes", () => {
  const key = `unit-test-${Date.now()}`;
  const t0 = 1_000_000;

  assert.deepEqual(checkRateLimit(key, { limit: 2, windowMs: 60_000, now: t0 }), {
    allowed: true,
    retryAfterSec: 0,
  });
  assert.deepEqual(checkRateLimit(key, { limit: 2, windowMs: 60_000, now: t0 + 10_000 }), {
    allowed: true,
    retryAfterSec: 0,
  });

  const blocked = checkRateLimit(key, { limit: 2, windowMs: 60_000, now: t0 + 20_000 });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 40);

  // Once t0 expires outside the 60s window, the next request succeeds.
  assert.deepEqual(checkRateLimit(key, { limit: 2, windowMs: 60_000, now: t0 + 60_001 }), {
    allowed: true,
    retryAfterSec: 0,
  });
});
