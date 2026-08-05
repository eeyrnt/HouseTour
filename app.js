// app.js: drives both the animated search-tree panel and the real-map panel
// from the data exported by generate_visualization.py (see data.js / SEARCH_DATA).

(function () {
  "use strict";

  const NODE_NAMES = SEARCH_DATA.nodeNames;
  const NODES_LOG = SEARCH_DATA.nodesLog;
  const EVENTS = SEARCH_DATA.events;
  const RESULT = SEARCH_DATA.result;
  const COORDS = SEARCH_DATA.coords;

  const nodeById = new Map(NODES_LOG.map((n) => [n.id, n]));
  const GOAL_NODE_ID = (EVENTS.find((e) => e.type === "goal") || {}).node_id ?? null;

  // Solution-path node ids: walk parent chain from the goal node back to the root.
  const solutionNodeIds = new Set();
  if (GOAL_NODE_ID !== null) {
    let n = nodeById.get(GOAL_NODE_ID);
    while (n) {
      solutionNodeIds.add(n.id);
      n = n.parent_id === null ? null : nodeById.get(n.parent_id);
    }
  }

  // ---------------------------------------------------------------------
  // Animation state
  // ---------------------------------------------------------------------
  let cursor = 0; // number of events applied so far (0..EVENTS.length)
  let playing = false;
  let timer = null;

  function computeState(i) {
    const generated = new Set();
    const expanded = new Set();
    const stale = new Set();
    let lastType = null, lastId = null, goalId = null, lastIteration = 0;

    for (let k = 0; k < i; k++) {
      const e = EVENTS[k];
      if (e.type === "generate") generated.add(e.node_id);
      else if (e.type === "expand") { expanded.add(e.node_id); lastIteration = e.iteration; }
      else if (e.type === "stale") stale.add(e.node_id);
      else if (e.type === "goal") goalId = e.node_id;
      lastType = e.type;
      lastId = e.node_id;
    }

    const frontier = [...generated].filter((id) => !expanded.has(id) && !stale.has(id));
    return { generated, expanded, stale, frontier, lastType, lastId, goalId, lastIteration };
  }

  // ---------------------------------------------------------------------
  // Tree SVG (built once, then re-classed on every render)
  // ---------------------------------------------------------------------
  const CELL_W = 30, CELL_H = 78, MARGIN = 26, RADIUS = 8;
  const svg = document.getElementById("tree-svg");
  const svgWidth = MARGIN * 2 + SEARCH_DATA.treeWidth * CELL_W;
  const svgHeight = MARGIN * 2 + 7 * CELL_H;
  svg.setAttribute("width", svgWidth);
  svg.setAttribute("height", svgHeight);
  svg.setAttribute("viewBox", `0 0 ${svgWidth} ${svgHeight}`);

  function px(n) { return MARGIN + n.x * CELL_W; }
  function py(n) { return MARGIN + n.y * CELL_H; }

  const svgNS = "http://www.w3.org/2000/svg";
  const edgeEls = new Map(); // node_id -> <path> (edge from parent to this node)
  const nodeEls = new Map(); // node_id -> <g>

  const edgeLayer = document.createElementNS(svgNS, "g");
  const nodeLayer = document.createElementNS(svgNS, "g");
  svg.appendChild(edgeLayer);
  svg.appendChild(nodeLayer);

  for (const n of NODES_LOG) {
    if (n.parent_id !== null) {
      const parent = nodeById.get(n.parent_id);
      const path = document.createElementNS(svgNS, "path");
      const x1 = px(parent), y1 = py(parent), x2 = px(n), y2 = py(n);
      const midY = (y1 + y2) / 2;
      path.setAttribute("d", `M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}`);
      path.setAttribute("class", "tree-edge");
      path.style.opacity = "0";
      edgeLayer.appendChild(path);
      edgeEls.set(n.id, path);
    }

    const g = document.createElementNS(svgNS, "g");
    g.setAttribute("class", "tree-node");
    g.setAttribute("transform", `translate(${px(n)},${py(n)})`);
    g.style.opacity = "0";

    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("r", RADIUS);
    g.appendChild(circle);

    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("dy", "3");
    label.textContent = n.current;
    g.appendChild(label);

    const fLabel = document.createElementNS(svgNS, "text");
    fLabel.setAttribute("class", "f-label");
    fLabel.setAttribute("dy", RADIUS + 11);
    fLabel.textContent = `f=${n.f}`;
    g.appendChild(fLabel);

    const title = document.createElementNS(svgNS, "title");
    title.textContent =
      `${n.current} (${NODE_NAMES[n.current]})\n` +
      `visited: ${n.visited.join(", ")}\n` +
      `g=${n.g}  h=${n.h}  f=${n.f}`;
    g.appendChild(title);

    nodeLayer.appendChild(g);
    nodeEls.set(n.id, g);
  }

  function renderTree(state) {
    for (const [id, g] of nodeEls) {
      const known = state.generated.has(id);
      g.style.opacity = known ? "1" : "0";
      if (!known) continue;

      let cls = "tree-node frontier";
      if (state.goalId === id) cls = "tree-node goal";
      else if (state.lastType === "expand" && state.lastId === id) cls = "tree-node current";
      else if (state.expanded.has(id)) cls = "tree-node expanded";
      else if (state.stale.has(id)) cls = "tree-node stale";
      g.setAttribute("class", cls);
    }
    for (const [id, path] of edgeEls) {
      const known = state.generated.has(id);
      path.style.opacity = known ? "1" : "0";
      const onPath = state.goalId !== null && solutionNodeIds.has(id);
      path.setAttribute("class", onPath ? "tree-edge on-path" : "tree-edge");
    }
  }

  // ---------------------------------------------------------------------
  // Frontier list panel
  // ---------------------------------------------------------------------
  const frontierListEl = document.getElementById("frontier-list");
  const frontierGoalNoteEl = document.getElementById("frontier-goal-note");

  function renderFrontierList(state) {
    const items = state.frontier
      .map((id) => nodeById.get(id))
      .sort((a, b) => a.f - b.f);

    if (state.goalId !== null) {
      const goal = nodeById.get(state.goalId);
      frontierGoalNoteEl.hidden = false;
      frontierGoalNoteEl.innerHTML =
        `✓ Goal popped at <b>f=${goal.f.toFixed(1)}</b> (g=${goal.g.toFixed(1)}, h=0): ` +
        `it was removed from the frontier right here and the search stopped, which is ` +
        `why you won't see it in the list below.`;
    } else {
      frontierGoalNoteEl.hidden = true;
    }

    frontierListEl.innerHTML = "";
    if (items.length === 0) {
      frontierListEl.innerHTML = '<li class="muted">(empty)</li>';
      return;
    }
    items.forEach((n, idx) => {
      const li = document.createElement("li");
      if (idx === 0) li.className = "top";
      li.textContent =
        `${n.current} (${NODE_NAMES[n.current]}), visited {${n.visited.join(",")}}, ` +
        `f=${n.f.toFixed(1)} (g=${n.g.toFixed(1)} + h=${n.h.toFixed(1)})`;
      frontierListEl.appendChild(li);
    });
  }

  // ---------------------------------------------------------------------
  // Stats bar
  // ---------------------------------------------------------------------
  const statsEl = document.getElementById("stats");

  function stat(label, value) {
    return `<div class="stat"><span class="label">${label}</span><span class="value">${value}</span></div>`;
  }

  function renderStats(state) {
    const cur = state.lastId !== null ? nodeById.get(state.lastId) : null;
    const finished = state.goalId !== null;
    statsEl.innerHTML =
      stat("Event", `${cursor} / ${EVENTS.length}`) +
      stat("Nodes expanded", `${state.expanded.size} / ${RESULT.nodesExpanded}`) +
      stat("Nodes generated", `${state.generated.size} / ${RESULT.nodesGenerated}`) +
      stat("Frontier size", state.frontier.length) +
      stat(finished ? "Status" : "Currently", finished ? "Goal reached" : (cur ? `${cur.current} (f=${cur.f})` : "-")) +
      stat("Best cost so far", finished ? `${RESULT.cost.toFixed(1)} km` : (cur ? `${cur.g.toFixed(1)} km` : "-"));
  }

  // ---------------------------------------------------------------------
  // Leaflet map panel
  // ---------------------------------------------------------------------
  const map = L.map("leaflet-map");

  // Esri World Imagery: real satellite/aerial photography, no API key required.
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles &copy; Esri. Source: Esri, Maxar, Earthstar Geographics, and the GIS community",
      maxZoom: 19,
    }
  ).addTo(map);

  // Esri's transparent labels/roads reference layer, overlaid on the imagery
  // above so place names and roads stay legible on top of the satellite photo.
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, pane: "overlayPane" }
  ).addTo(map);

  const latLngs = Object.values(COORDS);
  map.fitBounds(latLngs, { padding: [30, 30] });

  const markers = {};
  for (const [code, [lat, lng]] of Object.entries(COORDS)) {
    const isStart = code === SEARCH_DATA.start;
    const marker = L.circleMarker([lat, lng], {
      radius: 9,
      color: isStart ? "#34c759" : "#0071e3",
      weight: 3,
      fillColor: isStart ? "#34c759" : "#0071e3",
      fillOpacity: 0.9,
    }).addTo(map);
    marker.bindTooltip(`${code}: ${NODE_NAMES[code]}`, { permanent: false });
    markers[code] = marker;
  }

  let routeLayer = null;
  let orderMarkers = [];

  function clearRoute() {
    if (routeLayer) { map.removeLayer(routeLayer); routeLayer = null; }
    orderMarkers.forEach((m) => map.removeLayer(m));
    orderMarkers = [];
  }

  function drawRoute(path) {
    clearRoute();
    const latlngs = path.map((code) => COORDS[code]);
    routeLayer = L.polyline(latlngs, { color: "#ff3b30", weight: 4, opacity: 0.95 }).addTo(map);
    path.forEach((code, i) => {
      const [lat, lng] = COORDS[code];
      const m = L.marker([lat, lng], {
        icon: L.divIcon({
          className: "order-icon",
          html: `<div style="background:#ff3b30;color:#fff;border-radius:50%;width:20px;height:20px;
                 display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:bold;
                 border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.5)">${i}</div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
      }).addTo(map);
      orderMarkers.push(m);
    });
  }

  const routeSummaryEl = document.getElementById("route-summary");

  function renderMap(state) {
    for (const [code, marker] of Object.entries(markers)) {
      const isStart = code === SEARCH_DATA.start;
      marker.setStyle({
        radius: 9,
        weight: 3,
        color: isStart ? "#34c759" : "#0071e3",
        fillColor: isStart ? "#34c759" : "#0071e3",
      });
    }
    const cur = state.lastId !== null ? nodeById.get(state.lastId) : null;
    if (cur && state.goalId === null) {
      markers[cur.current].setStyle({ radius: 13, weight: 3, color: "#ff3b30", fillColor: "#ff3b30" });
    }

    if (state.goalId !== null) {
      drawRoute(RESULT.path);
      routeSummaryEl.innerHTML =
        `<b>Final route:</b> ${RESULT.path.join(" → ")}<br>` +
        `<b>Total distance:</b> ${RESULT.cost.toFixed(1)} km &nbsp;|&nbsp; ` +
        `<b>Nodes expanded:</b> ${RESULT.nodesExpanded} &nbsp;|&nbsp; ` +
        `<b>Nodes generated:</b> ${RESULT.nodesGenerated}`;
    } else {
      clearRoute();
      routeSummaryEl.innerHTML = cur
        ? `Searching… currently expanding <b>${cur.current} (${NODE_NAMES[cur.current]})</b>, ` +
          `having visited {${cur.visited.join(", ")}} so far (g=${cur.g.toFixed(1)} km).`
        : "Search not started yet.";
    }
  }

  // ---------------------------------------------------------------------
  // Master render + controls
  // ---------------------------------------------------------------------
  const scrub = document.getElementById("scrub");
  scrub.max = EVENTS.length;

  function render() {
    const state = computeState(cursor);
    renderTree(state);
    renderFrontierList(state);
    renderStats(state);
    renderMap(state);
    scrub.value = cursor;
  }

  function setCursor(i) {
    cursor = Math.max(0, Math.min(EVENTS.length, i));
    render();
  }

  function stepForward() {
    if (cursor >= EVENTS.length) { pause(); return; }
    setCursor(cursor + 1);
  }
  function stepBack() { pause(); setCursor(cursor - 1); }

  function play() {
    if (playing) return;
    playing = true;
    document.getElementById("btn-play").textContent = "⏸ Pause";
    tick();
  }
  function pause() {
    playing = false;
    document.getElementById("btn-play").textContent = "▶ Play";
    if (timer) { clearTimeout(timer); timer = null; }
  }
  function tick() {
    if (!playing) return;
    if (cursor >= EVENTS.length) { pause(); return; }
    setCursor(cursor + 1);
    const speedVal = Number(document.getElementById("speed").value);
    const delay = Math.max(25, 620 - speedVal * 20);
    timer = setTimeout(tick, delay);
  }

  document.getElementById("btn-reset").addEventListener("click", () => { pause(); setCursor(0); });
  document.getElementById("btn-end").addEventListener("click", () => { pause(); setCursor(EVENTS.length); });
  document.getElementById("btn-fwd").addEventListener("click", () => { pause(); stepForward(); });
  document.getElementById("btn-back").addEventListener("click", stepBack);
  document.getElementById("btn-play").addEventListener("click", () => (playing ? pause() : play()));
  scrub.addEventListener("input", (e) => { pause(); setCursor(Number(e.target.value)); });

  // ---------------------------------------------------------------------
  // Result section: the final answer, independent of the scrub position
  // ---------------------------------------------------------------------
  const resultStatsEl = document.getElementById("result-stats");
  function statBlock(label, value) {
    return `<div class="stat"><span class="label">${label}</span><span class="value">${value}</span></div>`;
  }
  const legs = RESULT.path.length - 1;
  const totalLocations = Object.keys(NODE_NAMES).length;
  const unexplored = RESULT.nodesGenerated - RESULT.nodesExpanded;
  resultStatsEl.innerHTML =
    statBlock("Route", RESULT.path.join(" → ")) +
    statBlock("Total distance", `${RESULT.cost.toFixed(1)} km`) +
    statBlock("Locations visited", `${RESULT.path.length} of ${totalLocations}`) +
    statBlock("Average leg distance", `${(RESULT.cost / legs).toFixed(1)} km`) +
    statBlock("Nodes expanded", RESULT.nodesExpanded) +
    statBlock("Nodes generated", RESULT.nodesGenerated) +
    statBlock("States left unexplored", unexplored);

  // ---------------------------------------------------------------------
  // Section navigation: sticky nav active-state, and a fade-in reveal for
  // each section's heading as it scrolls into view.
  // ---------------------------------------------------------------------
  const scrollContainer = document.getElementById("scroll-container");
  const sections = Array.from(document.querySelectorAll(".page"));
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      document.getElementById(link.dataset.section).scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        navLinks.forEach((l) => l.classList.toggle("active", l.dataset.section === entry.target.id));
      });
    },
    { root: scrollContainer, threshold: 0.5 }
  );
  sections.forEach((s) => sectionObserver.observe(s));

  // ---------------------------------------------------------------------
  // First-launch onboarding: a handful of dismissible tips pointing out
  // where to click to get started. Shown once (tracked in localStorage),
  // and replayable anytime via the "?" button in the nav.
  // ---------------------------------------------------------------------
  const TOUR_SEEN_KEY = "houseTourOnboardingSeenV1";

  const TOUR_STEPS = [
    {
      anchor: () => document.getElementById("btn-play"),
      text: "Press Play to start the A* search animation. Step and Scrub let you move through it by hand.",
      offsetX: -160, // shifted left so tip 2 (Scrub) can sit flush beside it, aligned to the bar
    },
    {
      anchor: () => document.getElementById("scrub"),
      text: "Drag this bar to jump straight to any point in the search.",
    },
    {
      anchor: () => document.querySelector(".nav-links"),
      text: "Jump between the Search, Map, and Result sections anytime using these links.",
    },
    {
      anchor: null,
      text: "Each section holds more below the fold, including the live Frontier list and the final route on the map. Scroll to see everything.",
    },
  ];

  let tourDismissedCount = 0;
  let activeTourCards = [];
  let activeTourSteps = [];

  // Positions every visible tour card flush beneath its anchor element.
  // The Play-button and Scrub-bar tips sit side by side in the same
  // toolbar row: rather than pushing one down when they'd overlap, the
  // Play tip is given a fixed leftward offsetX (see TOUR_STEPS) so both
  // stay flush with the bar instead of one drifting lower than the other.
  function layoutTourCards() {
    activeTourCards.forEach((card, i) => {
      const step = activeTourSteps[i];
      if (!card || !step.anchor) {
        if (card) {
          card.style.left = "50%";
          card.style.bottom = "24px";
          card.style.top = "";
          card.style.transform = "translateX(-50%)";
        }
        return;
      }
      const el = step.anchor();
      if (!el) { card.style.display = "none"; return; }

      const rect = el.getBoundingClientRect();
      const width = card.offsetWidth || 260;
      const top = rect.bottom + 12;
      const rawLeft = rect.left + (step.offsetX || 0);
      const left = Math.min(Math.max(8, rawLeft), Math.max(8, window.innerWidth - width - 8));

      card.style.top = `${top}px`;
      card.style.left = `${left}px`;
      card.style.bottom = "";
      card.style.transform = "";
    });
  }

  function buildTourCard(step, index, total) {
    const card = document.createElement("div");
    card.className = step.anchor ? "tour-card has-anchor" : "tour-card";
    card.innerHTML =
      `<button class="tour-close" aria-label="Dismiss tip">&times;</button>` +
      `<span class="tour-step">Tip ${index + 1} of ${total}</span>` +
      `<p>${step.text}</p>`;
    if (step.offsetX) {
      // keep the pointer arrow visually aimed at the real anchor even
      // though the card itself has been shifted sideways
      card.style.setProperty("--arrow-left", `${22 - step.offsetX}px`);
    }
    document.body.appendChild(card);

    card.querySelector(".tour-close").addEventListener("click", () => {
      const idx = activeTourCards.indexOf(card);
      if (idx !== -1) { activeTourCards[idx] = null; }
      card.remove();
      tourDismissedCount++;
      layoutTourCards();
      if (tourDismissedCount >= TOUR_STEPS.length) {
        try { localStorage.setItem(TOUR_SEEN_KEY, "1"); } catch (e) { /* storage unavailable, ignore */ }
      }
    });

    return card;
  }

  function startTour() {
    activeTourCards.forEach((c) => c && c.remove());
    tourDismissedCount = 0;
    activeTourSteps = TOUR_STEPS;
    activeTourCards = TOUR_STEPS.map((step, i) => buildTourCard(step, i, TOUR_STEPS.length));
    layoutTourCards();
  }

  window.addEventListener("resize", () => layoutTourCards());

  let tourAlreadySeen = false;
  try { tourAlreadySeen = localStorage.getItem(TOUR_SEEN_KEY) === "1"; } catch (e) { tourAlreadySeen = false; }
  if (!tourAlreadySeen) startTour();

  const helpBtn = document.getElementById("btn-help");
  if (helpBtn) helpBtn.addEventListener("click", startTour);

  render();
})();
