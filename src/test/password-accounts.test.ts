import { describe, expect, it, vi } from "vitest";
import { authenticatePassword, LOGIN_ERROR, usernameSchema } from "@/components/auth/password-rules";

describe("email or username password sign-in", () => {
  it("signs in directly with email and password", async () => {
    const resolve = vi.fn(), authenticate = vi.fn().mockResolvedValue({ access_token: "test-access", refresh_token: "test-refresh" });
    await authenticatePassword({ identifier: " player@example.test ", password: "test-password" }, resolve, authenticate);
    expect(resolve).not.toHaveBeenCalled(); expect(authenticate).toHaveBeenCalledWith("player@example.test", "test-password");
  });
  it("signs in with a case-insensitive username and password", async () => {
    const resolve = vi.fn().mockResolvedValue("player@example.test"), authenticate = vi.fn().mockResolvedValue({ access_token: "test-access", refresh_token: "test-refresh" });
    await authenticatePassword({ identifier: " River_Player ", password: "test-password" }, resolve, authenticate);
    expect(resolve).toHaveBeenCalledWith("river_player"); expect(authenticate).toHaveBeenCalledWith("player@example.test", "test-password");
    expect(usernameSchema.parse(" River_Player ")).toBe("river_player");
  });
  it("does not reveal whether a username exists on failed sign-in", async () => {
    const authenticate = vi.fn().mockResolvedValue(null);
    await expect(authenticatePassword({ identifier: "missing", password: "test-password" }, async () => null, authenticate)).rejects.toThrow(LOGIN_ERROR);
    await expect(authenticatePassword({ identifier: "existing", password: "test-password" }, async () => "player@example.test", authenticate)).rejects.toThrow(LOGIN_ERROR);
    expect(authenticate).toHaveBeenCalledTimes(2);
  });
});