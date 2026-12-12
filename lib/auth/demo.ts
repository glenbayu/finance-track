export type DemoCredentials = {
  email: string;
  password: string;
};

export function getDemoCredentials(
  env: Record<string, string | undefined> = process.env,
): DemoCredentials | null {
  const email = env.DEMO_USER_EMAIL?.trim() ?? "";
  const password = env.DEMO_USER_PASSWORD?.trim() ?? "";
  if (!email || !password) return null;
  return { email, password };
}

export function isDemoModeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getDemoCredentials(env) !== null;
}

export function isDemoUserEmail(
  email?: string | null,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const demoEmail = env.DEMO_USER_EMAIL?.trim().toLowerCase();
  if (!demoEmail || !email) return false;
  return email.trim().toLowerCase() === demoEmail;
}
