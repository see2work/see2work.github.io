import { loadLeaderboard } from "./lib/data.js?release=final-20261127";
import { readState, writeState, shareLink } from "./lib/state.js";
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const measured = (n) => typeof n === "number" && Number.isFinite(n);
const pct = (n) => measured(n) ? n.toFixed(1) + "%" : "—";
const value = (n) => measured(n) ? n.toFixed(1) : "—";
const brandIcons = {
  anthropic: "claude-color", openai: "openai", moonshot: "kimi-color",
  alibaba: "qwen-color", deepseek: "deepseek-color", zhipu: "zhipu-color",
};
const brandIcon = (family) => `assets/icons/brands/${brandIcons[family]}.svg`;
const bands = [
  { max: 30, label: "<30%", token: "plum" },
  { max: 45, label: "30–<45%", token: "rose" },
  { max: 60, label: "45–<60%", token: "clay" },
  { max: 70, label: "60–<70%", token: "amber" },
  { max: Infinity, label: "70–100%", token: "cream" },
];
const band = (n) => measured(n) ? bands.find((b) => n < b.max).token : "missing";
const heat = (n) => `var(--lb-${band(n)})`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const viewOrder = ["chart", "table", "grid"];
const icons = {
  table: '<path d="M3 3h14v14H3zM3 8h14M8 3v14"/>',
  chart:
    '<path d="M3 3v14h14M6 5h10v3H6zM6 11h7v3H6z"/>',
  grid: '<path d="M3 3h4v4H3zM11 3h4v4h-4zM3 11h4v4H3zM11 11h4v4h-4z"/>',
};
const svg = (k) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true">${icons[k]}</svg>`;
function state(data) {
  const p = readState();
  return {
    view: viewOrder.includes(p.get("view"))
      ? p.get("view")
      : "chart",
    metric: p.get("metric")?.toLowerCase() === "allpass" ? "allpass" : "rpr",
    family: (p.get("family") || "")
      .split(",")
      .filter((f) => data.families.some((x) => x.id === f)),
    harness: data.harnesses.some((h) => h.id === p.get("harness"))
      ? p.get("harness")
      : "",
    dir: p.get("dir") === "asc" ? "asc" : "desc",
    sort: [
      "name",
      "harness",
      "metric",
      ...data.domainOrder.map((d) => d.id),
    ].includes(p.get("sort"))
      ? p.get("sort")
      : "metric",
  };
}
export function mountLeaderboard(root, data) {
  let updating = false;
  if (readState().has("config")) writeState({ config: null });
  let s = state(data);
  const field = () => (s.metric === "rpr" ? "rpr" : "allPassPercent");
  const rank = (m) =>
    measured(m[field()]) ? 1 + data.models.filter((x) => measured(x[field()]) && x[field()] > m[field()]).length : "—";
  const best = (domain) =>
    Math.max(...data.models.map((m) => m.domainRpr[domain]).filter(measured));
  function shown() {
    return data.models
      .filter(
        (m) =>
          (!s.family.length || s.family.includes(m.familyId)) &&
          (!s.harness || s.harness === m.harnessId),
      )
      .sort((a, b) => {
        let d;
        if (s.sort === "name") d = a.name.localeCompare(b.name);
        else if (s.sort === "harness") d = a.harness.localeCompare(b.harness);
        else {
          const av = s.sort === "metric" ? a[field()] : a.domainRpr[s.sort];
          const bv = s.sort === "metric" ? b[field()] : b.domainRpr[s.sort];
          // Missing observations stay missing and sort last in both directions.
          if (!measured(av) || !measured(bv)) return Number(!measured(av)) - Number(!measured(bv));
          d = av - bv;
        }
        return (
          (s.dir === "asc" ? d : -d) ||
          b.rpr - a.rpr ||
          a.tableOrder - b.tableOrder
        );
      });
  }
  const identity = (m) =>
    `<span class="results-mark results-mark--${m.familyId}"><img src="${brandIcon(m.familyId)}" width="22" height="22" alt="" loading="lazy"></span><span class="results-name"><strong>${esc(m.name)}</strong><small>${esc(m.harness)}</small></span>`;
  const modelLabel = (m) =>
    `<span class="results-identity">${identity(m)}</span>`;
  const header = () =>
    `<div class="results-toolbar"><div class="results-views" role="radiogroup" aria-label="Leaderboard view">${viewOrder.map((v) => `<button type="button" role="radio" aria-checked="${s.view === v}" tabindex="${s.view === v ? 0 : -1}" data-view="${v}">${svg(v)}${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div><div class="results-sort"><label><span>Rank by</span> <select data-option="metric"><option value="rpr" ${s.metric === "rpr" ? "selected" : ""}>Rubric pass rate</option><option value="allpass" ${s.metric === "allpass" ? "selected" : ""}>All-pass</option></select></label><button type="button" class="results-direction" data-direction aria-label="${s.dir === "desc" ? "Highest first. Switch to lowest first." : "Lowest first. Switch to highest first."}">${s.dir === "desc" ? "↓" : "↑"}</button><button type="button" data-share class="results-share">Share <span aria-hidden="true">↗</span></button></div></div><div class="results-filters"><div class="results-families" role="group" aria-label="Model families"><button type="button" data-family="all" aria-pressed="${!s.family.length}">All families</button>${data.families.map((f) => `<button type="button" data-family="${f.id}" aria-pressed="${s.family.includes(f.id)}"><span class="family-mark family-mark--${f.id}"><img src="${brandIcon(f.id)}" alt="" width="18" height="18"></span>${f.name === "Moonshot" ? "Kimi" : f.name === "Alibaba" ? "Qwen" : f.name === "Zhipu" ? "GLM" : f.name}</button>`).join("")}</div><label class="results-harness"><span class="visually-hidden">Harness</span><select data-option="harness"><option value="">All harnesses</option>${data.harnesses.map((h) => `<option value="${h.id}" ${h.id === s.harness ? "selected" : ""}>${h.name}</option>`).join("")}</select></label></div>`;
  const legend = () => `<div class="matrix-legend" aria-label="Fixed score bands"><span class="matrix-legend-title">Domain RPR</span>${bands.map((b) => `<span class="matrix-legend-bin"><i style="--swatch:var(--lb-${b.token})" aria-hidden="true"></i>${b.label}</span>`).join("")}<span class="matrix-star"><u>Highest</u>, including ties</span></div>`;
  function table(models) {
    return `<div class="results-scroll"><table class="results-table"><caption class="visually-hidden">Reported model and harness results on 120 tasks. Ranks are global.</caption><thead><tr><th scope="col">Rank</th><th scope="col"><button data-sort="name">Model <span aria-hidden="true">↕</span></button></th><th scope="col"><button data-metric="rpr">Rubric pass rate <span aria-hidden="true">${s.metric === "rpr" ? "↓" : "↕"}</span></button></th><th scope="col"><button data-metric="allpass">All-pass <span aria-hidden="true">${s.metric === "allpass" ? "↓" : "↕"}</span></button></th></tr></thead><tbody>${models.map((m) => `<tr data-row="${m.id}"><td class="results-rank">${String(rank(m)).padStart(2, "0")}</td><th scope="row">${modelLabel(m)}</th><td class="results-number"><span class="results-mini-bar" aria-hidden="true" style="--value:${measured(m.rpr) ? m.rpr : 0}%;--bar:${heat(m.rpr)}"></span><strong>${pct(m.rpr)}</strong></td><td class="results-number results-complete"><strong>${pct(m.allPassPercent)}</strong><span>${m.allPassCount ?? "—"} / 120 tasks</span></td></tr>`).join("")}</tbody></table></div>`;
  }
  function chart(models) {
    const allpass = s.metric === "allpass";
    return `<div class="score-chart-caption"><p>${allpass ? "Every criterion. One complete task." : "How much of the work passes?"}</p><span>${allpass ? "All-pass: fully passed tasks / 120" : "RPR: passed rubric criteria / all criteria"}</span></div><div class="score-chart"><div class="score-chart-axis" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>${models.map((m, i) => `<div class="score-row paired-row" data-row="${m.id}"><div class="score-identity"><span class="results-rank">${String(rank(m)).padStart(2, "0")}</span>${modelLabel(m)}</div><div class="score-track" aria-label="${esc(m.name)}: ${pct(m[field()])} ${allpass ? `All-pass, ${m.allPassCount ?? "—"} of 120 tasks` : "rubric pass rate"}"><div class="score-grid" aria-hidden="true"></div><span class="score-bar" style="--score:${measured(m[field()]) ? m[field()] : 0}%;--bar:${allpass ? "var(--lb-clay)" : heat(m.rpr)};--delay:${i * 28}ms" aria-hidden="true"></span><span class="score-value" style="--score:${measured(m[field()]) ? m[field()] : 0}%">${pct(m[field()])}${allpass ? `<small>${m.allPassCount ?? "—"} / 120</small>` : ""}</span></div></div>`).join("")}</div><p class="results-note">Both metrics use a 0–100% scale. ${allpass ? "A task passes only when every criterion passes." : "Bar colors use the same fixed score bands as the grid."} Ranks remain global under filtering.</p>`;
  }
  function matrix(models) {
    const headings = data.domainOrder.map((d) => `<th scope="col" data-column="${d.id}"><button type="button" data-sort="${d.id}" aria-label="Sort by ${d.label} domain RPR" title="${d.label}"><span class="domain-label-full">${d.label}</span><span class="domain-label-short" aria-hidden="true">${({ media: "Med", health: "Hlth" })[d.id] || d.tableLabel.replace(".", "")}</span></button></th>`).join("");
    const rows = models.map((m, r) => {
      const cells = data.domainOrder.map((d, c) => {
        const v = m.domainRpr[d.id], highest = measured(v) && v === best(d.id);
        const description = `${m.name}, ${d.label}: ${measured(v) ? pct(v) + " domain RPR" : "not reported"}${highest ? ", highest including ties" : ""}`;
        return `<td><span class="matrix-cell matrix-cell--${band(v)} ${highest ? "is-highest" : ""}" data-cell="${r},${c}" data-cell-config="${m.id}" data-domain="${d.id}" style="--heat:${heat(v)}" title="${esc(description)}"><span>${value(v)}</span>${highest ? '<i aria-hidden="true"></i>' : ""}</span></td>`;
      }).join("");
      return `<tr data-row="${m.id}"><th scope="row"><div class="matrix-model"><span class="matrix-rank">${String(rank(m)).padStart(2, "0")}</span>${modelLabel(m)}</div></th><td class="matrix-overall"><strong>${value(m.rpr)}</strong></td>${cells}</tr>`;
    }).join("");
    return `<div class="matrix-top">${legend()}</div>${s.metric === "allpass" ? '<p class="matrix-warning">Domain All-pass is not reported. Cells show domain RPR; row order follows overall All-pass.</p>' : ""}<div class="results-scroll matrix-scroll"><table class="results-matrix"><caption class="visually-hidden">Overall and nine-domain rubric pass rates. Five fixed score bands from below 30% to 70–100%. Underlines mark global highest domain values including ties.</caption><colgroup><col class="matrix-model-col"><col class="matrix-overall-col">${data.domainOrder.map(() => '<col class="matrix-domain-col">').join("")}</colgroup><thead><tr><th scope="col">Model</th><th scope="col" class="matrix-overall-head"><button type="button" data-metric="rpr">Overall<span>RPR</span></button></th>${headings}</tr></thead><tbody>${rows}</tbody></table></div><p class="matrix-readout">Underlined values lead their domain, including ties.</p>`;
  }
  function scatter(models) {
    const points = models.map((m) => {
      const x = 70 + ((m.rpr - 35) / 45) * 785, y = 270 - m.allPassPercent * 14;
      return `<g class="scatter-point" role="img" aria-label="${esc(m.name)}, ${pct(m.rpr)} RPR, ${pct(m.allPassPercent)} All-pass"><title>${esc(m.name)}: ${pct(m.rpr)} / ${pct(m.allPassPercent)}</title><circle style="--point:${heat(m.rpr)}" cx="${x}" cy="${y}" r="5"/></g>`;
    }).join("");
    return `<details class="results-distribution"><summary>Inspect the overall distribution <span>RPR × All-pass</span></summary><div class="scatter-wrap"><svg class="results-scatter" viewBox="0 0 900 320" role="img" aria-label="Each point is a model–harness configuration. Horizontal: RPR 35–80%. Vertical: All-pass 0–15%.">${[0, 5, 10, 15].map((v) => `<path d="M70 ${270 - v * 14}H855" class="scatter-grid"/><text x="55" y="${275 - v * 14}" text-anchor="end">${v}%</text>`).join("")}${[40, 50, 60, 70, 80].map((v) => `<text x="${70 + ((v - 35) / 45) * 785}" y="294" text-anchor="middle">${v}%</text>`).join("")}<text x="70" y="26">All-pass</text><text x="855" y="316" text-anchor="end">Rubric pass rate</text>${points}</svg></div></details>`;
  }
  function render(animate = false) {
    const models = shown(),
      focus = document.activeElement?.closest(
        "button[data-view],[data-family],[data-option]",
      );
    const focusKey = focus
        ? ["view", "family", "option"].find((k) => focus.dataset[k])
        : null,
      focusValue = focusKey ? focus.dataset[focusKey] : null;
    root.className = "results-instrument";
    root.dataset.animate = String(animate && !reduced.matches);
    root.dataset.view = s.view;
    root.dataset.ready = "true";
    root.innerHTML =
      header() +
      `<div class="results-context"><p><b>${models.length}</b> configurations <span> / </span> 120 tasks <span> / </span> Default reasoning</p><button data-reset type="button" ${!s.family.length && !s.harness ? "disabled" : ""}>Reset filters</button></div>` +
      `<div class="results-view">${models.length ? { table, chart, grid: matrix }[s.view](models) : '<div class="results-empty"><h3>No matching configurations.</h3><p>Clear a family or harness filter to see the reported results.</p><button type="button" class="button button--quiet" data-reset>Reset filters</button></div>'}</div>${scatter(models.filter((m) => measured(m.rpr) && measured(m.allPassPercent)))}<p class="results-footnote">Single-run observations of model + harness systems. Global ranks retain ties under filtering. Per-task and per-scenario model scores are not published. <a href="assets/papers/完整版paper.pdf#page=6">Paper Table 2 ↗</a></p>`;
    if (focusKey)
      root
        .querySelector(`[data-${focusKey}="${CSS.escape(focusValue)}"]`)
        ?.focus({ preventScroll: true });
    if (animate && !reduced.matches)
      root.querySelector(".results-view").animate(
        [
          { opacity: 0.4, transform: "translateY(5px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 240, easing: "cubic-bezier(.2,.7,.2,1)" },
      );
  }
  function change(patch, animate = false) {
    updating = true;
    writeState(patch);
    updating = false;
    s = state(data);
    render(animate);
  }
  root.addEventListener("change", (e) => {
    const key = e.target.dataset.option;
    if (key)
      change(
        {
          [key]: e.target.value,
          ...(key === "metric" ? { sort: "metric" } : {}),
        },
        true,
      );
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.view) change({ view: b.dataset.view }, true);
    else if (b.dataset.metric)
      change({ metric: b.dataset.metric, sort: "metric" }, true);
    else if (b.dataset.sort) {
      change(
        {
          sort: b.dataset.sort,
          dir: s.sort === b.dataset.sort && s.dir === "desc" ? "asc" : "desc",
        },
        true,
      );
    } else if (b.hasAttribute("data-direction"))
      change({ dir: s.dir === "desc" ? "asc" : "desc" }, true);
    else if (b.hasAttribute("data-reset"))
      change({ family: null, harness: null }, true);
    else if (b.hasAttribute("data-share")) shareLink();
    else if (b.dataset.family) {
      const f = b.dataset.family;
      change(
        {
          family:
            f === "all"
              ? null
              : (s.family.includes(f)
                  ? s.family.filter((x) => x !== f)
                  : [...s.family, f]
                ).join(","),
        },
        true,
      );
    }
  });
  root.addEventListener("keydown", (e) => {
    const v = e.target.closest("button[data-view]");
    if (v && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const views = viewOrder,
        i = (views.indexOf(s.view) + (e.key === "ArrowRight" ? 1 : 2)) % 3;
      change({ view: views[i] }, true);
      root.querySelector(`[data-view="${views[i]}"]`).focus();
    }
  });
  const restore = () => {
    if (updating) return;
    const next = state(data);
    if (JSON.stringify(s) !== JSON.stringify(next)) {
      s = next;
      render();
    }
  };
  window.addEventListener("popstate", restore);
  window.addEventListener("see2work:statechange", restore);
  render();
  return {
    destroy() {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("see2work:statechange", restore);
    },
  };
}
const root = document.getElementById("leaderboard-root");
if (root)
  loadLeaderboard()
    .then((data) => mountLeaderboard(root, data))
    .catch(() => {
      root.innerHTML =
        '<p>Leaderboard could not load. Reload the page or read <a href="assets/papers/完整版paper.pdf#page=6">Table 2 in the paper</a>.</p>';
    });
