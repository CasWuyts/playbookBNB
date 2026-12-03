import { CATEGORIES, CATEGORY_LABELS } from "./config.js";
import {
  deletePlay,
  duplicatePlay,
  exportPlays,
  getPlays,
  importPlays,
  resetToSeed,
} from "./storage.js";

/**
 * Coach dashboard (PB-008).
 *
 * List plays as cards (title, category, step count, last updated); search
 * title+description; category filter; sort newest/oldest/A-Z; per-card
 * Open/Edit, Duplicate, Delete (confirm w/ title); header New play, Export
 * all (JSON download `playbookbnb-plays-YYYY-MM-DD.json`), Import JSON
 * (file picker; validate; visible success/error; never silently discard).
 * Uses the storage module only — no direct localStorage access.
 */

const filter = { query: "", category: "all", sort: "newest" };

// visible status message (survives re-render)
let msgText = "";
let msgKind = "info";

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function makeButton(label, className, onClick) { const b = makeElement("button", className, label); b.type = "button"; b.addEventListener("click", onClick); return b; }

function fmtDate(iso) {
  try { const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); }
  catch { return ""; }
}

function matches(play, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return (play.title ?? "").toLowerCase().includes(q) || (play.description ?? "").toLowerCase().includes(q);
}

function sorted(plays) {
  const list = plays.slice();
  if (filter.sort === "oldest") list.sort((a, b) => (a.updatedAt || "").localeCompare(b.updatedAt || ""));
  else if (filter.sort === "az") list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  else list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")); // newest
  return list;
}

function visiblePlays() {
  return sorted(getPlays().filter((p) => (filter.category === "all" || p.category === filter.category) && matches(p, filter.query)));
}

/**
 * @param {Element} container
 * @param {object} opts
 * @param {() => void} opts.onNewPlay
 * @param {(id:string) => void} opts.onEdit
 * @param {(id:string) => void} opts.onOpen
 */
