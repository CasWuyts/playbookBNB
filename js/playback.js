import { renderCourt } from "./court.js";

/**
 * Multi-step play detail + step-through playback (PB-007).
 *
 * Shared, read-only detail renderer reused by coach preview and player view
 * (PB-009). Steps are independent snapshots; no interpolation data is stored.
 * Players animate between steps via requestAnimationFrame (CSS-safe, no
 * libraries); duration ~400-600ms; can be skipped; respects
 * prefers-reduced-motion (instant frame changes). Keyboard in detail view:
 * ←/→ change step, Space toggles play/pause. Playback timer + animation
 * frames are cleared on destroy / when leaving the view.
 */

const STEP_MS = 500; // ~400-600ms between steps in play mode
const TRANSITION_MS = 450; // animation duration

function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function prefersReducedMotion() {
  try { return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false; }
  catch { return false; }
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

function cloneStep(step) {
  return {
    order: step?.order ?? 1,
    players: (step?.players ?? []).map((p) => ({ ...p })),
    ball: step?.ball ? { ...step.ball } : null,
    arrows: (step?.arrows ?? []).map((a) => ({ ...a, from: { ...a.from }, to: { ...a.to } })),
    note: step?.note ?? "",
  };
}

/** Interpolate between two step snapshots (runtime only; nothing stored). */
function interpolate(from, to, t) {
  const fromById = new Map(from.players.map((p) => [p.id, p]));
  const players = to.players.map((p) => {
    const f = fromById.get(p.id);
    if (!f) return { ...p }; // new player appears at target
    return { ...p, x: lerp(f.x, p.x, t), y: lerp(f.y, p.y, t) };
  });
  let ball = to.ball;
  if (from.ball && to.ball) {
    ball = { ...to.ball, x: lerp(from.ball.x, to.ball.x, t), y: lerp(from.ball.y, to.ball.y, t) };
  }
  return { order: to.order, players, ball, arrows: to.arrows, note: to.note };
}

/**
 * @param {Element} container
 * @param {object} play normalized play
 * @param {object} [opts]
 * @param {boolean} [opts.readonly=true]
 * @returns {{ destroy: () => void, setPlay: (play:object)=>void, setStep:(n:number)=>void }}
 */
export function renderPlayDetail(container, play, { readonly = true } = {}) {
  const state = { play, step: 0, playing: false, timer: null, anim: null, shown: null };

  const root = makeElement("div", `play-detail${readonly ? " is-readonly" : ""}`);
  const titleEl = makeElement("h1", "view-title");
  const metaEl = makeElement("p", "view-lede");
  const descEl = makeElement("p", "play-detail__description");
  const courtHost = makeElement("div", "court-host play-detail__court");
  const controls = makeElement("div", "playback-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Playback controls");

  const prevBtn = makeElement("button", "btn btn--ghost", "Previous"); prevBtn.type = "button";
  const playBtn = makeElement("button", "btn btn--primary", "Play"); playBtn.type = "button";
  const nextBtn = makeElement("button", "btn btn--ghost", "Next"); nextBtn.type = "button";
  const skipBtn = makeElement("button", "btn btn--ghost", "Skip animation"); skipBtn.type = "button";

  const indicator = makeElement("p", "step-indicator"); indicator.setAttribute("aria-live", "polite");
  const noteEl = makeElement("p", "step-note");

  controls.append(prevBtn, playBtn, nextBtn, skipBtn);
  root.append(titleEl, metaEl, descEl, courtHost, controls, indicator, noteEl);
  container.replaceChildren(root);

  prevBtn.addEventListener("click", () => { pause(); goto(state.step - 1); });
  nextBtn.addEventListener("click", () => { pause(); goto(state.step + 1); });
  playBtn.addEventListener("click", togglePlay);
  skipBtn.addEventListener("click", () => renderStep(true)); // instant frame change

  root.tabIndex = -1;
  root.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); pause(); goto(state.step - 1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); pause(); goto(state.step + 1); }
    else if (event.key === " " || event.key === "Spacebar") { event.preventDefault(); togglePlay(); }
  });

  function steps() { return state.play?.steps ?? []; }
  function total() { return Math.max(1, steps().length); }
  function currentTarget() { return cloneStep(steps()[state.step] ?? steps()[0] ?? { players: [], ball: null, arrows: [], note: "" }); }

  function render() {
    titleEl.textContent = state.play?.title ?? "Play";
    const cat = state.play?.category ? ` · ${state.play.category}` : "";
    metaEl.textContent = `${total()} step${total() === 1 ? "" : "s"}${cat}`;
    descEl.textContent = state.play?.description ?? "";
    renderStep(true);
    syncControls();
  }

  function draw(snapshot) {
    renderCourt(courtHost, { players: snapshot.players, ball: snapshot.ball, arrows: snapshot.arrows, readonly });
    state.shown = snapshot;
  }

  function renderStep(instant) {
    cancelAnim();
    const target = currentTarget();
    const reduced = prefersReducedMotion();
    if (instant || reduced || !state.shown) {
      draw(target);
    } else {
      animateTo(target);
    }
    indicator.textContent = `Step ${state.step + 1} of ${total()}`;
    noteEl.textContent = target.note ? `Note: ${target.note}` : "";
    syncControls();
  }

  function animateTo(target) {
    const from = state.shown ?? target;
    const start = (globalThis.performance?.now?.() ?? Date.now());
    const dur = TRANSITION_MS;
    const tick = (now) => {
      const t = Math.min(1, ((now ?? Date.now()) - start) / dur);
      draw(interpolate(from, target, easeInOut(t)));
      if (t < 1) state.anim = globalThis.requestAnimationFrame(tick);
      else { state.anim = null; draw(target); }
    };
    state.anim = globalThis.requestAnimationFrame(tick);
  }

  function cancelAnim() { if (state.anim != null) { globalThis.cancelAnimationFrame(state.anim); state.anim = null; } }

  function syncControls() {
    prevBtn.disabled = state.step <= 0;
    nextBtn.disabled = state.step >= total() - 1;
    playBtn.textContent = state.playing ? "Pause" : "Play";
    playBtn.setAttribute("aria-pressed", String(state.playing));
    skipBtn.hidden = prefersReducedMotion();
  }

  function goto(index) {
    const clamped = Math.max(0, Math.min(total() - 1, index));
    if (clamped === state.step) return;
    state.step = clamped;
    renderStep(false);
  }

  function togglePlay() { state.playing ? pause() : start(); }

  function start() {
    if (total() <= 1) return;
    state.playing = true;
    syncControls();
    schedule();
  }

  function pause() { state.playing = false; clearTimer(); syncControls(); }

  function schedule() {
    clearTimer();
    state.timer = globalThis.setTimeout(() => {
      if (!state.playing) return;
      if (state.step >= total() - 1) { pause(); return; }
      goto(state.step + 1);
      schedule();
    }, STEP_MS);
  }

  function clearTimer() { if (state.timer != null) { globalThis.clearTimeout(state.timer); state.timer = null; } }

  function destroy() { pause(); cancelAnim(); container.replaceChildren(); }

  render();
  return {
    destroy,
    setPlay(play) { state.play = play; if (state.step >= total()) state.step = total() - 1; render(); },
    setStep(n) { goto(n); },
  };
}

export const PLAYBACK_STEP_MS = STEP_MS;
export const PLAYBACK_TRANSITION_MS = TRANSITION_MS;
