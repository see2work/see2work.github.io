import { loadCatalog } from "./lib/data.js?release=final-20261127";
import { readState, writeState, taskURL } from "./lib/state.js";
import { stations, layout } from "./studio/manifest.js?release=final-20261127";
import { mountFeaturedDossier, stopFeaturedMedia } from "./featured-dossier.js";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.getElementById("working-studio"),
  stage = root.querySelector(".studio-stage"),
  controls = document.getElementById("studio-controls"),
  tray = document.getElementById("studio-tray");
let renderer = null,
  tasks = [],
  index = 0,
  rail = 0,
  preview = -1,
  paused = reduced.matches,
  opened = false,
  drag = null,
  raf = 0,
  dwell = 0,
  entrance = 0,
  positions = [],
  ready = false;
const buttons = stations.map((s, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "station-button";
  b.dataset.station = s.key;
  b.style.setProperty("--station-color", s.color);
  b.tabIndex = i === 0 ? 0 : -1;
  b.setAttribute(
    "aria-label",
    `${s.name}, ${s.count} tasks. Open ${s.role.toLowerCase()}'s task tray.`,
  );
  b.setAttribute("aria-pressed", String(i === 0));
  b.innerHTML = `<span>${s.label}</span>`;
  controls.append(b);
  return b;
});
function updatePoster() {
  const source = stage.querySelector("picture source");
  source.srcset = "assets/images/studio/poster-mobile.webp";
}
function arrangement() {
  updatePoster();
  positions = layout(stage.clientWidth, stage.clientHeight);
  buttons.forEach((b, i) => {
    b.style.left = positions[i].x + "px";
    b.style.top = positions[i].y + "px";
  });
  placeLamp(rail);
}
function railPoint(value) {
  const a = Math.min(7, Math.floor(value)),
    t = value - a,
    p = positions[a],
    q = positions[a + 1];
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}
function placeLamp(value) {
  rail = Math.max(0, Math.min(8, value));
  if (!positions.length) return;
  const p = railPoint(rail), beam = document.getElementById("studio-beam");
  beam.style.left = p.x + "px";
  beam.style.height = (p.y + 180) + "px";
  beam.dataset.rail = rail.toFixed(3);
  renderer?.setRail(rail);
}

function glide(to, duration = 420) {
  cancelAnimationFrame(raf);
  if (paused || reduced.matches) {
    placeLamp(to);
    return;
  }
  const from = rail,
    start = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - start) / duration),
      e = 1 - (1 - p) ** 3;
    placeLamp(from + (to - from) * e);
    if (p < 1) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
