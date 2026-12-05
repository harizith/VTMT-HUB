import { describe, it, expect, vi, beforeEach } from "vitest";

const mockConvertToHtml = vi.fn();

vi.mock("mammoth", () => ({
  default: {
    convertToHtml: (...args: unknown[]) => mockConvertToHtml(...args),
  },
}));

import {
  cleanUnicodeAndEntities,
  parseDay,
  parsePeriod,
  normalizeClassString,
  extractRoomFromText,
  isBreakToken,
  parseHtmlTableMatrix,
  parseTimetableDocBuffer,
} from "../timetableDocParser";

describe("timetableDocParser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cleanUnicodeAndEntities decodes HTML entities and normalizes spaces/arrows", () => {
    expect(cleanUnicodeAndEntities("CS &amp; AI &nbsp; Lab 1")).toBe("CS & AI Lab 1");
    expect(cleanUnicodeAndEntities("A \u2192 B")).toBe("A B");
  });

  it("parseDay normalizes Roman day orders", () => {
    expect(parseDay("I")).toBe("I");
    expect(parseDay("III")).toBe("III");
    expect(parseDay("IV")).toBe("IV");
    expect(parseDay("V")).toBe("V");
    expect(parseDay("")).toBeNull();
    expect(parseDay(null)).toBeNull();
  });

  it("parsePeriod extracts valid periods 1-8", () => {
    expect(parsePeriod("1")).toBe(1);
    expect(parsePeriod("Period 8")).toBe(8);
    expect(parsePeriod("0")).toBeNull();
    expect(parsePeriod("9")).toBeNull();
    expect(parsePeriod(undefined)).toBeNull();
  });

  it("normalizeClassString normalizes section strings", () => {
    expect(normalizeClassString("II-AIML-B")).toBe("II-AIML-B");
    expect(normalizeClassString("III-CSE-A")).toBe("III-CSE-A");
    expect(normalizeClassString("")).toBeNull();
  });

  it("extractRoomFromText extracts room numbers and cleans text", () => {
    const res = extractRoomFromText("DBMS (LH-204)");
    expect(res.roomNo).toBe("LH-204");
    expect(res.cleanedText).toContain("DBMS");
  });

  it("isBreakToken detects vertical or inline break tokens", () => {
    expect(isBreakToken("L\nU\nN\nC\nH\nB\nR\nE\nA\nK")).toBe(true);
    expect(isBreakToken("TEA BREAK")).toBe(true);
    expect(isBreakToken("OS Lab")).toBe(false);
  });

  it("parseHtmlTableMatrix parses a simple HTML table", () => {
    const html = `<table><tr><th>Day</th><th>1</th></tr><tr><td>I</td><td>CS101</td></tr></table>`;
    const result = parseHtmlTableMatrix(html);
    expect(result).toBeDefined();
  });

  it("parseTimetableDocBuffer throws when no tables are found", async () => {
    mockConvertToHtml.mockResolvedValue({ value: "<p>No tables here</p>", messages: [] });
    await expect(parseTimetableDocBuffer(Buffer.from("dummy"))).rejects.toThrow(
      "No tables found in Word document."
    );
  });
});
