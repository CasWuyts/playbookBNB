export const APP_NAME = "PlaybookBNB";
export const APP_VERSION = "0.1.0";

/** Soft coach gate PIN (PB-003). Client-side only; not real security. */
export const COACH_PIN = "1234";

/** Versioned localStorage key. Bump the version for breaking model changes. */
export const STORAGE_KEY = "playbookbnb.plays.v1";
export const STORAGE_VERSION = 1;

/** Static seed data, fetched on first run. */
export const SEED_URL = "data/seed-plays.json";

export const CATEGORIES = Object.freeze(["offense", "defense", "inbound", "set"]);

export const CATEGORY_LABELS = Object.freeze({
  offense: "Offense",
  defense: "Defense",
  inbound: "Inbound",
  set: "Set play",
});

export const ARROW_TYPES = Object.freeze(["pass", "cut", "screen"]);

export const ARROW_LABELS = Object.freeze({
  pass: "Pass",
  cut: "Cut",
  screen: "Screen",
});

export const LIMITS = Object.freeze({
  title: 80,
  description: 500,
  note: 500,
});

/** Court coordinates are normalized to this range. */
export const COURT_MIN = 0;
export const COURT_MAX = 100;
