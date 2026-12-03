import { APP_NAME, APP_VERSION, CATEGORY_LABELS } from "./config.js";
import {
  getPlays,
  getStorageInfo,
  initStorage,
  subscribe,
} from "./storage.js";
import { renderEditor } from "./editor.js";
import { renderPlayDetail } from "./playback.js";
import {
  ROLES,
  SOFT_GATE_NOTICE,
  can,
  canAccess,
  clearRole,
  exitCoachMode,
  hasChosenRole,
  isCoach,
  isPlayer,
  normalizeRoute,
  redirectFor,
  setRole,
  unlockCoach,
} from "./roles.js";

const viewEl = document.getElementById("view");
const statusEl = document.getElementById("app-status");

let coachPinVisible = false;

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function makeButton(label, className, onClick, { type = "button", disabled = false } = {}) {
  const button = makeElement("button", className, label);
  button.type = type;
  button.disabled = disabled;
  if (onClick) button.addEventListener("click", onClick);
  return button;
}

function describeSource(source) {
  if (source === "seed") return "Sample plays seeded";
  if (source === "storage") return "Loaded from this browser";
  return "No plays yet";
}

function renderPlayPreview(play) {
  const item = makeElement("li", "play-preview");
  const title = makeElement("span", "play-preview__title", play.title);
  const meta = makeElement(
    "span",
    "play-preview__meta",
    `${CATEGORY_LABELS[play.category] ?? play.category} · ${play.steps.length} ${
      play.steps.length === 1 ? "step" : "steps"
    }`
  );
  item.append(title, meta);
  return item;
}

// ---- Routing --------------------------------------------------------------

function readRoute() {
  return normalizeRoute(globalThis.location?.hash ?? "/");
}

function navigate(route) {
  const target = normalizeRoute(route);
  if (globalThis.location) {
    if (readRoute() === target) {
      render();
    } else {
      globalThis.location.hash = target; // hashchange triggers render()
    }
  } else {
    render();
  }
}

// ---- Shared playbook content ----------------------------------------------

function renderPlaybookSummary() {
  const { source } = getStorageInfo();
  const plays = getPlays();
  const fragment = document.createDocumentFragment();

  const stats = makeElement("dl", "stat-grid");
  const statEntries = [
    [String(plays.length), plays.length === 1 ? "play stored" : "plays stored"],
    [describeSource(source), "storage status"],
    ["localStorage", "data source"],
  ];
  for (const [value, label] of statEntries) {
    const stat = makeElement("div", "stat");
    stat.append(
      makeElement("dt", "stat__value", value),
      makeElement("dd", "stat__label", label)
    );
    stats.append(stat);
  }

  const section = makeElement("section", "preview-section");
  section.append(makeElement("h2", "section-title", "Loaded plays"));
  if (plays.length === 0) {
    section.append(
      makeElement("p", "empty-state", "No plays found yet.")
    );
  } else {
    const list = makeElement("ul", "play-preview-list");
    for (const play of plays) list.append(renderPlayPreview(play));
    section.append(list);
  }

  const note = makeElement(
    "p",
    "storage-note",
    "Plays are saved in this browser under playbookbnb.plays.v1."
  );

  fragment.append(stats, section, note);
  return fragment;
}

// Coach-only controls are rendered only through the shared guard. Player mode
// never sees create/edit/duplicate/delete; coach-only routes are blocked.
function renderCoachOnlyActions() {
  const wrap = makeElement("div", "coach-actions");
  if (!can("create")) return wrap; // players see nothing
  // New play entry point (PB-005); full dashboard in PB-008.
  wrap.append(makeButton("New play", "btn btn--primary", () => navigate("/coach/new")));
  return wrap;
}

// ---- Role picker + coach gate ---------------------------------------------

