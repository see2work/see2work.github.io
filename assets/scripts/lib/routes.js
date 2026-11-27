import { readState, writeState } from "./state.js";
const sections = {
  home: ["overview", "why-see2work", "leaderboard", "home-tasks"],
  tasks: ["tasks"],
  leaderboard: ["leaderboard"],
  analysis: ["findings", "evidence", "method"],
  run: ["run"],
  resources: ["resources"],
};
const legacy = {
  top: "home",
  overview: "home",
  leaderboard: "leaderboard",
  tasks: "tasks",
  findings: "analysis",
  method: "analysis",
  evidence: "analysis",
  compare: "home",
  "work-demand": "home",
  "why-see2work": "home",
  run: "run",
  resources: "resources",
};
let current;
export function navigate(page, anchor = "") {
  if (["compare", "work-demand"].includes(anchor)) { page = "home"; anchor = "why-see2work"; }
  if (page === "results") page = "leaderboard";
  if (page === "research") page = "analysis";
  if (!sections[page]) return;
  const url = new URL(location.href);
  url.searchParams.set("page", page);
  url.hash = anchor;
  history.pushState({ ...history.state, see2work: true }, "", url);
  window.dispatchEvent(new Event("popstate"));
  apply(true);
}
function apply(scroll = false) {
  if (["#compare", "#work-demand"].includes(location.hash)) {
    const url = new URL(location.href);
    url.searchParams.set("page", "home");
    url.hash = "why-see2work";
    history.replaceState(history.state, "", url);
  }
  const params = readState();
  let page = params.get("page");
  if (page === "results") page = "leaderboard";
  if (page === "research") page = "analysis";
  if (!sections[page]) page = legacy[location.hash.slice(1)] || "home";
  const changed = current !== page;
  current = page;
  document.body.dataset.page = page;
  const shown = new Set(sections[page]);
  for (const id of new Set(Object.values(sections).flat())) {
    const n = document.getElementById(id);
    if (n) n.hidden = !shown.has(id);
  }
  document.querySelectorAll("[data-page]").forEach((a) => {
    if (a.classList.contains("site-nav__link")) {
      if (a.dataset.page === page) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  });
  document.querySelector(".site-nav")?.classList.remove("is-open");
  document
    .querySelector(".mobile-nav-toggle")
    ?.setAttribute("aria-expanded", "false");
  let sub = document.querySelector(".research-subnav");
  if (!sub) {
    sub = document.createElement("nav");
    sub.className = "research-subnav";
    sub.setAttribute("aria-label", "Analysis sections");
    sub.innerHTML = [
      ["findings", "What we found"],
      ["evidence", "Inside a task"],
      ["method", "How we evaluate"],
    ]
      .map(
        ([id, label]) =>
          `<a href="?page=analysis#${id}" data-page="analysis" data-anchor="${id}">${label}</a>`,
      )
      .join("");
    document.querySelector("main").prepend(sub);
  }
  sub.hidden = page !== "analysis";
  // Anchors must clear both sticky navigation rows, including their mobile heights.
  document.documentElement.style.scrollPaddingTop =
    document.querySelector(".site-header").offsetHeight +
    (page === "analysis" ? sub.offsetHeight : 0) +
    16 +
    "px";
  const label = document.getElementById("activity-label");
  if (label)
    label.textContent = {
      home: "The working stage",
      tasks: "120 tasks to explore",
      results: "9 configurations",
      analysis: "Follow the evidence",
      run: "Run See2Work",
      resources: "The research archive",
    }[page];
  window.dispatchEvent(new CustomEvent("see2work:route", { detail: { page } }));
  if (scroll || changed)
    requestAnimationFrame(() => {
      const target = document.getElementById(location.hash.slice(1));
      if (target && !target.hidden && location.hash !== "#top")
        target.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    });
}
document.addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const a = e.target.closest("a");
  if (!a) return;
  let page = a.dataset.page,
    anchor = a.dataset.anchor || "";
  if (!page && a.getAttribute("href")?.startsWith("#")) {
    anchor = a.hash.slice(1);
    page = legacy[anchor];
  }
  if (page) {
    e.preventDefault();
    navigate(page, anchor);
  }
});
document.querySelector(".mobile-nav-toggle")?.addEventListener("click", (e) => {
  const open = document.querySelector(".site-nav").classList.toggle("is-open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
// A task drawer adds a history entry on the same page. Its Back/close event
// must keep the reader's position; explicit navigation and hash changes scroll.
window.addEventListener("popstate", () => apply());
window.addEventListener("hashchange", () => apply(true));
window.addEventListener("see2work:story-ready", () => apply());
window.addEventListener("see2work:statechange", () => apply());
// Normalize legacy anchor URLs without discarding filters or task state.
if (!readState().has("page") && legacy[location.hash.slice(1)]) {
  const u = new URL(location.href);
  u.searchParams.set("page", legacy[u.hash.slice(1)]);
  history.replaceState(history.state, "", u);
}
apply();

window.addEventListener("resize", () => apply());
