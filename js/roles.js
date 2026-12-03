import { COACH_PIN } from "./config.js";

/**
 * Role selection + coach gate (PB-003).
 *
 * This is a soft, client-side gate only. The PIN lives in frontend code and
 * the role lives in sessionStorage; neither is real security. Coach-only
 * actions and views are enforced through the shared guard functions below so
 * callers never re-implement the check.
 */

export const ROLES = Object.freeze({ coach: "coach", player: "player" });

/** sessionStorage key; survives refresh, resets when the tab closes. */
export const ROLE_STORAGE_KEY = "playbookbnb.role";

/** Actions only a coach may perform. */
export const COACH_ONLY_ACTIONS = Object.freeze([
  "create",
  "edit",
  "duplicate",
  "delete",
]);

/** Routes (hash paths) that require coach mode. */
export const COACH_ONLY_ROUTES = Object.freeze(["/coach", "/edit", "/new", "/dashboard"]);

export const SOFT_GATE_NOTICE =
  "Soft gate only — this is a client-side convenience, not real security.";

let memoryRole = null; // fallback when sessionStorage is unavailable

function storage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function getRole() {
  const store = storage();
  try {
    const value = store ? store.getItem(ROLE_STORAGE_KEY) : memoryRole;
    return value === ROLES.coach || value === ROLES.player ? value : null;
  } catch {
    return memoryRole;
  }
}

export function setRole(role) {
  if (role !== ROLES.coach && role !== ROLES.player) return false;
  const store = storage();
  try {
    if (store) store.setItem(ROLE_STORAGE_KEY, role);
    memoryRole = role;
    return true;
  } catch {
    memoryRole = role;
    return true;
  }
}

export function clearRole() {
  const store = storage();
  try {
    if (store) store.removeItem(ROLE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  memoryRole = null;
}

export function hasChosenRole() {
  return getRole() !== null;
}

export function isCoach() {
  return getRole() === ROLES.coach;
}

export function isPlayer() {
  return getRole() === ROLES.player;
}

// ---- Coach gate -----------------------------------------------------------

export function verifyCoachPin(pin) {
  return typeof pin === "string" && pin === COACH_PIN;
}

/** Unlock coach mode if the PIN matches. Returns true on success. */
export function unlockCoach(pin) {
  if (!verifyCoachPin(pin)) return false;
  setRole(ROLES.coach);
  return true;
}

/** Return to the role picker. */
export function exitCoachMode() {
  clearRole();
}

// ---- Shared guards --------------------------------------------------------

export function isCoachOnlyAction(action) {
  return COACH_ONLY_ACTIONS.includes(action);
}

/** True if the current role may perform `action`. */
export function can(action) {
  if (isCoachOnlyAction(action)) return isCoach();
  return true;
}

export function isCoachOnlyRoute(route) {
  const path = normalizeRoute(route);
  return COACH_ONLY_ROUTES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

export function normalizeRoute(route) {
  let path = String(route ?? "").replace(/^#/, "");
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path || "/";
}

/**
 * Shared route guard. Returns true when the current role may open `route`.
 * Coach-only routes are blocked for players and for anyone without a role.
 */
export function canAccess(route) {
  if (!isCoachOnlyRoute(route)) return true;
  return isCoach();
}

/** Where a blocked route should send the user. */
export function redirectFor(route) {
  return isPlayer() ? "/player" : "/";
}