function renderRolePicker(errorMessage = null) {
  viewEl.replaceChildren();

  const eyebrow = makeElement("p", "eyebrow", `${APP_NAME} · Workshop build ${APP_VERSION}`);
  const heading = makeElement("h1", "view-title", "Who's using PlaybookBNB?");
  const lede = makeElement(
    "p",
    "view-lede",
    "Pick a role to continue. Coaches can build plays; players get a read-only view."
  );

  const picker = makeElement("div", "role-picker");

  const coachBtn = makeButton(
    "Coach",
    "role-choice role-choice--coach",
    () => {
      coachPinVisible = true;
      renderRolePicker();
    }
  );
  coachBtn.setAttribute("aria-label", "Coach mode (PIN required)");

  const playerBtn = makeButton(
    "Player",
    "role-choice role-choice--player",
    () => {
      setRole(ROLES.player);
      navigate("/player");
    }
  );
  playerBtn.setAttribute("aria-label", "Player mode (read-only)");

  picker.append(coachBtn, playerBtn);

  viewEl.append(eyebrow, heading, lede, picker);

  if (coachPinVisible) viewEl.append(renderPinForm(errorMessage));

  const soft = makeElement("p", "soft-gate-notice", SOFT_GATE_NOTICE);
  viewEl.append(soft);
}

function renderPinForm(errorMessage) {
  const form = makeElement("form", "pin-form");
  form.setAttribute("aria-label", "Coach PIN");
  form.noValidate = true;

  const label = makeElement("label", "field-label", "Coach PIN");
  label.setAttribute("for", "coach-pin");

  const input = makeElement("input", "field-input");
  input.id = "coach-pin";
  input.name = "pin";
  input.type = "password";
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.setAttribute("aria-describedby", "coach-pin-error");

  const error = makeElement("p", "field-error", errorMessage ?? "");
  error.id = "coach-pin-error";
  error.setAttribute("role", "alert");
  error.hidden = !errorMessage;

  const submit = makeButton("Unlock coach mode", "btn btn--primary", null, { type: "submit" });
  const cancel = makeButton("Back", "btn btn--ghost", () => {
    coachPinVisible = false;
    renderRolePicker();
  });

  form.append(label, input, error, submit, cancel);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const pin = input.value;
    if (unlockCoach(pin)) {
      coachPinVisible = false;
      navigate("/coach");
    } else {
      // Wrong PIN: inline error, no unlock. Keep role unchanged.
      renderRolePicker("Incorrect PIN. Try again.");
      const field = viewEl.querySelector("#coach-pin");
      if (field) field.focus();
    }
  });

  return form;
}

// ---- Coach area -----------------------------------------------------------

function renderCoachHome() {
  viewEl.replaceChildren();

  const eyebrow = makeElement("p", "eyebrow", `${APP_NAME} · Coach mode`);
  const heading = makeElement("h1", "view-title", "Coach area");
  const lede = makeElement(
    "p",
    "view-lede",
    "Build and manage your team's plays. Players see a read-only view."
  );

  const actions = makeElement("div", "view-actions");
  actions.append(
    makeButton("Exit coach mode", "btn btn--ghost", () => {
      exitCoachMode();
      coachPinVisible = false;
      navigate("/");
    })
  );

  viewEl.append(eyebrow, heading, lede, actions, renderCoachOnlyActions(), renderPlaybookSummary(), renderCoachEditList());
  appendSoftGate();
}

// Per-play Edit entry (PB-005). Full dashboard list/actions in PB-008.
function renderCoachEditList() {
  const plays = getPlays();
  const wrap = makeElement("section", "preview-section coach-edit-list");
  wrap.append(makeElement("h2", "section-title", "Edit a play"));
  if (plays.length === 0) {
    wrap.append(makeElement("p", "empty-state", "No plays yet. Create your first play."));
    return wrap;
  }
  const list = makeElement("ul", "play-preview-list");
  for (const play of plays) {
    const item = makeElement("li", "play-preview");
    item.append(makeElement("span", "play-preview__title", play.title));
    const edit = makeButton("Edit", "btn btn--ghost", () => navigate(`/coach/edit/${encodeURIComponent(play.id)}`));
    edit.setAttribute("aria-label", `Edit ${play.title}`);
    item.append(edit);
    list.append(item);
  }
  wrap.append(list);
  return wrap;
}

// ---- Player area ----------------------------------------------------------

