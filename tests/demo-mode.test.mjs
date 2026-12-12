import test from "node:test";
import assert from "node:assert/strict";
import {
  getDemoCredentials,
  isDemoModeEnabled,
  isDemoUserEmail,
} from "../lib/auth/demo.ts";

test("isDemoModeEnabled returns false when demo env vars are absent or blank", () => {
  assert.equal(isDemoModeEnabled({}), false);
  assert.equal(isDemoModeEnabled({ DEMO_USER_EMAIL: "demo@example.com", DEMO_USER_PASSWORD: "   " }), false);
  assert.equal(getDemoCredentials({ DEMO_USER_EMAIL: "", DEMO_USER_PASSWORD: "secret" }), null);
});

test("getDemoCredentials returns trimmed credentials when configured", () => {
  const creds = getDemoCredentials({
    DEMO_USER_EMAIL: "  usertest@fin.com ",
    DEMO_USER_PASSWORD: " 123456 ",
  });
  assert.deepEqual(creds, { email: "usertest@fin.com", password: "123456" });
  assert.equal(
    isDemoModeEnabled({ DEMO_USER_EMAIL: "usertest@fin.com", DEMO_USER_PASSWORD: "123456" }),
    true,
  );
});

test("isDemoUserEmail matches case-insensitively and rejects other accounts", () => {
  const env = { DEMO_USER_EMAIL: "UserTest@Fin.com", DEMO_USER_PASSWORD: "secret" };
  assert.equal(isDemoUserEmail("usertest@fin.com", env), true);
  assert.equal(isDemoUserEmail(" USERTEST@FIN.COM ", env), true);
  assert.equal(isDemoUserEmail("other@fin.com", env), false);
  assert.equal(isDemoUserEmail(null, env), false);
  assert.equal(isDemoUserEmail("usertest@fin.com", {}), false);
});
