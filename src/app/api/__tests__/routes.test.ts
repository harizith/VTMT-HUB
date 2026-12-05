import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetServerSession, mockGetDayOrderInfo, mockPrisma } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockGetDayOrderInfo: vi.fn(),
  mockPrisma: {
    systemSetting: {
      upsert: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    notice: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("next-auth/next", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/prisma", () => ({
  default: mockPrisma,
}));

vi.mock("@/utils/dayOrder", () => ({
  getDayOrderInfo: (...args: unknown[]) => mockGetDayOrderInfo(...args),
}));

import { GET as adminDayOrderGet, POST as adminDayOrderPost } from "../admin/day-order/route";
import { GET as studentNoticesGet } from "../student/notices/route";
import { GET as teacherNoticesGet, POST as teacherNoticesPost } from "../teacher/notices/route";
import { GET as hodNoticesGet, POST as hodNoticesPost } from "../hod/notices/route";

describe("API Route Handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("/api/admin/day-order", () => {
    it("returns 401 when unauthenticated", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await adminDayOrderGet(new Request("http://localhost/api/admin/day-order"));
      expect(res.status).toBe(401);
    });

    it("returns baseIndex when authenticated", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "admin@vtmt.org" } });
      mockGetDayOrderInfo.mockResolvedValue({ doIndex: 2, currentDayOrder: "III", tomorrowDayOrder: "IV" });
      const res = await adminDayOrderGet(new Request("http://localhost/api/admin/day-order"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual({ success: true, data: { baseIndex: 2 } });
    });

    it("POST updates day order settings", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "admin@vtmt.org" } });
      mockPrisma.systemSetting.upsert.mockResolvedValue({});
      const req = new Request("http://localhost/api/admin/day-order", {
        method: "POST",
        body: JSON.stringify({ index: 3 }),
      });
      const res = await adminDayOrderPost(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.index).toBe(3);
      expect(mockPrisma.systemSetting.upsert).toHaveBeenCalledTimes(2);
    });
  });

  describe("/api/student/notices", () => {
    it("returns 401 when unauthenticated", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await studentNoticesGet(new Request("http://localhost/api/student/notices"));
      expect(res.status).toBe(401);
    });

    it("returns notices for authenticated student", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "student@vtmt.org" } });
      mockPrisma.user.findUnique.mockResolvedValue({
        id: "u1",
        vmNo: "VM001",
        studentProfile: { rollNumber: "R001", department: "CSE" },
      });
      mockPrisma.notice.findMany.mockResolvedValue([{ id: "n1", title: "Exam Notice" }]);

      const res = await studentNoticesGet(new Request("http://localhost/api/student/notices"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data).toHaveLength(1);
    });
  });

  describe("/api/teacher/notices", () => {
    it("GET returns 401 when unauthenticated", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await teacherNoticesGet();
      expect(res.status).toBe(401);
    });

    it("POST returns 403 for STUDENT role", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "student@vtmt.org" } });
      mockPrisma.user.findUnique.mockResolvedValue({ id: "u1", role: "STUDENT" });
      const req = new Request("http://localhost/api/teacher/notices", {
        method: "POST",
        body: JSON.stringify({ title: "Hi", content: "Test" }),
      });
      const res = await teacherNoticesPost(req);
      expect(res.status).toBe(403);
    });

    it("POST returns 400 when title or content is missing", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "faculty@vtmt.org" } });
      mockPrisma.user.findUnique.mockResolvedValue({ id: "u2", role: "FACULTY" });
      const req = new Request("http://localhost/api/teacher/notices", {
        method: "POST",
        body: JSON.stringify({ title: "  ", content: "" }),
      });
      const res = await teacherNoticesPost(req);
      expect(res.status).toBe(400);
    });
  });

  describe("/api/hod/notices", () => {
    it("GET returns 401 when unauthenticated", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const res = await hodNoticesGet();
      expect(res.status).toBe(401);
    });

    it("POST returns 403 when user is not HOD", async () => {
      mockGetServerSession.mockResolvedValue({ user: { email: "faculty@vtmt.org" } });
      mockPrisma.user.findUnique.mockResolvedValue({ id: "u2", role: "FACULTY" });
      const req = new Request("http://localhost/api/hod/notices", {
        method: "POST",
        body: JSON.stringify({ title: "Notice", content: "Body" }),
      });
      const res = await hodNoticesPost(req);
      expect(res.status).toBe(403);
    });
  });
});
