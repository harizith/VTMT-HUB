import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findFirst: vi.fn().mockResolvedValue(null) },
    userMode: { findFirst: vi.fn().mockResolvedValue(null) },
  },
  inMemoryPrisma: {
    user: { findFirst: vi.fn().mockResolvedValue(null) },
    userMode: { findFirst: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock("@/lib/encryption", () => ({
  verifyPassword: vi.fn().mockResolvedValue(false),
}));

import { authOptions } from "../auth";

describe("authOptions.providers[0].authorize", () => {
  const credentialsProvider = authOptions.providers[0] as unknown as {
    authorize: (creds: Record<string, string> | undefined) => Promise<unknown>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when credentials are missing", async () => {
    expect(await credentialsProvider.authorize(undefined)).toBeNull();
    expect(await credentialsProvider.authorize({ email: "", password: "" })).toBeNull();
    expect(await credentialsProvider.authorize({ email: "admin@vtmt.org", password: "" })).toBeNull();
  });

  it("does not map arbitrary admin@ or alias inputs to privileged accounts when user is not found", async () => {
    const result = await credentialsProvider.authorize({
      email: "adm-secret-01",
      password: "wrong-password",
    });
    expect(result).toBeNull();
  });
});
