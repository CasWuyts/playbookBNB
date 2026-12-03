import { CATEGORIES, CATEGORY_LABELS, LIMITS } from "./config.js";
import { renderCourt } from "./court.js";
import { createPlay, updatePlay, getPlay } from "./storage.js";

/**
 * Play editor (PB-005).
 *
 * Create a play, drag players (mouse + touch), assign/place the ball, edit
 * details, save. Editor state is local until Save; nothing is written on
 * every drag. Reuses renderCourt; drag handled with Pointer Events.
 */

const DEFAULT_PLAYERS = Object.freeze([
  { id: "p1", label: "1", x: 50, y: 75 },
  { id: "p2", label: "2", x: 32, y: 60 },
  { id: "p3", label: "3", x: 68, y: 60 },
  { id: "p4", label: "4", x: 42, y: 42 },
  { id: "p5", label: "5", x: 58, y: 42 },
]);

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function clamp(v, min = 0, max = 100) {
  return Math.min(max, Math.max(min, v));
}

function clonePlayers(players) {
  return (players ?? []).map((p) => ({ ...p }));
}

function emptyStep(players, ball) {
  return { order: 1, players, ball, arrows: [], note: "" };
}

/** Build initial editor state for a new or existing play. */
function initialState(play) {
  const step = play?.steps?.[0];
  const players = clonePlayers(step?.players?.length ? step.players : DEFAULT_PLAYERS);
  const ball =
    step?.ball != null
      ? { ...step.ball }
      : { x: players[0].x, y: players[0].y, holderId: players[0].id };
  return {
    id: play?.id ?? null,
    title: play?.title ?? "",
    description: play?.description ?? "",
    category: play?.category ?? CATEGORIES[0],
    players,
    ball,
    arrows: (step?.arrows ?? []).map((a) => ({ ...a, from: { ...a.from }, to: { ...a.to } })),
    note: step?.note ?? "",
    extraSteps: (play?.steps ?? []).slice(1).map((s) => ({ ...s })), // preserve until PB-007
    dirty: false,
  };
}

/**
 * Render the editor into `container`.
 * @param {Element} container
 * @param {object} opts
 * @param {?string} opts.playId edit existing play, or null for new
 * @param {() => void} opts.onSaved called after save
 * @param {() => void} opts.onCancel called after cancel (dirty confirm handled here)
 */
