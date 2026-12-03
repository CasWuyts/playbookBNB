import { ARROW_LABELS, ARROW_TYPES, CATEGORIES, CATEGORY_LABELS, LIMITS } from "./config.js";
import { renderCourt } from "./court.js";
import { createPlay, updatePlay, getPlay } from "./storage.js";

/**
 * Play editor (PB-005 + PB-006 + PB-007).
 *
 * Create/edit a play; drag players (mouse + touch); assign/place ball; drawing
 * tools (Move/Pass/Cut/Screen) + undo; multi-step plays with a numbered step
 * strip, add/duplicate/delete/reorder, step notes. Editor state is local until
 * Save; nothing is written on every drag. Reuses renderCourt.
 */

const DEFAULT_PLAYERS = Object.freeze([
  { id: "p1", label: "1", x: 50, y: 75 },
  { id: "p2", label: "2", x: 32, y: 60 },
  { id: "p3", label: "3", x: 68, y: 60 },
  { id: "p4", label: "4", x: 42, y: 42 },
  { id: "p5", label: "5", x: 58, y: 42 },
]);

const TOOLS = Object.freeze(["move", ...ARROW_TYPES]);
const TOOL_LABELS = Object.freeze({ move: "Move", ...ARROW_LABELS });
const UNDO_LIMIT = 30;
const SNAP_RADIUS = 3.5;
const MIN_ARROW_LEN = 1.5;

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function makeButton(label, className, onClick) { const b = makeElement("button", className, label); b.type = "button"; b.addEventListener("click", onClick); return b; }

function clamp(v, min = 0, max = 100) { return Math.min(max, Math.max(min, v)); }
function round1(v) { return Math.round(v * 10) / 10; }
function clonePlayers(players) { return (players ?? []).map((p) => ({ ...p })); }
function cloneArrows(arrows) { return (arrows ?? []).map((a) => ({ ...a, from: { ...a.from }, to: { ...a.to } })); }

function cloneStep(step, order) {
  return {
    order: order ?? step?.order ?? 1,
    players: clonePlayers(step?.players),
    ball: step?.ball ? { ...step.ball } : null,
    arrows: cloneArrows(step?.arrows),
    note: step?.note ?? "",
  };
}

function defaultStep() {
  const players = clonePlayers(DEFAULT_PLAYERS);
  return { order: 1, players, ball: { x: players[0].x, y: players[0].y, holderId: players[0].id }, arrows: [], note: "" };
}

function initialState(play) {
  const steps = (play?.steps?.length ? play.steps : [defaultStep()]).map((s, i) => cloneStep(s, i + 1));
  const first = steps[0];
  return {
    id: play?.id ?? null,
    title: play?.title ?? "",
    description: play?.description ?? "",
    category: play?.category ?? CATEGORIES[0],
    // current-step working fields
    players: clonePlayers(first.players),
    ball: first.ball ? { ...first.ball } : null,
    arrows: cloneArrows(first.arrows),
    note: first.note ?? "",
    // all steps (snapshots); currentStep index
    steps,
    currentStep: 0,
    tool: "move",
    selectedArrow: null,
    pendingTap: null,
    dirty: false,
  };
}

/**
 * Render the editor into `container`.
 * @param {Element} container
 * @param {object} opts
 * @param {?string} opts.playId
 * @param {() => void} opts.onSaved
 * @param {() => void} opts.onCancel
 */
