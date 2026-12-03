/**
 * Responsive SVG court + player/ball/arrow rendering (PB-004).
 *
 * Pure rendering: no storage access, caller supplies state. One SVG with
 * constructive geometry, no external images. Coordinates are normalized
 * 0–100 on the court (COURT_MIN..COURT_MAX) and map straight to the
 * `0 0 100 100` viewBox. Colors come from CSS custom properties so the court
 * can be themed. Re-render on state change; cheap enough for drag updates.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const VIEWBOX = "0 0 100 100";

// Court geometry (normalized 0–100, square viewBox, aspect ratio preserved).
const COURT = Object.freeze({
  pad: 0.5,
  halfX: 50,
  halfY: 50,
  centerR: 6,
  // per-end measurements (top end; bottom end is mirrored across y=50)
  baselineTop: 0.5,
  baselineBottom: 99.5,
  hoopTopY: 7,
  hoopBottomY: 93,
  hoopR: 2.5,
  backboardTopY: 4,
  backboardBottomY: 96,
  backboardX1: 44,
  backboardX2: 56,
  paintX1: 34,
  paintX2: 66,
  paintTopY: 0.5,
  paintBottomY: 99.5,
  paintDepth: 30, // distance from baseline to free-throw line
  threeR: 22,
  threeCornerX1: 28,
  threeCornerX2: 72,
  playerR: 4,
  ballR: 1.6,
  holderRingPad: 1.4,
});

const PLAYER_LABEL_MAX = 4;

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null) continue;
    el.setAttribute(name, String(value));
  }
  return el;
}

function setTitle(el, text) {
  const title = svgEl("title");
  title.textContent = text;
  el.insertBefore(title, el.firstChild);
  return el;
}

function num(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clampCoord(value) {
  return Math.min(100, Math.max(0, num(value)));
}

// ---- Court markings -------------------------------------------------------

function buildCourtMarkings() {
  const g = svgEl("g", { class: "court-markings", "aria-hidden": "true" });
  const C = COURT;

  // boundary
  g.append(
    svgEl("rect", {
      class: "court-line court-boundary",
      x: C.pad, y: C.pad,
      width: 100 - C.pad * 2, height: 100 - C.pad * 2,
      fill: "none",
    })
  );

  // half-court line + center circle + center dot
  g.append(
    svgEl("line", { class: "court-line", x1: C.pad, y1: C.halfY, x2: 100 - C.pad, y2: C.halfY })
  );
  g.append(svgEl("circle", { class: "court-line", cx: C.halfX, cy: C.halfY, r: C.centerR, fill: "none" }));
  g.append(svgEl("circle", { class: "court-dot", cx: C.halfX, cy: C.halfY, r: 0.8 }));

  g.append(buildEnd("top"));
  g.append(buildEnd("bottom"));

  return g;
}

/** One end: hoop, backboard, paint/key, free-throw line + circle, three-point. */
function buildEnd(end) {
  const C = COURT;
  const top = end === "top";
  const mirror = (y) => (top ? y : 100 - y);
  const g = svgEl("g", { class: `court-end court-end--${end}` });

  const baselineY = top ? C.baselineTop : C.baselineBottom;
  const hoopY = top ? C.hoopTopY : C.hoopBottomY;
  const paintFarY = top ? C.paintDepth : 100 - C.paintDepth;
  const ftY = paintFarY;

  // paint / key
  g.append(
    svgEl("rect", {
      class: "court-line",
      x: C.paintX1,
      y: Math.min(baselineY, paintFarY),
      width: C.paintX2 - C.paintX1,
      height: Math.abs(paintFarY - baselineY),
      fill: "none",
    })
  );

  // free-throw line (opposite edge of key from baseline)
  g.append(svgEl("line", { class: "court-line", x1: C.paintX1, y1: ftY, x2: C.paintX2, y2: ftY }));

  // free-throw circle
  g.append(svgEl("circle", { class: "court-line", cx: C.halfX, cy: ftY, r: 6, fill: "none" }));

  // three-point: corner lines + arc
  const cornerY = top ? C.hoopTopY : C.hoopBottomY;
  const cornerBase = baselineY;
  g.append(svgEl("line", { class: "court-line", x1: C.threeCornerX1, y1: cornerBase, x2: C.threeCornerX1, y2: cornerY }));
  g.append(svgEl("line", { class: "court-line", x1: C.threeCornerX2, y1: cornerBase, x2: C.threeCornerX2, y2: cornerY }));

  const arcStartX = C.threeCornerX1;
  const arcEndX = C.threeCornerX2;
  const sweep = top ? 1 : 0; // bulge toward the half-court line
  g.append(
    svgEl("path", {
      class: "court-line",
      d: `M ${arcStartX} ${cornerY} A ${C.threeR} ${C.threeR} 0 0 ${sweep} ${arcEndX} ${cornerY}`,
      fill: "none",
    })
  );

  // backboard
  const bbY = top ? C.backboardTopY : C.backboardBottomY;
  g.append(svgEl("line", { class: "court-line court-backboard", x1: C.backboardX1, y1: bbY, x2: C.backboardX2, y2: bbY }));

  // hoop
  g.append(svgEl("circle", { class: "court-line court-hoop", cx: C.halfX, cy: hoopY, r: C.hoopR, fill: "none" }));
  // small connector between backboard and hoop
  g.append(svgEl("line", { class: "court-line", x1: C.halfX, y1: bbY, x2: C.halfX, y2: hoopY + (top ? -C.hoopR : C.hoopR) }));

  return g;
}

