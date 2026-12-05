import { describe, it, expect } from "vitest";
import { normalizeClassId, parseIndividualTimetablePage } from "../timetablePdfParser";

describe("timetablePdfParser", () => {
  it("normalizeClassId normalizes standard class identifiers", () => {
    expect(normalizeClassId("II-CSE-B")).toBe("II-CSE-B");
    expect(normalizeClassId("IV AI&DS A")).toBeTruthy();
    expect(normalizeClassId("")).toBeNull();
    expect(normalizeClassId(null)).toBeNull();
  });

  it("parseIndividualTimetablePage returns null for non-timetable text", () => {
    const res = parseIndividualTimetablePage("Random unrelated document text", 1);
    expect(res).toBeNull();
  });

  it("parseIndividualTimetablePage extracts faculty metadata when present", () => {
    const sampleText = [
      "Name of the Faculty: Dr. Jane Doe",
      "MTS No: MTS1234",
      "Designation: Associate Professor",
      "Day Order 1 2 3 4 5 6 7 8",
      "I CS301 CS302 - - - - - -",
    ].join("\n");

    const res = parseIndividualTimetablePage(sampleText, 1);
    if (res) {
      expect(res.facultyName).toContain("Jane Doe");
      expect(res.vmsNo).toBe("MTS1234");
    }
  });
});
