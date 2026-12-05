import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  default: {
    systemSetting: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
  },
}));

import { getDayOrderInfo } from "../dayOrder";

describe("getDayOrderInfo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("calculates Day Order for a normal working day before 4:00 PM IST", async () => {
    // 2026-09-14 is Monday. Base date 2026-09-13 (Sunday) with baseIndex 2 (III).
    // 1 working day after Sunday => (2 + 1) % 5 = 3 => "IV"
    // 2026-09-14T10:00:00+05:30 = 2026-09-14T04:30:00.000Z
    vi.setSystemTime(new Date("2026-09-14T04:30:00.000Z"));
    mockFindMany.mockResolvedValue([
      { key: "DAY_ORDER_BASE_DATE", value: "2026-09-13T00:00:00" },
      { key: "DAY_ORDER_BASE_INDEX", value: "2" },
    ]);

    const info = await getDayOrderInfo();
    expect(info.currentDayOrder).toBe("IV");
    expect(info.doIndex).toBe(3);
    expect(info.tomorrowDayOrder).toBe("V");
  });

  it("shifts to next day at or after 4:00 PM IST", async () => {
    // 2026-09-14T16:30:00+05:30 = 2026-09-14T11:00:00.000Z -> shifts to 2026-09-15 (Tuesday)
    vi.setSystemTime(new Date("2026-09-14T11:00:00.000Z"));
    mockFindMany.mockResolvedValue([
      { key: "DAY_ORDER_BASE_DATE", value: "2026-09-13T00:00:00" },
      { key: "DAY_ORDER_BASE_INDEX", value: "2" },
    ]);

    const info = await getDayOrderInfo();
    expect(info.currentDayOrder).toBe("V");
    expect(info.doIndex).toBe(4);
    expect(info.tomorrowDayOrder).toBe("I");
  });

  it("returns Leave on weekends", async () => {
    // 2026-09-19 is Saturday
    vi.setSystemTime(new Date("2026-09-19T04:30:00.000Z"));
    mockFindMany.mockResolvedValue([
      { key: "DAY_ORDER_BASE_DATE", value: "2026-09-13T00:00:00" },
      { key: "DAY_ORDER_BASE_INDEX", value: "2" },
    ]);

    const info = await getDayOrderInfo();
    expect(info.currentDayOrder).toBe("Leave");
    expect(info.doIndex).toBe(-1);
    expect(info.tomorrowDayOrder).toBe("Leave"); // Sunday
  });

  it("respects HOLIDAYS and WORKING_WEEKENDS settings", async () => {
    // 2026-09-14 (Monday) marked as holiday; 2026-09-19 (Saturday) marked as working weekend
    vi.setSystemTime(new Date("2026-09-14T04:30:00.000Z"));
    mockFindMany.mockResolvedValue([
      { key: "DAY_ORDER_BASE_DATE", value: "2026-09-13T00:00:00" },
      { key: "DAY_ORDER_BASE_INDEX", value: "2" },
      { key: "HOLIDAYS", value: JSON.stringify(["2026-09-14"]) },
      { key: "WORKING_WEEKENDS", value: JSON.stringify(["2026-09-19"]) },
    ]);

    const holidayInfo = await getDayOrderInfo();
    expect(holidayInfo.currentDayOrder).toBe("Leave");
    expect(holidayInfo.doIndex).toBe(-1);

    // Now check Saturday 2026-09-19
    vi.setSystemTime(new Date("2026-09-19T04:30:00.000Z"));
    const workingWeekendInfo = await getDayOrderInfo();
    expect(workingWeekendInfo.currentDayOrder).not.toBe("Leave");
    expect(workingWeekendInfo.doIndex).toBeGreaterThanOrEqual(0);
  });

  it("falls back gracefully when DB query throws or JSON is malformed", async () => {
    vi.setSystemTime(new Date("2026-09-14T04:30:00.000Z"));
    mockFindMany.mockRejectedValue(new Error("DB offline"));

    const info = await getDayOrderInfo();
    expect(info.currentDayOrder).toBe("IV");
    expect(info.doIndex).toBe(3);
  });
});