// ---- Players / ball / arrows ----------------------------------------------

function renderPlayers(players, ball, readonly) {
  const g = svgEl("g", { class: `court-players${readonly ? " is-readonly" : ""}` });
  const list = Array.isArray(players) ? players : [];

  for (const player of list) {
    if (!player || typeof player !== "object") continue;
    const x = clampCoord(player.x);
    const y = clampCoord(player.y);
    const id = player.id != null ? String(player.id) : "";
    const label = (player.label != null ? String(player.label) : "").slice(0, PLAYER_LABEL_MAX) || id || "?";
    const name = `Player ${label}${id ? ` (${id})` : ""}`;

    const group = svgEl("g", {
      class: "court-player",
      transform: `translate(${x} ${y})`,
      "data-player-id": id || null,
      role: "img",
      "aria-label": name,
      tabindex: readonly ? null : "-1",
    });
    setTitle(group, name);

    const hasBall = ball && ball.holderId != null && String(ball.holderId) === id;

    // ball-holder indication (ring + text, not color alone)
    if (hasBall) {
      group.append(
        svgEl("circle", {
          class: "court-player__holder-ring",
          r: COURT.playerR + COURT.holderRingPad,
          fill: "none",
        })
      );
    }

    group.append(svgEl("circle", { class: "court-player__dot", r: COURT.playerR }));

    const text = svgEl("text", {
      class: "court-player__label",
      x: 0, y: 0,
      "text-anchor": "middle",
      "dominant-baseline": "central",
      "aria-hidden": "true",
    });
    text.textContent = label;
    group.append(text);

    if (hasBall) {
      const badge = svgEl("text", {
        class: "court-player__ball-badge",
        x: COURT.playerR + 1, y: -(COURT.playerR + 1),
        "text-anchor": "middle",
        "aria-hidden": "true",
      });
      badge.textContent = "●"; // ball indication
      group.append(badge);
    }

    g.append(group);
  }

  return g;
}

function renderBall(ball) {
  if (!ball || typeof ball !== "object") return null;
  const x = clampCoord(ball.x);
  const y = clampCoord(ball.y);
  const held = ball.holderId != null && ball.holderId !== "";
  const group = svgEl("g", {
    class: `court-ball${held ? " is-held" : ""}`,
    transform: `translate(${x} ${y})`,
    role: "img",
    "aria-label": held ? "Ball (with player)" : "Ball",
  });
  setTitle(group, held ? "Ball (with player)" : "Ball");
  group.append(svgEl("circle", { class: "court-ball__dot", r: COURT.ballR }));
  // seam lines so it reads as a ball even without color
  group.append(svgEl("line", { class: "court-ball__seam", x1: -COURT.ballR, y1: 0, x2: COURT.ballR, y2: 0 }));
  group.append(svgEl("path", { class: "court-ball__seam", d: `M ${-COURT.ballR} 0 a ${COURT.ballR} ${COURT.ballR} 0 0 0 ${COURT.ballR * 2} 0`, fill: "none" }));
  return group;
}

