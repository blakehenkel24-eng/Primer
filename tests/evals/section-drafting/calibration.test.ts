import { describe, expect, it } from "vitest";
import { evaluateFounderCalibration } from "./calibration";

describe("evaluateFounderCalibration", () => {
  it("marks scores trusted when founder disagreement is within the 20 percent threshold", () => {
    const calibration = evaluateFounderCalibration({
      samples: [
        { fixture: "hvac-services-us", sectionNumber: 1, judgeOverall: "pass", founderOverall: "pass" },
        { fixture: "hvac-services-us", sectionNumber: 2, judgeOverall: "pass", founderOverall: "pass" },
        { fixture: "hvac-services-us", sectionNumber: 3, judgeOverall: "fail", founderOverall: "fail" },
        { fixture: "hvac-services-us", sectionNumber: 4, judgeOverall: "pass", founderOverall: "pass" },
        { fixture: "hvac-services-us", sectionNumber: 5, judgeOverall: "pass", founderOverall: "fail" },
      ],
    });

    expect(calibration.trusted).toBe(true);
    expect(calibration.disagreementRate).toBe(0.2);
    expect(calibration.disagreements).toHaveLength(1);
  });

  it("marks scores untrusted when founder disagreement exceeds 20 percent", () => {
    const calibration = evaluateFounderCalibration({
      samples: [
        { fixture: "hvac-services-us", sectionNumber: 1, judgeOverall: "pass", founderOverall: "fail" },
        { fixture: "hvac-services-us", sectionNumber: 2, judgeOverall: "pass", founderOverall: "fail" },
        { fixture: "hvac-services-us", sectionNumber: 3, judgeOverall: "fail", founderOverall: "fail" },
        { fixture: "hvac-services-us", sectionNumber: 4, judgeOverall: "pass", founderOverall: "pass" },
        { fixture: "hvac-services-us", sectionNumber: 5, judgeOverall: "pass", founderOverall: "pass" },
      ],
    });

    expect(calibration.trusted).toBe(false);
    expect(calibration.disagreementRate).toBe(0.4);
    expect(calibration.summary).toContain("not founder-calibrated");
  });
});
