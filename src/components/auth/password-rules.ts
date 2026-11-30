import { z } from "zod";

export const usernameSchema = z.string().trim().toLowerCase().min(3).max(24).regex(/^[a-z0-9_]+$/, "Use 3–24 letters, numbers, or underscores.");
export const passwordLoginSchema = z.object({ identifier: z.string().trim().min(3).max(254), password: z.string().min(1).max(128) });
export const LOGIN_ERROR = "Email, username, or password is incorrect. Try again, or reset your password using your email.";

export async function authenticatePassword(
  input: { identifier: string; password: string },
  resolve: (username: string) => Promise<string | null>,
  authenticate: (email: string, password: string) => Promise<{ access_token: string; refresh_token: string } | null>,
) {
  const { identifier, password } = passwordLoginSchema.parse(input);
  const email = identifier.includes("@") ? identifier : await resolve(identifier.toLowerCase());
  // Even an unknown handle performs a password request; no lookup result is exposed.
  const session = await authenticate(email ?? "unknown-account@invalid.local", password);
  if (!email || !session) throw new Error(LOGIN_ERROR);
  return { access_token: session.access_token, refresh_token: session.refresh_token };
}