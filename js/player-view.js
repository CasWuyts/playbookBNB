import { CATEGORIES, CATEGORY_LABELS } from "./config.js";
import { getPlays } from "./storage.js";

/**
 * Player read-only home (PB-009).
 *
 * List play cards (title, category, step count) with NO edit/duplicate/delete.
 * Search + category filter. Opens the shared read-only detail renderer
 * (#/play/<id>). No editor entry points. Storage shared but read-only here.
 */

const filter = { query: "", category: "all" };

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function makeButton(label, className, onClick) { const b = makeElement("button", className, label); b.type = "button"; b.addEventListener("click", onClick); return b; }

function matches(play, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return (play.title ?? "").toLowerCase().includes(s) || (play.description ?? "").toLowerCase().includes(s);
}

/**
 * @param {Element} container
 * @param {object} opts
 * @param {(id:string)=>void} opts.onOpen
 */
export function renderPlayerDashboard(container, { onOpen } = {}) {
  const root = makeElement("section", "player-home");
  container.replaceChildren(root);

  const controls = makeElement("div", "dashboard__controls");
  const search = makeElement("input", "field-input dashboard__search");
  search.type = "search"; search.placeholder = "Search plays"; search.setAttribute("aria-label", "Search plays"); search.value = filter.query;
  search.addEventListener("input", () => { filter.query = search.value; renderList(); });
  const catSel = makeElement("select", "field-input"); catSel.setAttribute("aria-label", "Filter by category");
  catSel.append(makeOption("all", "All categories"), ...CATEGORIES.map((c) => makeOption(c, CATEGORY_LABELS[c] ?? c)));
  catSel.value = filter.category; catSel.addEventListener("change", () => { filter.category = catSel.value; renderList(); });
  controls.append(search, catSel);

  const listWrap = makeElement("div", "dashboard__list");
  root.append(controls, listWrap);

  function makeOption(value, label) { const o = makeElement("option"); o.value = value; o.textContent = label; return o; }

  function renderList() {
    const all = getPlays();
    const plays = all.filter((p) => (filter.category === "all" || p.category === filter.category) && matches(p, filter.query));
    listWrap.replaceChildren();
    if (all.length === 0) { listWrap.append(makeElement("p", "empty-state", "No plays yet — ask your coach.")); return; }
    if (plays.length === 0) { listWrap.append(makeElement("p", "empty-state", "No plays match your filters.")); return; }
    const grid = makeElement("div", "card-grid");
    for (const play of plays) {
      const card = makeElement("article", "card");
      card.append(
        makeElement("h3", "card__title", play.title),
        makeElement("p", "card__meta", `${CATEGORY_LABELS[play.category] ?? play.category} · ${play.steps.length} step${play.steps.length === 1 ? "" : "s"}`),
        makeButton("View", "btn btn--ghost", () => onOpen?.(play.id))
      );
      grid.append(card);
    }
    listWrap.append(grid);
  }

  renderList();
}
