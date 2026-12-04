import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth/next", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

import { getServerSession } from "next-auth/next";
import { requireAdmin, requireSession } from "../adminAuth";

const mockGetServerSession = vi.mocked(getServerSession);

describe("adminAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("requireAdmin", () => {
    it("returns 401 when session is null", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await requireAdmin();
      expect(res).toEqual({ ok: false, status: 401, error: "Not authenticated" });
    });

    it("returns 403 when user role is not ADMIN", async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: "1", email: "student@vtmt.org", role: "STUDENT" },
        expires: "2099-01-01",
      });
      const res = await requireAdmin();
      expect(res).toEqual({ ok: false, status: 403, error: "Administrator access required" });
    });

    it("returns ok: true when user role is ADMIN", async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: "1", email: "admin@vtmt.org", role: "ADMIN" },
        expires: "2099-01-01",
      });
      const res = await requireAdmin();
      expect(res).toEqual({ ok: true, email: "admin@vtmt.org" });
    });
  });

  describe("requireSession", () => {
    it("returns 401 when session is missing", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await requireSession();
      expect(res).toEqual({ ok: false, status: 401, error: "Not authenticated" });
    });

    it("returns ok: true for any authenticated user", async () => {
      mockGetServerSession.mockResolvedValue({
        user: { id: "2", email: "faculty@vtmt.org", role: "FACULTY" },
        expires: "2099-01-01",
      });
      const res = await requireSession();
      expect(res).toEqual({ ok: true, email: "faculty@vtmt.org" });
    });
  });
});