function caption(i) {
  const s = stations[i];
  document.getElementById("studio-caption").innerHTML =
    `<span class="studio-caption__number">${String(i + 1).padStart(2, "0")} / 09</span><strong>${s.name}</strong><span>${s.count} tasks to inspect</span>`;
}
function select(
  i,
  { focus = false, commit = true, play = true, move = true } = {},
) {
  i = Math.max(0, Math.min(8, i));
  const old = index;
  index = i;
  preview = -1;
  clearTimeout(dwell);
  clearTimeout(entrance);
  buttons.forEach((b, j) => {
    b.tabIndex = j === i ? 0 : -1;
    b.setAttribute("aria-pressed", String(j === i));
  });
  caption(i);
  renderer?.select(i, { play: play && !paused });
  if (move)
    glide(i, (old === 4 && i === 5) || (old === 5 && i === 4) ? 500 : 420);
  if (focus) buttons[i].focus({ preventScroll: true });
  if (commit) writeState({ station: stations[i].key });
  if (opened) renderTray();
}
function stopEntrance() {
  clearTimeout(entrance);
}
function openTray(i = index, { history = true, play = true, focus = true } = {}) {
  stopEntrance();
  select(i, { commit: false, play, move: play });
  if (!play) placeLamp(i);
  opened = true;
  root.classList.add("is-detail");
  tray.hidden = false;
  root.querySelector(".studio-mobile-nav").hidden = true;
  renderer?.setDetail(true);
  renderTray();
  if (focus) tray.querySelector("h2")?.focus({ preventScroll: true });
  if (history) {
    writeState({ station: stations[i].key, tray: "1" }, { push: true });
    window.history.replaceState(
      { ...window.history.state, studioTrayEntry: true },
      "",
    );
  }
  if (play && !reduced.matches)
    tray.animate(
      [
        { opacity: 0.3, transform: "translateY(12px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
}
function closeTray({ history = true, focus = true } = {}) {
  stopFeaturedMedia(tray);
  opened = false;
  root.classList.remove("is-detail");
  tray.hidden = true;
  root.querySelector(".studio-mobile-nav").hidden = true;
  renderer?.setDetail(false);
  arrangement();
  if (history) {
    if (window.history.state?.studioTrayEntry) window.history.back();
    else writeState({ tray: "0" });
  }
  if (focus) buttons[index].focus({ preventScroll: true });
}
function renderTray() {
  const s = stations[index],
    task = tasks.find((t) => t.task_id === s.seed);
  if (!task) {
    tray.innerHTML =
      "<p>The task catalog could not load. Reload this page to inspect the tasks.</p>";
    return;
  }
  mountFeaturedDossier(tray, { station: s, task, index });
  updatePoster();
  root.querySelector("[data-studio-position]").textContent = `${index + 1} / 9`;
  root.querySelector("[data-studio-prev]").disabled = index === 0;
  root.querySelector("[data-studio-next]").disabled = index === 8;
}
root.addEventListener("click", (e) => {
  const task = e.target.closest("[data-studio-task]");
  if (task) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    stopFeaturedMedia(tray);
    window.dispatchEvent(
      new CustomEvent("see2work:task-open", {
        detail: { taskId: task.dataset.studioTask },
      }),
    );
    return;
  }
  if (e.target.closest("[data-close],[data-studio-close]")) closeTray();
  if (e.target.closest("[data-studio-prev]")) {
    select(index - 1);
    renderer?.setDetail(true);
  }
  if (e.target.closest("[data-studio-next]")) {
    select(index + 1);
    renderer?.setDetail(true);
  }
  if (e.target.closest("[data-all-tasks]")) {
    writeState({
      page: "tasks",
      domain: stations[index].key,
      q: null,
      scenario: null,
      difficulty: null,
    });
    window.dispatchEvent(new Event("popstate"));
    window.scrollTo({ top: 0, behavior: "instant" });
  }
});
buttons.forEach((b, i) => {
  b.addEventListener("click", () => openTray(i));
  b.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || opened || drag) return;
    stopEntrance();
    clearTimeout(dwell);
    preview = i;
    caption(i);
  });
  b.addEventListener("pointerleave", () => {
    clearTimeout(dwell);
    preview = -1;
    caption(index);
  });
  b.addEventListener("keydown", (e) => {
    let next = i;
    const p = positions[i],
      row = positions.map((q,j) => ({...q,j})).filter(q => q.row === p.row).sort((a,b) => a.x-b.x).map(q => q.j);
    if (e.key === "ArrowRight")
      next = row[Math.min(row.length - 1, row.indexOf(i) + 1)];
    else if (e.key === "ArrowLeft") next = row[Math.max(0, row.indexOf(i) - 1)];
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const other = positions.map((q,j)=>({...q,j})).filter(q => q.row === p.row + (e.key === "ArrowUp" ? -1 : 1));
      if (other.length) next = other.reduce((best,q) => Math.abs(q.x-p.x) < Math.abs(best.x-p.x) - .01 ? q : best).j;
    } else if (e.key === "Home") next = e.ctrlKey ? 0 : row[0];
    else if (e.key === "End") next = e.ctrlKey ? 8 : row.at(-1);
    else return;
    e.preventDefault();
    select(next, { focus: true });
  });
});
document.addEventListener(
  "pointermove",
  (e) => {
    if (
      e.pointerType === "touch" ||
      paused ||
      document.querySelector("dialog[open]")
    )
      return;
    const rect = stage.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    renderer?.setGaze({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  },
  { passive: true },
);
document.documentElement.addEventListener("pointerleave", () =>
  renderer?.setGaze(null),
);
function motion() {
  const b = document.getElementById("studio-motion");
  b.textContent = paused ? "Resume motion" : "Pause motion";
  b.setAttribute("aria-pressed", String(paused));
  renderer?.setPaused(paused || !!document.querySelector("dialog[open]"));
  if (paused) {
    stopFeaturedMedia(tray);
    cancelAnimationFrame(raf);
    clearTimeout(entrance);
    placeLamp(index);
  }
}
document.getElementById("studio-motion").addEventListener("click", () => {
  paused = !paused;
  motion();
});
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  motion();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && opened && !document.querySelector("dialog[open]")) {
    e.preventDefault();
    closeTray();
  }
});
new MutationObserver(() =>
  renderer?.setPaused(paused || !!document.querySelector("dialog[open]")),
).observe(document.body, {
  subtree: true,
  attributes: true,
  attributeFilter: ["open"],
});
new ResizeObserver(() => {
  arrangement();
  if (opened)
    root.querySelector(".studio-mobile-nav").hidden = true;
}).observe(stage);
function restore() {
  const p = readState(),
    i = stations.findIndex((s) => s.key === p.get("station"));
  if (i >= 0) {
    cancelAnimationFrame(raf);
    select(i, { commit: false, play: false, move: false });
    placeLamp(i);
  }
  // Show the featured example on first home entry; an explicit close stays closed.
  const showTray = p.get("tray") === "1" ||
    (!p.has("tray") && document.body.dataset.page === "home");
  if (showTray) {
    if (ready && !opened) openTray(index, { history: false, play: false, focus: false });
  } else if (opened) closeTray({ history: false, focus: false });
}
window.addEventListener("popstate", restore);
window.addEventListener("see2work:route", (e) => {
  if (e.detail.page === "home") {
    arrangement();
    if (!opened) restore();
    renderer?.setPaused(paused);
  } else renderer?.setPaused(true);
});
arrangement();
motion();
restore();
stage.dataset.previewReady = "true";
// Catalogue and rendering are independent: the cast can appear while task data loads.
loadCatalog().then((data) => {
  tasks = data;
  ready = true;
  restore();
  if (opened) renderTray();
}).catch(() => {
  tray.innerHTML = "<p>The catalog could not load. Please reload to inspect the tasks.</p>";
});
let mounting = false;
async function startRenderer() {
  if (mounting) return;
  mounting = true;
  try {
    const [{ mountStage }] = await Promise.all([
      import("./studio/stage.js"),
      // Let the tiny, correctly positioned cast paint before geometry and shaders initialize.
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    ]);
    renderer = mountStage(stage, { initialSelection: index, initiallyPaused: paused });
    renderer.setPaused(paused);
    renderer.select(index, { play: false });
    renderer.setRail(index);
    if (opened) renderer.setDetail(true);
    window.__studio = { renderer, stations, select, openTray, closeTray };
  } catch (error) {
    console.warn("[studio] Static poster retained:", error.message);
    stage.dataset.renderer = "poster";
  }
}
window.addEventListener("see2work:route", e => {
  if (e.detail.page === "home") startRenderer();
});
requestAnimationFrame(() => {
  if (document.body.dataset.page === "home") startRenderer();
});