export function renderCoachDashboard(container, { onNewPlay, onEdit, onOpen } = {}) {
  const root = makeElement("section", "dashboard");
  container.replaceChildren(root);

  // header actions
  const header = makeElement("div", "dashboard__header");
  const headerActions = makeElement("div", "dashboard__header-actions");
  headerActions.append(
    makeButton("New play", "btn btn--primary", () => onNewPlay?.()),
    makeButton("Export all", "btn btn--ghost", exportAll),
    makeButton("Import JSON", "btn btn--ghost", () => fileInput.click()),
    makeButton("Restore sample plays", "btn btn--ghost", restoreSamplePlays)
  );
  const fileInput = makeElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json,.json";
  fileInput.style.display = "none";
  fileInput.addEventListener("change", onImportFile);
  header.append(makeElement("h2", "section-title", "Your plays"), headerActions, fileInput);

  // message area
  const message = makeElement("p", "dashboard__message");
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");
  message.hidden = true;

  // controls: search + category + sort
  const controls = makeElement("div", "dashboard__controls");
  const search = makeElement("input", "field-input dashboard__search");
  search.type = "search";
  search.placeholder = "Search title or description";
  search.setAttribute("aria-label", "Search plays");
  search.value = filter.query;
  search.addEventListener("input", () => { filter.query = search.value; renderList(); });

  const catSel = makeElement("select", "field-input");
  catSel.setAttribute("aria-label", "Filter by category");
  catSel.append(makeOption("all", "All categories"), ...CATEGORIES.map((c) => makeOption(c, CATEGORY_LABELS[c] ?? c)));
  catSel.value = filter.category;
  catSel.addEventListener("change", () => { filter.category = catSel.value; renderList(); });

  const sortSel = makeElement("select", "field-input");
  sortSel.setAttribute("aria-label", "Sort plays");
  sortSel.append(makeOption("newest", "Newest"), makeOption("oldest", "Oldest"), makeOption("az", "A–Z"));
  sortSel.value = filter.sort;
  sortSel.addEventListener("change", () => { filter.sort = sortSel.value; renderList(); });

  controls.append(search, catSel, sortSel);

  const listWrap = makeElement("div", "dashboard__list");

  root.append(header, message, controls, listWrap);

  function makeOption(value, label) { const o = makeElement("option"); o.value = value; o.textContent = label; return o; }

  function showMessage(text, kind = "info") { msgText = text; msgKind = kind; renderMessage(); }

  renderMessage();

  function renderList() {
    const all = getPlays();
    const plays = visiblePlays();
    listWrap.replaceChildren();

    if (all.length === 0) {
      // empty state
      const empty = makeElement("div", "empty-state dashboard__empty");
      empty.append(
        makeElement("p", null, "No plays yet."),
        makeButton("Create your first play", "btn btn--primary", () => onNewPlay?.())
      );
      listWrap.append(empty);
      return;
    }

    if (plays.length === 0) {
      // no-results state
      const none = makeElement("div", "empty-state dashboard__no-results");
      none.append(
        makeElement("p", null, "No plays match your filters."),
        makeButton("Clear filters", "btn btn--ghost", clearFilters)
      );
      listWrap.append(none);
      return;
    }

    const grid = makeElement("div", "card-grid");
    for (const play of plays) grid.append(renderCard(play));
    listWrap.append(grid);
  }

  function clearFilters() {
    filter.query = ""; filter.category = "all"; filter.sort = "newest";
    search.value = ""; catSel.value = "all"; sortSel.value = "newest";
    renderList();
  }

  function renderCard(play) {
    const card = makeElement("article", "card");
    const title = makeElement("h3", "card__title", play.title);
    const meta = makeElement("p", "card__meta",
      `${CATEGORY_LABELS[play.category] ?? play.category} · ${play.steps.length} step${play.steps.length === 1 ? "" : "s"}`);
    const updated = makeElement("p", "card__updated", `Updated ${fmtDate(play.updatedAt)}`);

    const actions = makeElement("div", "card__actions");
    actions.append(
      makeButton("Open", "btn btn--ghost", () => onOpen?.(play.id)),
      makeButton("Edit", "btn btn--ghost", () => onEdit?.(play.id)),
      makeButton("Duplicate", "btn btn--ghost", () => { duplicatePlay(play.id); showMessage(`Duplicated "${play.title}".`, "success"); }),
      makeButton("Delete", "btn btn--danger", () => onDelete(play))
    );

    card.append(title, meta, updated, actions);
    return card;
  }

  function onDelete(play) {
    // confirm with the play title in the message
    if (!confirm(`Delete "${play.title}"? This cannot be undone.`)) return;
    deletePlay(play.id);
    showMessage(`Deleted "${play.title}".`, "success");
  }

  // PB-010 restore sample plays with confirmation
  async function restoreSamplePlays() {
    if (!confirm("Restore sample plays? This replaces all current plays with the original sample plays.")) return;
    try {
      await resetToSeed();
      showMessage("Restored sample plays.", "success");
    } catch (error) {
      showMessage(`Could not restore sample plays. ${error?.message ?? ""}`.trim(), "error");
    }
  }

  // --- export / import ---
  function exportAll() {
    const envelope = exportPlays();
    const json = JSON.stringify(envelope, null, 2);
    const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const filename = `playbookbnb-plays-${date}.json`;
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = makeElement("a");
    a.href = url; a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showMessage(`Exported ${envelope.plays.length} play${envelope.plays.length === 1 ? "" : "s"} to ${filename}.`, "success");
  }

  async function onImportFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow re-importing same file
    if (!file) return;
    try {
      const text = await file.text();
      const result = importPlays(text); // validates whole file first; aborts on any invalid play
      showMessage(`Imported ${result.imported} play${result.imported === 1 ? "" : "s"}${result.renamed ? ` (${result.renamed} renamed to avoid ID clashes)` : ""}.`, "success");
    } catch (error) {
      const details = error?.details?.length ? ` ${error.details.join(" ")}` : "";
      const base = error?.message ?? "Invalid file.";
      const lead = /no plays were changed/i.test(base) ? base : `Import failed — no plays were changed. ${base}`;
      showMessage(`${lead}${details}`, "error");
    }
  }

  renderList();
}

function renderMessage() {
  const el = document.querySelector(".dashboard__message");
  if (!el) return;
  el.textContent = msgText;
  el.dataset.kind = msgKind;
  el.hidden = !msgText;
}