function renderPlayerHome() {
  viewEl.replaceChildren();

  const eyebrow = makeElement("p", "eyebrow", `${APP_NAME} · Player mode`);
  const heading = makeElement("h1", "view-title", "Player view");
  const lede = makeElement(
    "p",
    "view-lede",
    "Read-only. Browse and step through your coach's plays. You can't create, edit, duplicate or delete."
  );

  const actions = makeElement("div", "view-actions");
  actions.append(
    makeButton("Switch role", "btn btn--ghost", () => {
      clearRole();
      navigate("/");
    })
  );

  // No coach-only actions are rendered for players.
  viewEl.append(eyebrow, heading, lede, actions, renderPlaybookSummary());
  appendSoftGate();
}

function appendSoftGate() {
  viewEl.append(makeElement("p", "soft-gate-notice", SOFT_GATE_NOTICE));
}

// ---- Render ---------------------------------------------------------------

function renderBlocked(route) {
  viewEl.replaceChildren(
    makeElement("h1", "view-title", "Coach mode required"),
    makeElement(
      "p",
      "view-lede",
      "That area is for coaches. You're in player mode, so it's not available."
    )
  );
  const actions = makeElement("div", "view-actions");
  actions.append(
    makeButton("Back to player view", "btn btn--primary", () => navigate(redirectFor(route)))
  );
  viewEl.append(actions);
}

function render() {
  // clear any running playback timer when re-rendering / leaving the view
  activePlayback?.destroy();
  activePlayback = null;

  // Player/coach data is shared; render is read-only for players.
  if (!hasChosenRole()) {
    renderRolePicker();
    updateStatus();
    return;
  }

  const route = readRoute();

  // Shared route guard: block coach-only views for players.
  if (!canAccess(route)) {
    renderBlocked(route);
    updateStatus();
    return;
  }

  // PB-007 play detail + playback (shared renderer; PB-009 reuses for players)
  const playMatch = route.match(/^\/play\/(.+)$/);
  if (playMatch) {
    renderPlayDetailView(decodeURIComponent(playMatch[1]));
    updateStatus();
    return;
  }

  if (isCoach()) {
    renderCoachRoute(route);
  } else if (isPlayer()) {
    renderPlayerHome();
  } else {
    renderRolePicker();
  }

  updateStatus();
}

let activePlayback = null;

function renderPlayDetailView(playId) {
  // clear any running playback timer when (re)entering the view
  activePlayback?.destroy();
  activePlayback = null;
  viewEl.replaceChildren();
  const play = getPlays().find((p) => p.id === playId);
  if (!play) {
    viewEl.append(
      makeElement("h1", "view-title", "Play not found"),
      makeElement("p", "view-lede", "That play doesn't exist."),
      makeButton("Back", "btn btn--ghost", () => navigate(isCoach() ? "/coach" : "/player"))
    );
    return;
  }
  activePlayback = renderPlayDetail(viewEl, play, { readonly: true });
}

function renderCoachRoute(route) {
  // PB-005 editor routes (coach-only; guard already applied).
  if (route === "/coach/new") {
    renderEditorView(null);
    return;
  }
  const editMatch = route.match(/^\/coach\/edit\/(.+)$/);
  if (editMatch) {
    renderEditorView(decodeURIComponent(editMatch[1]));
    return;
  }
  renderCoachHome();
}

function renderEditorView(playId) {
  viewEl.replaceChildren();
  const host = makeElement("div", "editor-host");
  viewEl.append(host);
  renderEditor(host, {
    playId,
    onSaved: () => navigate("/coach"),
    onCancel: () => navigate("/coach"),
  });
}

function updateStatus() {
  const plays = getPlays();
  const role = isCoach() ? "Coach" : isPlayer() ? "Player" : "No role";
  const count = plays.length === 1 ? "1 play loaded" : `${plays.length} plays loaded`;
  statusEl.textContent = `${role} · ${count}`;
}

async function boot() {
  statusEl.textContent = "Loading plays…";
  try {
    await initStorage();
    subscribe(render);
    globalThis.addEventListener?.("hashchange", render);
    render();
  } catch (error) {
    console.error("[PlaybookBNB] Boot failed:", error);
    viewEl.replaceChildren(
      makeElement("h1", "view-title", "Something went wrong"),
      makeElement(
        "p",
        "view-lede",
        "The playbook could not start. Check the browser console for details."
      )
    );
    statusEl.textContent = "Failed to load";
  }
}

boot();