export function renderEditor(container, { playId = null, onSaved, onCancel } = {}) {
  const existing = playId ? getPlay(playId) : null;
  if (playId && !existing) {
    container.replaceChildren(
      makeElement("h1", "view-title", "Play not found"),
      makeElement("p", "view-lede", "That play no longer exists.")
    );
    return;
  }

  const state = initialState(existing);
  const originalSnapshot = snapshot(state);

  const root = makeElement("div", "editor");
  container.replaceChildren(root);

  // --- structure ---
  const form = makeElement("form", "editor-form");
  form.noValidate = true;

  const heading = makeElement("h1", "view-title", state.id ? "Edit play" : "New play");

  const titleField = field("Title", `
    <input id="ed-title" class="field-input" name="title" type="text" required maxlength="${LIMITS.title}" />
  `);
  const titleInput = titleField.querySelector("#ed-title");
  titleInput.value = state.title;

  const descField = field("Description", `
    <textarea id="ed-desc" class="field-input" name="description" maxlength="${LIMITS.description}" rows="3"></textarea>
  `);
  const descInput = descField.querySelector("#ed-desc");
  descInput.value = state.description;

  const catField = field("Category", `
    <select id="ed-category" class="field-input" name="category">
      ${CATEGORIES.map((c) => `<option value="${c}">${escapeHtml(CATEGORY_LABELS[c] ?? c)}</option>`).join("")}
    </select>
  `);
  const catInput = catField.querySelector("#ed-category");
  catInput.value = state.category;

  const errorBox = makeElement("p", "field-error editor-error", "");
  errorBox.setAttribute("role", "alert");
  errorBox.hidden = true;

  // ball assignment
  const ballField = makeElement("div", "field editor-ball");
  const ballLabel = makeElement("label", "field-label", "Ball");
  ballLabel.setAttribute("for", "ed-ball");
  const ballSelect = makeElement("select", "field-input");
  ballSelect.id = "ed-ball";
  ballField.append(ballLabel, ballSelect, makeElement("p", "muted", "Assign to a player or place freely on the court."));

  // court
  const courtWrap = makeElement("div", "editor-court");
  const courtHost = makeElement("div", "court-host");
  courtWrap.append(courtHost);

  // actions
  const actions = makeElement("div", "view-actions editor-actions");
  const saveBtn = makeElement("button", "btn btn--primary", state.id ? "Save play" : "Create play");
  saveBtn.type = "submit";
  const cancelBtn = makeElement("button", "btn btn--ghost", "Cancel");
  cancelBtn.type = "button";
  actions.append(saveBtn, cancelBtn);

  form.append(heading, titleField, descField, catField, ballField, courtWrap, errorBox, actions);
  root.append(form);

  // --- rendering ---
  function render() {
    renderCourt(courtHost, {
      players: state.players,
      ball: state.ball,
      arrows: state.arrows,
      readonly: false,
    });
    syncBallSelect();
    const svg = courtHost.querySelector("svg");
    svg?.classList.toggle("is-dragging", Boolean(drag));
  }

  function syncBallSelect() {
    const prev = ballSelect.value;
    ballSelect.replaceChildren(
      makeOption("", "Free (not held)"),
      ...state.players.map((p) => makeOption(p.id, `Held by ${p.label || p.id}`))
    );
    const holder = state.ball?.holderId;
    ballSelect.value = holder && state.players.some((p) => p.id === holder) ? holder : "";
    if (prev && !ballSelect.value && prev === holder) ballSelect.value = prev;
  }

  function makeOption(value, label) {
    const o = makeElement("option");
    o.value = value;
    o.textContent = label;
    return o;
  }

  ballSelect.addEventListener("change", () => {
    markDirty();
    const holderId = ballSelect.value || null;
    if (holderId) {
      const p = state.players.find((x) => x.id === holderId);
      state.ball = { ...state.ball, holderId, x: p.x, y: p.y };
    } else {
      state.ball = { ...state.ball, holderId: null };
    }
    render();
  });

  // sync form fields -> state
  titleInput.addEventListener("input", () => { state.title = titleInput.value; markDirty(); });
  descInput.addEventListener("input", () => { state.description = descInput.value; markDirty(); });
  catInput.addEventListener("change", () => { state.category = catInput.value; markDirty(); });

  // --- dragging (Pointer Events; mouse + touch) ---
  let drag = null; // { kind: 'player'|'ball', id }

  function svgPoint(event) {
    const svg = courtHost.querySelector("svg");
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const local = pt.matrixTransform(ctm.inverse());
    return { x: clamp(local.x), y: clamp(local.y) };
  }

  courtHost.addEventListener("pointerdown", (event) => {
    const playerEl = event.target.closest?.(".court-player");
    const ballEl = event.target.closest?.(".court-ball");
    if (playerEl) {
      drag = { kind: "player", id: playerEl.getAttribute("data-player-id") };
    } else if (ballEl) {
      drag = { kind: "ball", id: null };
    } else {
      return;
    }
    event.preventDefault();
    try { courtHost.setPointerCapture(event.pointerId); } catch {}
    render();
  });

  courtHost.addEventListener("pointermove", (event) => {
    if (!drag) return;
    event.preventDefault();
    const { x, y } = svgPoint(event);
    if (drag.kind === "player") {
      const p = state.players.find((pl) => pl.id === drag.id);
      if (p) {
        p.x = round1(x);
        p.y = round1(y);
        // ball follows a held player
        if (state.ball?.holderId === p.id) state.ball = { ...state.ball, x: p.x, y: p.y };
      }
    } else if (drag.kind === "ball") {
      state.ball = { ...state.ball, x: round1(x), y: round1(y), holderId: null };
      ballSelect.value = "";
    }
    markDirty();
    render();
  });

  function endDrag(event) {
    if (!drag) return;
    drag = null;
    try { courtHost.releasePointerCapture(event.pointerId); } catch {}
    render();
  }
  courtHost.addEventListener("pointerup", endDrag);
  courtHost.addEventListener("pointercancel", endDrag);

  // prevent page scroll while dragging on touch
  courtHost.style.touchAction = "none";

  // --- save / cancel ---
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    state.title = titleInput.value;
    state.description = descInput.value;
    state.category = catInput.value;

    const title = state.title.trim();
    if (!title) {
      showError("Title is required.");
      titleInput.focus();
      return;
    }
    if (title.length > LIMITS.title) { showError(`Title is longer than ${LIMITS.title} characters.`); return; }
    if (state.description.length > LIMITS.description) { showError(`Description is longer than ${LIMITS.description} characters.`); return; }

    const step = {
      ...emptyStep(clonePlayers(state.players), { ...state.ball }),
      arrows: state.arrows.map((a) => ({ ...a, from: { ...a.from }, to: { ...a.to } })),
      note: state.note,
    };
    const steps = [step, ...(state.extraSteps ?? [])].map((s, i) => ({ ...s, order: i + 1 }));
    const payload = { title, description: state.description.trim(), category: state.category, steps };

    try {
      if (state.id) updatePlay(state.id, payload);
      else createPlay(payload);
    } catch (error) {
      showError(error?.message || "Could not save play.");
      return;
    }
    onSaved?.();
  });

  cancelBtn.addEventListener("click", () => {
    if (isDirty() && !confirm("Discard changes? Unsaved edits will be lost.")) return;
    onCancel?.();
  });

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function markDirty() { state.dirty = true; }

  function snapshot(s) {
    return JSON.stringify({
      title: s.title, description: s.description, category: s.category,
      players: s.players, ball: s.ball, arrows: s.arrows,
    });
  }

  function isDirty() {
    const current = JSON.stringify({
      title: titleInput.value, description: descInput.value, category: catInput.value,
      players: state.players, ball: state.ball, arrows: state.arrows,
    });
    return current !== originalSnapshot;
  }

  render();
}

function field(labelText, innerHtml) {
  const wrap = makeElement("div", "field");
  const label = makeElement("label", "field-label", labelText);
  const idMatch = innerHtml.match(/id="([^"]+)"/);
  if (idMatch) label.setAttribute("for", idMatch[1]);
  wrap.innerHTML = "";
  wrap.append(label);
  const holder = document.createElement("div");
  holder.innerHTML = innerHtml;
  while (holder.firstChild) wrap.append(holder.firstChild);
  return wrap;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function round1(v) { return Math.round(v * 10) / 10; }
