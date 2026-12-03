import { APP_NAME, APP_VERSION, CATEGORY_LABELS } from "./config.js";
import {
  getPlays,
  getStorageInfo,
  initStorage,
  subscribe,
} from "./storage.js";

const viewEl = document.getElementById("view");
const statusEl = document.getElementById("app-status");

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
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

function render() {
  const { source } = getStorageInfo();
  const plays = getPlays();

  viewEl.replaceChildren();

  const eyebrow = makeElement(
    "p",
    "eyebrow",
    `${APP_NAME} · Workshop build ${APP_VERSION}`
  );

  const heading = makeElement("h1", "view-title", "Your playbook starts here");
  const lede = makeElement(
    "p",
    "view-lede",
    "The app shell and local storage are ready. Coach and player screens land in the next tickets."
  );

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
      makeElement(
        "p",
        "empty-state",
        "No plays found. Add sample data from a ticket or create a play once the editor ships."
      )
    );
  } else {
    const list = makeElement("ul", "play-preview-list");
    for (const play of plays) list.append(renderPlayPreview(play));
    section.append(list);
  }

  const note = makeElement(
    "p",
    "storage-note",
    "Plays are saved in this browser under playbookbnb.plays.v1. Export and import arrive with the coach dashboard."
  );

  viewEl.append(eyebrow, heading, lede, stats, section, note);

  statusEl.textContent =
    plays.length === 1 ? "Ready · 1 play loaded" : `Ready · ${plays.length} plays loaded`;
}

async function boot() {
  statusEl.textContent = "Loading plays…";
  try {
    await initStorage();
    subscribe(render);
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
