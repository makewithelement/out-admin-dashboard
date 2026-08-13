import { describe, expect, it } from "vitest";
import {
  averageMoodScore,
  isValidMoodRaw,
  moodDistribution,
  moodRawToScore,
} from "@/lib/admin/mood";
import {
  averageSceneryScore,
  extractRouteJsonScalars,
  isSoftDeleted,
} from "@/lib/admin/aggregates";
import {
  dayKeysBetween,
  last7DaysRange,
  todayRange,
} from "@/lib/admin/dates";

describe("mood aggregations", () => {
  it("maps valid mood_raw values and ignores invalid/null", () => {
    expect(moodRawToScore("Good")).toBe(4);
    expect(moodRawToScore("Great")).toBe(5);
    expect(moodRawToScore(null)).toBeNull();
    expect(moodRawToScore("")).toBeNull();
    expect(moodRawToScore("happy")).toBeNull();
    expect(isValidMoodRaw("Okay")).toBe(true);
  });

  it("averages only valid mood scores", () => {
    expect(
      averageMoodScore(["Good", null, "Rough", "invalid", "Great"]),
    ).toBeCloseTo((4 + 1 + 5) / 3);
    expect(averageMoodScore([null, ""])).toBeNull();
  });

  it("builds feeling distribution without free text", () => {
    const dist = moodDistribution(["Good", "Good", "Low", null, "note"]);
    expect(dist.Good).toBe(2);
    expect(dist.Low).toBe(1);
    expect(dist.Rough).toBe(0);
  });
});

describe("scenery and soft-delete", () => {
  it("ignores null scenery scores but keeps zero", () => {
    expect(averageSceneryScore([80, null, 60])).toBeCloseTo(70);
    expect(averageSceneryScore([0, 100])).toBeCloseTo(50);
    expect(averageSceneryScore([null, undefined])).toBeNull();
  });

  it("detects soft-deleted routes", () => {
    expect(isSoftDeleted(null)).toBe(false);
    expect(isSoftDeleted(undefined)).toBe(false);
    expect(isSoftDeleted("")).toBe(false);
    expect(isSoftDeleted("2026-08-01T12:00:00Z")).toBe(true);
  });

  it("extracts route scalars without needing GPS fields", () => {
    const scalars = extractRouteJsonScalars({
      distanceMeters: 4200,
      sceneryScore: 88,
      greenPercentage: 72,
      polyline: [{ lat: 1, lng: 2 }],
      steps: [{ instruction: "secret" }],
    });
    expect(scalars).toEqual({
      distanceMeters: 4200,
      sceneryScore: 88,
      greenPercentage: 72,
    });
  });
});

describe("timezone windows", () => {
  it("builds a 7-day key range", () => {
    const now = new Date("2026-08-03T15:00:00Z");
    const { start, end } = last7DaysRange(now, "Europe/Berlin");
    const keys = dayKeysBetween(start, end, "Europe/Berlin");
    expect(keys).toHaveLength(7);
    expect(keys[keys.length - 1]).toBe("2026-08-03");
  });

  it("today range is one calendar day", () => {
    const now = new Date("2026-08-03T22:30:00Z"); // still Aug 4 morning? 22:30 UTC = 00:30 Aug 4 Berlin (CEST)
    const { start, end } = todayRange(now, "Europe/Berlin");
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });
});