export function renderEditor(container, { playId = null, onSaved, onCancel } = {}) {
  const existing = playId ? getPlay(playId) : null;
  if (playId && !existing) {
    container.replaceChildren(makeElement("h1", "view-title", "Play not found"), makeElement("p", "view-lede", "That play no longer exists."));
    return;
  }

  const state = initialState(existing);

  // bounded undo stack of editor snapshots (PB-006), per current step
  const undoStack = [];
  function pushUndo() { undoStack.push(capture(state)); if (undoStack.length > UNDO_LIMIT) undoStack.shift(); }
  function undo() { const prev = undoStack.pop(); if (!prev) return; restoreFrom(state, prev); markDirty(); render(); }

  const root = makeElement("div", "editor");
  container.replaceChildren(root);
  const form = makeElement("form", "editor-form"); form.noValidate = true;
  const heading = makeElement("h1", "view-title", state.id ? "Edit play" : "New play");

  const titleField = field("Title", `<input id="ed-title" class="field-input" name="title" type="text" required maxlength="${LIMITS.title}" />`);
  const titleInput = titleField.querySelector("#ed-title"); titleInput.value = state.title;
  const descField = field("Description", `<textarea id="ed-desc" class="field-input" name="description" maxlength="${LIMITS.description}" rows="3"></textarea>`);
  const descInput = descField.querySelector("#ed-desc"); descInput.value = state.description;
  const catField = field("Category", `<select id="ed-category" class="field-input" name="category">${CATEGORIES.map((c) => `<option value="${c}">${escapeHtml(CATEGORY_LABELS[c] ?? c)}</option>`).join("")}</select>`);
  const catInput = catField.querySelector("#ed-category"); catInput.value = state.category;

  const errorBox = makeElement("p", "field-error editor-error", ""); errorBox.setAttribute("role", "alert"); errorBox.hidden = true;

  const ballField = makeElement("div", "field editor-ball");
  const ballLabel = makeElement("label", "field-label", "Ball"); ballLabel.setAttribute("for", "ed-ball");
  const ballSelect = makeElement("select", "field-input"); ballSelect.id = "ed-ball";
  ballField.append(ballLabel, ballSelect, makeElement("p", "muted", "Assign to a player or place freely on the court."));

  // PB-006 toolbar + legend
  const toolbar = makeElement("div", "editor-toolbar"); toolbar.setAttribute("role", "toolbar"); toolbar.setAttribute("aria-label", "Drawing tools");
  const toolButtons = {};
  for (const tool of TOOLS) { const btn = makeElement("button", "tool", TOOL_LABELS[tool]); btn.type = "button"; btn.dataset.tool = tool; btn.setAttribute("aria-pressed", String(tool === state.tool)); btn.addEventListener("click", () => setTool(tool)); toolButtons[tool] = btn; toolbar.append(btn); }
  const undoBtn = makeButton("Undo", "btn btn--ghost", undo);
  const deleteBtn = makeButton("Delete arrow", "btn btn--ghost", deleteSelectedArrow);
  toolbar.append(undoBtn, deleteBtn);

  const legend = makeElement("ul", "arrow-legend"); legend.setAttribute("aria-label", "Arrow types");
  legend.append(legendItem("pass", "Pass — solid line"), legendItem("cut", "Cut — dashed line"), legendItem("screen", "Screen — line with T-bar"));

  // PB-007 step strip
  const stepStrip = makeElement("section", "step-strip"); stepStrip.setAttribute("aria-label", "Steps");
  const stepNoteField = field("Step note", `<input id="ed-note" class="field-input" name="note" type="text" maxlength="${LIMITS.note}" />`);
  const noteInput = stepNoteField.querySelector("#ed-note"); noteInput.value = state.note;
  noteInput.addEventListener("input", () => { state.note = noteInput.value; markDirty(); });

  const courtWrap = makeElement("div", "editor-court");
  const courtHost = makeElement("div", "court-host"); courtWrap.append(courtHost);

  const actions = makeElement("div", "view-actions editor-actions");
  const saveBtn = makeElement("button", "btn btn--primary", state.id ? "Save play" : "Create play"); saveBtn.type = "submit";
  const cancelBtn = makeElement("button", "btn btn--ghost", "Cancel"); cancelBtn.type = "button";
  actions.append(saveBtn, cancelBtn);

  form.append(heading, titleField, descField, catField, ballField, toolbar, legend, stepStrip, stepNoteField, courtWrap, errorBox, actions);
  root.append(form);

  // --- rendering ---
  function render() {
    renderCourt(courtHost, { players: state.players, ball: state.ball, arrows: state.arrows, readonly: false });
    const svg = courtHost.querySelector("svg");
    svg?.classList.toggle("is-dragging", Boolean(drag));
    svg?.classList.toggle("is-drawing", state.tool !== "move");
    (svg?.querySelectorAll(".court-arrow") ?? []).forEach((el, i) => { el.classList.toggle("is-selected", state.selectedArrow === i); el.setAttribute("tabindex", "0"); });
    syncBallSelect(); syncToolbar(); renderStepStrip();
    undoBtn.disabled = undoStack.length === 0;
    deleteBtn.disabled = state.selectedArrow == null;
    if (noteInput.value !== state.note) noteInput.value = state.note;
  }

  function syncToolbar() { for (const tool of TOOLS) toolButtons[tool].setAttribute("aria-pressed", String(tool === state.tool)); }

  function syncBallSelect() {
    ballSelect.replaceChildren(makeOption("", "Free (not held)"), ...state.players.map((p) => makeOption(p.id, `Held by ${p.label || p.id}`)));
    const holder = state.ball?.holderId;
    ballSelect.value = holder && state.players.some((p) => p.id === holder) ? holder : "";
  }
  function makeOption(value, label) { const o = makeElement("option"); o.value = value; o.textContent = label; return o; }

  function renderStepStrip() {
    commitCurrentStep(); // keep steps in sync for display
    const list = makeElement("ol", "step-strip__list");
    state.steps.forEach((step, i) => {
      const li = makeElement("li", `step-chip${i === state.currentStep ? " is-current" : ""}`);
      const selectBtn = makeElement("button", "step-chip__select", `Step ${i + 1}`);
      selectBtn.type = "button";
      selectBtn.setAttribute("aria-current", i === state.currentStep ? "step" : "false");
      selectBtn.setAttribute("aria-label", `Go to step ${i + 1}`);
      selectBtn.addEventListener("click", () => goToStep(i));
      li.append(selectBtn);
      list.append(li);
    });
    const controls = makeElement("div", "step-strip__controls");
    controls.append(
      makeButton("Add step", "btn btn--ghost", addStep),
      makeButton("Duplicate step", "btn btn--ghost", duplicateStep),
      makeButton("Move left", "btn btn--ghost", () => moveStep(-1)),
      makeButton("Move right", "btn btn--ghost", () => moveStep(1)),
      makeButton("Delete step", "btn btn--ghost", deleteStep)
    );
    stepStrip.replaceChildren(list, controls, makeElement("p", "muted step-strip__hint", `${state.steps.length} step${state.steps.length === 1 ? "" : "s"} · snapshots; duplicating copies players, ball and arrows.`));
    // move left/right disabled states
    const btns = controls.querySelectorAll("button");
    // btns order: add, dup, left, right, delete
    if (btns[2]) btns[2].disabled = state.currentStep <= 0;
    if (btns[3]) btns[3].disabled = state.currentStep >= state.steps.length - 1;
  }

  // --- PB-007 steps ---
  function commitCurrentStep() {
    state.steps[state.currentStep] = cloneStep({ players: state.players, ball: state.ball, arrows: state.arrows, note: state.note }, state.currentStep + 1);
  }
  function loadStep(i) {
    const s = state.steps[i];
    state.players = clonePlayers(s.players); state.ball = s.ball ? { ...s.ball } : null; state.arrows = cloneArrows(s.arrows); state.note = s.note ?? "";
    state.currentStep = i; state.selectedArrow = null; state.pendingTap = null; undoStack.length = 0;
    noteInput.value = state.note;
  }
  function goToStep(i) { commitCurrentStep(); loadStep(clamp(i, 0, state.steps.length - 1)); render(); }

  function addStep() {
    commitCurrentStep();
    const insert = cloneStep(state.steps[state.currentStep], state.steps.length + 1); // starts from previous frame
    state.steps.splice(state.currentStep + 1, 0, insert);
    renumberSteps();
    markDirty();
    goToStep(state.currentStep + 1);
  }
  function duplicateStep() {
    commitCurrentStep();
    const insert = cloneStep(state.steps[state.currentStep], state.steps.length + 1); // copies players, ball, arrows
    state.steps.splice(state.currentStep + 1, 0, insert);
    renumberSteps();
    markDirty();
    goToStep(state.currentStep + 1);
  }
  function deleteStep() {
    if (state.steps.length <= 1) { showError("A play cannot have zero steps; deleting the only step is blocked."); return; }
    commitCurrentStep();
    state.steps.splice(state.currentStep, 1);
    renumberSteps();
    markDirty();
    loadStep(clamp(state.currentStep, 0, state.steps.length - 1));
    render();
  }
  function moveStep(dir) {
    const from = state.currentStep;
    const to = from + dir;
    if (to < 0 || to >= state.steps.length) return;
    commitCurrentStep();
    const [moved] = state.steps.splice(from, 1);
    state.steps.splice(to, 0, moved);
    renumberSteps();
    markDirty();
    loadStep(to);
    render();
  }
  function renumberSteps() { state.steps.forEach((s, i) => { s.order = i + 1; }); }

  // --- PB-006 tool selection + arrow drawing + undo ---
  let drag = null;
  let drawStart = null;

  function setTool(tool) { state.tool = tool; state.selectedArrow = null; drawStart = null; state.pendingTap = null; render(); }

  function svgPoint(event) {
    const svg = courtHost.querySelector("svg"); if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint(); pt.x = event.clientX; pt.y = event.clientY;
    const ctm = svg.getScreenCTM(); if (!ctm) return { x: 0, y: 0 };
    const local = pt.matrixTransform(ctm.inverse()); return { x: clamp(local.x), y: clamp(local.y) };
  }
  function snap(point) {
    let best = null; let bestDist = SNAP_RADIUS;
    for (const p of state.players) { const d = Math.hypot(p.x - point.x, p.y - point.y); if (d <= bestDist) { best = { x: p.x, y: p.y }; bestDist = d; } }
    return best ?? { x: round1(point.x), y: round1(point.y) };
  }

  courtHost.addEventListener("pointerdown", (event) => {
    const target = event.target;
    const arrowEl = target.closest?.(".court-arrow");
    if (state.tool === "move" && arrowEl) { const idx = Number(arrowEl.getAttribute("data-arrow-index")); state.selectedArrow = Number.isInteger(idx) ? idx : null; render(); return; }
    if (state.tool === "move") {
      const playerEl = target.closest?.(".court-player"); const ballEl = target.closest?.(".court-ball");
      if (playerEl) drag = { kind: "player", id: playerEl.getAttribute("data-player-id") };
      else if (ballEl) drag = { kind: "ball", id: null };
      else { state.selectedArrow = null; render(); return; }
      event.preventDefault(); pushUndo(); try { courtHost.setPointerCapture(event.pointerId); } catch {} render();
    } else { event.preventDefault(); drawStart = snap(svgPoint(event)); try { courtHost.setPointerCapture(event.pointerId); } catch {} }
  });

  courtHost.addEventListener("pointermove", (event) => {
    if (state.tool !== "move" || !drag) return;
    event.preventDefault();
    const { x, y } = svgPoint(event);
    if (drag.kind === "player") { const p = state.players.find((pl) => pl.id === drag.id); if (p) { p.x = round1(x); p.y = round1(y); if (state.ball?.holderId === p.id) state.ball = { ...state.ball, x: p.x, y: p.y }; } }
    else if (drag.kind === "ball") { state.ball = { ...state.ball, x: round1(x), y: round1(y), holderId: null }; }
    markDirty(); render();
  });

  function endPointer(event) {
    try { courtHost.releasePointerCapture(event.pointerId); } catch {}
    if (state.tool === "move") { if (!drag) return; drag = null; render(); return; }
    if (!drawStart) return;
    const end = snap(svgPoint(event)); const start = drawStart; drawStart = null;
    const moved = Math.hypot(end.x - start.x, end.y - start.y);
    if (moved >= MIN_ARROW_LEN) createArrow(start, end);
    else if (state.pendingTap) { const s = state.pendingTap; state.pendingTap = null; if (Math.hypot(end.x - s.x, end.y - s.y) >= MIN_ARROW_LEN) createArrow(s, end); else render(); }
    else { state.pendingTap = start; render(); }
  }
  courtHost.addEventListener("pointerup", endPointer);
  courtHost.addEventListener("pointercancel", endPointer);
  courtHost.style.touchAction = "none";

  function createArrow(from, to) { pushUndo(); state.arrows.push({ type: state.tool, from, to }); state.selectedArrow = state.arrows.length - 1; markDirty(); render(); }

  function deleteSelectedArrow() {
    if (state.selectedArrow == null) return;
    const i = state.selectedArrow; if (i < 0 || i >= state.arrows.length) return;
    pushUndo(); state.arrows.splice(i, 1); state.selectedArrow = null; markDirty(); render();
  }

  root.tabIndex = -1;
  root.addEventListener("keydown", (event) => {
    const tag = (event.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return; // don't hijack text editing
    if (event.key === "Delete" || event.key === "Backspace") { if (state.selectedArrow != null) { event.preventDefault(); deleteSelectedArrow(); } }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) { event.preventDefault(); undo(); }
  });

  // ball assign
  ballSelect.addEventListener("change", () => {
    pushUndo(); markDirty();
    const holderId = ballSelect.value || null;
    if (holderId) { const p = state.players.find((x) => x.id === holderId); state.ball = { ...state.ball, holderId, x: p.x, y: p.y }; }
    else state.ball = { ...state.ball, holderId: null };
    render();
  });

  titleInput.addEventListener("input", () => { state.title = titleInput.value; markDirty(); });
  descInput.addEventListener("input", () => { state.description = descInput.value; markDirty(); });
  catInput.addEventListener("change", () => { state.category = catInput.value; markDirty(); });

  // --- save / cancel ---
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    commitCurrentStep();
    state.title = titleInput.value; state.description = descInput.value; state.category = catInput.value;
    const title = state.title.trim();
    if (!title) { showError("Title is required."); titleInput.focus(); return; }
    if (title.length > LIMITS.title) { showError(`Title is longer than ${LIMITS.title} characters.`); return; }
    if (state.description.length > LIMITS.description) { showError(`Description is longer than ${LIMITS.description} characters.`); return; }
    const steps = state.steps.map((s, i) => cloneStep(s, i + 1));
    if (steps.length === 0) { showError("A play needs at least one step."); return; }
    const payload = { title, description: state.description.trim(), category: state.category, steps };
    try { if (state.id) updatePlay(state.id, payload); else createPlay(payload); }
    catch (error) { showError(error?.message || "Could not save play."); return; }
    onSaved?.();
  });

  cancelBtn.addEventListener("click", () => { if (isDirty() && !confirm("Discard changes? Unsaved edits will be lost.")) return; onCancel?.(); });

  function showError(msg) { errorBox.textContent = msg; errorBox.hidden = false; }
  function markDirty() { state.dirty = true; }

  function isDirty() { return dirtySnapshot() !== originalSnapshot; }
  function dirtySnapshot() {
    commitCurrentStep();
    return JSON.stringify({ title: titleInput.value, description: descInput.value, category: catInput.value, steps: state.steps });
  }

  let originalSnapshot = "";
  render();
  originalSnapshot = dirtySnapshot();
}

// undo snapshot (current step + currentStep index)
function capture(state) {
  return JSON.stringify({ players: clonePlayers(state.players), ball: state.ball ? { ...state.ball } : null, arrows: cloneArrows(state.arrows), selectedArrow: state.selectedArrow, currentStep: state.currentStep });
}
function restoreFrom(state, snap) { const s = JSON.parse(snap); state.players = s.players; state.ball = s.ball; state.arrows = s.arrows; state.selectedArrow = s.selectedArrow; }

function legendItem(type, text) { const li = makeElement("li", `arrow-legend__item arrow-legend__item--${type}`); li.append(makeElement("span", `arrow-legend__swatch arrow-legend__swatch--${type}`), makeElement("span", null, text)); return li; }

function field(labelText, innerHtml) {
  const wrap = makeElement("div", "field"); const label = makeElement("label", "field-label", labelText);
  const idMatch = innerHtml.match(/id="([^"]+)"/); if (idMatch) label.setAttribute("for", idMatch[1]);
  wrap.append(label); const holder = document.createElement("div"); holder.innerHTML = innerHtml; while (holder.firstChild) wrap.append(holder.firstChild); return wrap;
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
