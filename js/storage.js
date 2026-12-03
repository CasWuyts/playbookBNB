import {
  ARROW_TYPES,
  CATEGORIES,
  COURT_MAX,
  COURT_MIN,
  LIMITS,
  SEED_URL,
  STORAGE_KEY,
  STORAGE_VERSION,
} from "./config.js";

/**
 * Local-first play storage.
 *
 * All play data lives in localStorage under STORAGE_KEY. On first run the
 * static seed file is loaded so the app is never empty. The module keeps an
 * in-memory copy and notifies subscribers after every write.
 */

export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = "ValidationError";
    this.details = details;
  }
}

const state = {
  plays: [],
  ready: false,
  /** "storage" | "seed" | "empty" */
  source: "empty",
};

const listeners = new Set();
let initPromise = null;

const clone = (value) =>
  typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `play-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function isIsoDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function clampCoord(value) {
  return Math.min(COURT_MAX, Math.max(COURT_MIN, value));
}

function readNumber(value, field, errors) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${field} must be a number.`);
    return COURT_MIN;
  }
  return clampCoord(value);
}

function readText(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeStep(rawStep, stepIndex, errors) {
  if (!rawStep || typeof rawStep !== "object") {
    errors.push(`Step ${stepIndex + 1} is not an object.`);
    return null;
  }

  const playersRaw = Array.isArray(rawStep.players) ? rawStep.players : [];
  const players = playersRaw.map((rawPlayer, playerIndex) => {
    const label = `Step ${stepIndex + 1} player ${playerIndex + 1}`;
    if (!rawPlayer || typeof rawPlayer !== "object") {
      errors.push(`${label} is not an object.`);
      return null;
    }
    return {
      id: readText(rawPlayer.id).trim() || `p${playerIndex + 1}`,
      label: (readText(rawPlayer.label, String(playerIndex + 1)).trim() || String(playerIndex + 1)).slice(0, 4),
      x: readNumber(rawPlayer.x, `${label} x`, errors),
      y: readNumber(rawPlayer.y, `${label} y`, errors),
    };
  });

  const ballRaw = rawStep.ball;
  let ball = null;
  if (ballRaw != null) {
    if (typeof ballRaw !== "object") {
      errors.push(`Step ${stepIndex + 1} ball is invalid.`);
    } else {
      ball = {
        x: readNumber(ballRaw.x, `Step ${stepIndex + 1} ball x`, errors),
        y: readNumber(ballRaw.y, `Step ${stepIndex + 1} ball y`, errors),
        holderId: readText(ballRaw.holderId).trim() || null,
      };
    }
  }

  const arrowsRaw = Array.isArray(rawStep.arrows) ? rawStep.arrows : [];
  const arrows = arrowsRaw.map((rawArrow, arrowIndex) => {
    const label = `Step ${stepIndex + 1} arrow ${arrowIndex + 1}`;
    if (!rawArrow || typeof rawArrow !== "object" || !rawArrow.from || !rawArrow.to) {
      errors.push(`${label} needs a start and end point.`);
      return null;
    }
    if (!ARROW_TYPES.includes(rawArrow.type)) {
      errors.push(`${label} has an unknown type "${rawArrow.type}".`);
      return null;
    }
    return {
      type: rawArrow.type,
      from: {
        x: readNumber(rawArrow.from.x, `${label} start x`, errors),
        y: readNumber(rawArrow.from.y, `${label} start y`, errors),
      },
      to: {
        x: readNumber(rawArrow.to.x, `${label} end x`, errors),
        y: readNumber(rawArrow.to.y, `${label} end y`, errors),
      },
    };
  });

  const note = readText(rawStep.note).trim();
  if (note.length > LIMITS.note) {
    errors.push(`Step ${stepIndex + 1} note is longer than ${LIMITS.note} characters.`);
  }

  return {
    order: stepIndex + 1,
    players: players.filter(Boolean),
    ball,
    arrows: arrows.filter(Boolean),
    note,
  };
}

/**
 * Turn arbitrary input into a valid play, throwing ValidationError when it
 * cannot be repaired. Missing IDs and timestamps are generated.
 */
function normalizePlay(raw) {
  const errors = [];

  if (!raw || typeof raw !== "object") {
    throw new ValidationError("A play must be an object.");
  }

  const title = readText(raw.title).trim();
  if (!title) errors.push("Title is required.");
  if (title.length > LIMITS.title) {
    errors.push(`Title is longer than ${LIMITS.title} characters.`);
  }

  const description = readText(raw.description).trim();
  if (description.length > LIMITS.description) {
    errors.push(`Description is longer than ${LIMITS.description} characters.`);
  }

  if (!CATEGORIES.includes(raw.category)) {
    errors.push(`Category must be one of: ${CATEGORIES.join(", ")}.`);
  }

  if (!Array.isArray(raw.steps) || raw.steps.length === 0) {
    errors.push("A play needs at least one step.");
  }

  const steps = Array.isArray(raw.steps)
    ? raw.steps.map((step, index) => normalizeStep(step, index, errors)).filter(Boolean)
    : [];

  if (errors.length > 0) {
    throw new ValidationError("Play data is invalid.", errors);
  }

  const createdAt = isIsoDate(raw.createdAt) ? raw.createdAt : nowIso();
  const updatedAt = isIsoDate(raw.updatedAt) ? raw.updatedAt : createdAt;

  return {
    id: readText(raw.id).trim() || newId(),
    title,
    description,
    category: raw.category,
    steps,
    createdAt,
    updatedAt,
  };
}

/** Shape-check without storing anything. */
export function validatePlay(raw) {
  try {
    normalizePlay(clone(raw));
    return { valid: true, errors: [] };
  } catch (error) {
    return {
      valid: false,
      errors: error instanceof ValidationError ? error.details : [error.message],
    };
  }
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, plays: state.plays })
    );
    return true;
  } catch (error) {
    console.warn("[PlaybookBNB] Could not save plays to localStorage:", error);
    return false;
  }
}