const ARROW_LABELS = Object.freeze({ pass: "Pass", cut: "Cut", screen: "Screen" });

function renderArrows(arrows) {
  const g = svgEl("g", { class: "court-arrows" });
  const list = Array.isArray(arrows) ? arrows : [];

  list.forEach((arrow, index) => {
    if (!arrow || typeof arrow !== "object" || !arrow.from || !arrow.to) return;
    const type = ARROW_LABELS[arrow.type] ? arrow.type : "pass";
    const x1 = clampCoord(arrow.from.x);
    const y1 = clampCoord(arrow.from.y);
    const x2 = clampCoord(arrow.to.x);
    const y2 = clampCoord(arrow.to.y);
    const label = `${ARROW_LABELS[type]} arrow ${index + 1} from ${x1},${y1} to ${x2},${y2}`;

    const group = svgEl("g", { class: `court-arrow court-arrow--${type}`, role: "img", "aria-label": label, "data-arrow-index": index });
    setTitle(group, label);

    const cls = `court-arrow__line court-arrow__line--${type}`;
    const markerEnd = type === "screen" ? null : `url(#arrowhead-${type})`;

    group.append(svgEl("line", { class: cls, x1, y1, x2, y2, "marker-end": markerEnd }));

    // Screen: perpendicular T-bar at the end (distinct, not color-only).
    if (type === "screen") {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const barHalf = 2.2;
      // perpendicular unit vector
      const px = -uy;
      const py = ux;
      group.append(
        svgEl("line", {
          class: "court-arrow__line court-arrow__line--screen court-arrow__tbar",
          x1: x2 - px * barHalf, y1: y2 - py * barHalf,
          x2: x2 + px * barHalf, y2: y2 + py * barHalf,
        })
      );
    }

    g.append(group);
  });

  return g;
}

function buildDefs() {
  const defs = svgEl("defs");
  for (const type of ["pass", "cut"]) {
    const marker = svgEl("marker", {
      id: `arrowhead-${type}`,
      class: `court-arrowhead court-arrowhead--${type}`,
      markerWidth: 4, markerHeight: 4,
      refX: 3, refY: 1.5,
      orient: "auto",
      markerUnits: "strokeWidth",
    });
    marker.append(svgEl("path", { d: "M0,0 L3,1.5 L0,3 Z", class: "court-arrowhead__fill" }));
    defs.append(marker);
  }
  return defs;
}

// ---- Public API -----------------------------------------------------------

/**
 * Render a court into `container`.
 * @param {Element} container DOM element to fill.
 * @param {object} state
 * @param {Array<{id?:string,label?:string,x:number,y:number}>} [state.players]
 * @param {?{x:number,y:number,holderId?:?string}} [state.ball]
 * @param {Array<{from:{x:number,y:number},to:{x:number,y:number},type:'pass'|'cut'|'screen'}>} [state.arrows]
 * @param {boolean} [state.readonly] hint for callers; rendering is non-interactive.
 * @returns {SVGSVGElement} the created SVG.
 */
export function renderCourt(container, { players = [], ball = null, arrows = [], readonly = false } = {}) {
  if (!container) throw new Error("renderCourt: a container element is required.");

  const svg = svgEl("svg", {
    class: `court${readonly ? " is-readonly" : ""}`,
    viewBox: VIEWBOX,
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": "Basketball court",
    width: "100%",
    height: "100%",
  });
  svg.setAttribute("xmlns", SVG_NS);

  svg.append(buildDefs());
  svg.append(svgEl("rect", { class: "court-bg", x: 0, y: 0, width: 100, height: 100 }));
  svg.append(buildCourtMarkings());
  svg.append(renderArrows(arrows));
  svg.append(renderPlayers(players, ball, readonly));
  const ballEl = renderBall(ball);
  if (ballEl) svg.append(ballEl);

  container.replaceChildren(svg);
  return svg;
}

export const COURT_VIEWBOX = VIEWBOX;
