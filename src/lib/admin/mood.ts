/**
 * Walk feeling encoding (iOS Mood raw values stored in walk_activities.mood_raw).
 *
 * Valid values → numeric score (1–5):
 *   Rough = 1, Low = 2, Okay = 3, Good = 4, Great = 5
 *
 * Invalid / null / empty → ignored in averages and distributions.
 */

export const VALID_MOOD_RAW = [
  "Rough",
  "Low",
  "Okay",
  "Good",
  "Great",
] as const;

export type MoodRaw = (typeof VALID_MOOD_RAW)[number];

export const MOOD_SCORE: Record<MoodRaw, number> = {
  Rough: 1,
  Low: 2,
  Okay: 3,
  Good: 4,
  Great: 5,
};

export const MOOD_LABEL_DE: Record<MoodRaw, string> = {
  Rough: "Nicht gut",
  Low: "Eher unruhig",
  Okay: "Neutral",
  Good: "Gut",
  Great: "Sehr gut",
};

export function isValidMoodRaw(value: string | null | undefined): value is MoodRaw {
  return (
    typeof value === "string" &&
    (VALID_MOOD_RAW as readonly string[]).includes(value)
  );
}

export function moodRawToScore(value: string | null | undefined): number | null {
  if (!isValidMoodRaw(value)) return null;
  return MOOD_SCORE[value];
}

/** Arithmetic mean of valid mood scores; null when none. */
export function averageMoodScore(
  values: Array<string | null | undefined>,
): number | null {
  const scores = values
    .map(moodRawToScore)
    .filter((n): n is number => n !== null);
  if (scores.length === 0) return null;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

export function moodDistribution(
  values: Array<string | null | undefined>,
): Record<MoodRaw, number> {
  const dist: Record<MoodRaw, number> = {
    Rough: 0,
    Low: 0,
    Okay: 0,
    Good: 0,
    Great: 0,
  };
  for (const v of values) {
    if (isValidMoodRaw(v)) dist[v] += 1;
  }
  return dist;
}