function snapshot() {
  return { plays: clone(state.plays), ready: state.ready, source: state.source };
}

function notify() {
  const current = snapshot();
  for (const listener of listeners) {
    try {
      listener(current);
    } catch (error) {
      console.error("[PlaybookBNB] Storage subscriber failed:", error);
    }
  }
}

function loadFromStorage() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.warn("[PlaybookBNB] localStorage is unavailable:", error);
    return false;
  }

  if (raw == null) return false;

  try {
    const parsed = JSON.parse(raw);
    const plays = Array.isArray(parsed) ? parsed : parsed?.plays;
    if (!Array.isArray(plays)) throw new Error("Missing plays array.");
    state.plays = plays.map((play) => normalizePlay(play));
    state.source = "storage";
    return true;
  } catch (error) {
    console.warn("[PlaybookBNB] Saved plays were corrupt; falling back to seed data.", error);
    return false;
  }
}

async function fetchSeed() {
  const response = await fetch(SEED_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Seed request failed with status ${response.status}.`);
  }
  const data = await response.json();
  const plays = Array.isArray(data) ? data : data?.plays;
  if (!Array.isArray(plays) || plays.length === 0) {
    throw new Error("Seed file does not contain any plays.");
  }
  return plays.map((play) => normalizePlay(play));
}

async function loadSeed(source) {
  const plays = await fetchSeed();
  state.plays = plays;
  state.source = source;
  persist();
  return plays;
}

/**
 * Load saved plays, or seed them on first run. Safe to call more than once.
 * A failed seed fetch leaves storage untouched so the next visit retries.
 */
export function initStorage() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!loadFromStorage()) {
      try {
        await loadSeed("seed");
      } catch (error) {
        console.warn("[PlaybookBNB] Could not load seed plays:", error);
        state.plays = [];
        state.source = "empty";
      }
    }
    state.ready = true;
    notify();
    return snapshot();
  })();

  return initPromise;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPlays() {
  return clone(state.plays);
}

export function getPlay(id) {
  const play = state.plays.find((candidate) => candidate.id === id);
  return play ? clone(play) : null;
}

export function getStorageInfo() {
  return { ready: state.ready, source: state.source, count: state.plays.length };
}

export function createPlay(input = {}) {
  const play = normalizePlay({
    ...input,
    id: newId(),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
  state.plays.unshift(play);
  persist();
  notify();
  return clone(play);
}

export function updatePlay(id, patch = {}) {
  const index = state.plays.findIndex((play) => play.id === id);
  if (index === -1) return null;

  const existing = state.plays[index];
  const play = normalizePlay({
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: nowIso(),
  });

  state.plays[index] = play;
  persist();
  notify();
  return clone(play);
}

export function deletePlay(id) {
  const index = state.plays.findIndex((play) => play.id === id);
  if (index === -1) return false;

  state.plays.splice(index, 1);
  persist();
  notify();
  return true;
}

export function duplicatePlay(id) {
  const index = state.plays.findIndex((play) => play.id === id);
  if (index === -1) return null;

  const source = state.plays[index];
  const suffix = " (copy)";
  const title = `${source.title.slice(0, LIMITS.title - suffix.length)}${suffix}`;
  const timestamp = nowIso();

  const copy = normalizePlay({
    ...clone(source),
    id: newId(),
    title,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  state.plays.splice(index + 1, 0, copy);
  persist();
  notify();
  return clone(copy);
}

/** Ready-to-save envelope used by the export button. */
export function exportPlays() {
  return {
    version: STORAGE_VERSION,
    exportedAt: nowIso(),
    plays: clone(state.plays),
  };
}

/**
 * Import an export envelope (or a bare array). Validates everything first;
 * a single invalid play aborts the import without touching existing data.
 */
export function importPlays(input) {
  let data = input;

  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      throw new ValidationError("Import file is not valid JSON.");
    }
  }

  const rawPlays = Array.isArray(data) ? data : data?.plays;
  if (!Array.isArray(rawPlays) || rawPlays.length === 0) {
    throw new ValidationError("Import file does not contain any plays.");
  }

  const normalized = [];
  const problems = [];

  rawPlays.forEach((raw, index) => {
    try {
      normalized.push(normalizePlay(raw));
    } catch (error) {
      const label = raw?.title ? `"${raw.title}"` : `play ${index + 1}`;
      const details =
        error instanceof ValidationError ? error.details : [error.message];
      problems.push(`${label}: ${details.join(" ")}`);
    }
  });

  if (problems.length > 0) {
    throw new ValidationError(
      "Import failed — no plays were changed.",
      problems
    );
  }

  const existingIds = new Set(state.plays.map((play) => play.id));
  let imported = 0;
  let renamed = 0;

  for (const play of normalized) {
    const candidate = existingIds.has(play.id) ? { ...play, id: newId() } : play;
    if (candidate.id !== play.id) renamed += 1;
    existingIds.add(candidate.id);
    state.plays.push(candidate);
    imported += 1;
  }

  persist();
  notify();
  return { imported, renamed };
}

/** Replace all plays with the sample seed file. */
export async function resetToSeed() {
  const plays = await loadSeed("seed");
  notify();
  return clone(plays);
}
