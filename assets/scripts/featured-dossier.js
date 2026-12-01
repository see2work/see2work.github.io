/** Nine source-backed commissions. Previews are excerpts, never task outputs. */
import { taskURL } from "./lib/state.js";
const ASSETS = "assets/media/featured/";
const PAPER = "assets/papers/完整版paper.pdf";
const esc = (value = "") => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const source = (file, label, url, preview) => ({ file, label, url, preview });
const time = seconds => {
  const fraction = Number.isInteger(seconds) ? 0 : 2;
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${(seconds % 60).toFixed(fraction).padStart(fraction ? 5 : 2, "0")}`;
};
export const featuredDossiers = {
  "historical-city-reconstruction": {
    title: "Rebuild a 1936 Beijing street",
    brief: "Turn period recordings and dated maps into an editable street scene, a walkthrough and a historical design record.",
    poster: "media-paper.webp", posterKind: "Paper task illustration", posterAlt: "Historical Beijing reconstruction task illustrated with period street footage in the See2Work paper",
    video: { key: "media", file: "huntley-peking-1000323.mp4", label: "Huntley Film Archives · Peking", url: "https://www.youtube.com/watch?v=iFxhFj-5po8", start: 48, end: 62 },
    evidence: [source("london-charter.pdf", "The London Charter · version 2.1", "https://londoncharter.org/fileadmin/templates/main/docs/london_charter_2_1_en.pdf", "london-charter-preview.webp")],
  },
  "v200-144": {
    title: "Coach AAC communication partners",
    brief: "Use acted communication examples to make a partner-training film and an accessible prompt card for staff rehearsal.",
    poster: "health-paper.webp", posterKind: "Paper task illustration", posterAlt: "Assistive communication task card from the See2Work paper showing partner interaction examples",
    video: { key: "health", file: "Interaction-examples.mp4", label: "AssistiveWare · acted interaction examples", url: "https://www.youtube.com/watch?v=ZsqblGI5OHA", start: 126, end: 150 },
    evidence: [source("Learn-AAC.pdf", "AssistiveWare · Learn AAC guide", "https://download.assistiveware.com/assistiveware/files/Learn-AAC-guide-English.pdf", "learn-aac-preview.webp")],
  },
  "regression-testing": {
    title: "Reproduce an OBS capture defect",
    brief: "Reconstruct filmed Window Capture failures and verify a repeatable regression suite against two OBS Studio builds.",
    poster: "software-paper.webp", posterKind: "Paper task illustration", posterAlt: "OBS Studio capture regression task card from the See2Work paper with recorded software failure views",
    video: { key: "software", file: "crop-transform.mp4", label: "OBS Studio · issue recording", url: "https://github.com/obsproject/obs-studio/assets/1467366/4addc91b-2eb7-4155-89aa-41a7655195ea", start: 0, end: 17.65 },
    evidence: [source("CropPad_Issue_Test__Scenes_Collection.zip", "Customer scene collection · OBS issue #8877", "https://github.com/obsproject/obs-studio/files/11709815/CropPad_Issue_Test__Scenes_Collection.zip"), source("OBS_current_log_file_2023-06-11.01-08-25.txt", "Recorded customer session log", "https://github.com/obsproject/obs-studio/files/11713505/OBS_current_log_file_2023-06-11.01-08-25.txt")],
  },
  "v200-165": {
    title: "Redesign a school-street crossing",
    brief: "Connect the Park Lane street film with council policy to propose a crossing layout and editable time-of-day plan.",
    poster: "architecture-paper.webp", posterKind: "Paper task illustration", posterAlt: "Park Lane school street crossing task card from the See2Work paper showing street footage and timing evidence",
    video: { key: "architecture", file: "Park_Lane2021.mp4", label: "Reading Borough Council · Park Lane", url: "https://www.youtube.com/watch?v=Excp8hORMD0", start: 56, end: 72 },
    evidence: [source("Park_Lane2022.html", "Reading Borough Council · school-street policy", "https://www.reading.gov.uk/vehicles-roads-and-transport/travel-to-school/school-streets/permanent-school-streets/park-lane-primary-school-street-consultation/")],
  },
  "opening-ceremony-rehearsal": {
    title: "Rehearse an opening ceremony",
    brief: "Use parade recordings to plan entrances, shared-space changeovers and a late-deck contingency for a simulated community event.",
    poster: "business-frame.webp", posterKind: "Source video frame · 22:14", posterAlt: "A frame from the NDP 2024 grandstand show recording used as ceremony production evidence",
    video: { key: "business", file: "grandstand-show.mp4", label: "NDP 2024 · grandstand show recording", url: "https://www.youtube.com/watch?v=MRl4NjxdiDY", start: 1330, end: 1350 },
    evidence: [source("morton-theatre-2024.pdf", "Morton Theatre · September 2024 technical rider", "https://static1.squarespace.com/static/5878ef04db29d641c1997e2f/t/66e1f3a9819561631a4ad2f8/1726084009736/UPDATED%2B-%2B9-11-24%2B-%2BTechnical%2BRider%2B-%2BMorton%2BTheatre.pdf", "morton-theatre-preview.webp")],
  },
  "multi-source-incident-reconstruction": {
    title: "Reconstruct a bridge incident",
    brief: "Reconcile independent views and vessel records into a traceable reconstruction of the Dali’s final approach to the Key Bridge.",
    poster: "law-paper.webp", posterKind: "Paper evidence panel · Figure S1(a)", posterAlt: "Harbor camera view of the Francis Scott Key Bridge reproduced as source evidence in Figure S1 of the paper",
    video: { key: "law", file: "harbor-camera.mp4", label: "Dali incident · harbor camera", url: "https://www.youtube.com/watch?v=mULzspJZuf8", start: 320, end: 340 },
    evidence: [source("See2Work · Figure S1.pdf", "Paper · source views and reconstruction trace", `${PAPER}#page=14`, "bridge-paper-preview.webp"), source("vdr-and-other-electronic-data.csv", "NTSB docket · native vessel record", "https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=csv&FileName=7+-+VOYAGE+DATA+RECORDER+AND+OTHER+ELECTRONIC+DATA+%E2%80%93+ATTACHMENT+1+TABULAR+DATA-Rel.csv&ID=19000870")],
  },
  "valorant-team-tactical-review": {
    title: "Review VALORANT team tactics",
    brief: "Compare LOUD–EDG and GE–EDG match evidence to build a coach-ready review, tactical playbook and practice plan.",
    poster: "education-paper.webp", posterKind: "Paper task illustration", posterAlt: "VALORANT tactics card from the See2Work paper showing LOUD and GE match evidence against EDG",
    video: { key: "education", file: "loud-edg-map1-lotus.mp4", label: "LOUD vs EDG · map 1, Lotus", url: "https://www.bilibili.com/video/BV199h969EbR/?p=2", start: 520, end: 540 },
    evidence: [source("ge-edg-map1-summit.mp4", "Comparison recording · GE vs EDG, map 1", "https://www.bilibili.com/video/BV1Nsa26sEU1/?p=2"), source("beginners-guide-2024.html", "Riot Games · VALORANT game reference", "https://playvalorant.com/en-us/news/announcements/beginners-guide/")],
  },
  "v100-023": {
    title: "Catalogue Yellowstone flood footage",
    brief: "Match observed flood impacts to public geographic records and assemble a reusable catalogue with an illustrated offline review.",
    poster: "science-frame.webp", posterKind: "Source video frame · 00:28", posterAlt: "National Park Service footage of the June 2022 Yellowstone flood impacts",
    video: { key: "science", file: "June2022_flood_original.mp4", label: "National Park Service · June 2022 flood", url: "https://www.nps.gov/nps-audiovideo/audiovideo/6c5f5741-1930-4ff6-9740-f24e571e45011080p.mp4", start: 24, end: 44 },
    evidence: [source("NPS_layer_schema.json", "National Park Service · public roads feature layer", "https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Roads/FeatureServer/0?f=pjson"), source("NPS_flood_video_catalog.html", "National Park Service · original video catalogue", "https://www.nps.gov/media/video/view.htm?id=62FEFC5A-F12D-44BA-AC26-AE6ACDA14AA0")],
  },
  "footwear-design": {
    title: "Design a city-commuter shoe",
    brief: "Study entry, fit and flex in reference shoes, then develop an editable concept and a coordinated prototype handoff.",
    poster: "product-frame.webp", posterKind: "Source video frame · 01:04", posterAlt: "Nike Go FlyEase mechanism demonstrated in the original Behind the Design film",
    video: { key: "product", file: "go-flyease-design.mp4", label: "Nike · Go FlyEase, Behind the Design", url: "https://www.youtube.com/watch?v=ZTRsiWa79rY", start: 60, end: 80 },
    evidence: [source("poron-vive-15c-097.pdf", "PORON VIVE · material reference sheet", "https://grogangroup.com/download.sbcms?id=2621", "poron-vive-preview.webp"), source("shoes.stl", "Ricca · reference shoe-last source", "https://github.com/riccca/shoes_last_data/blob/main/shoes.stl")],
  },
};
const format = file => file.split(".").pop().toUpperCase();
const icon = file => `<span class="dossier-file-icon" aria-hidden="true"><svg viewBox="0 0 24 28"><path d="M4 1h10l6 6v19H4zM14 1v7h6"/></svg><b>${esc(format(file).slice(0, 5))}</b></span>`;
const row = (file, label, body, attrs = "") => `<details class="dossier-file" ${attrs}><summary>${icon(file)}<span class="dossier-file-copy"><strong>${esc(file)}</strong><small>${esc(label)}</small></span><span class="dossier-chevron" aria-hidden="true">⌄</span></summary><div class="dossier-file-body">${body}</div></details>`;
const sourceLink = (url, label = "Open original source") => `<a class="dossier-source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`;
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7z"/></svg>';
const briefCache = new Map();
let activeHost = null;

export function stopFeaturedMedia(host = activeHost) {
  if (!host) return;
  host.querySelectorAll("video,audio").forEach(media => media.pause());
  host.querySelectorAll("iframe[data-featured-player]").forEach(frame => frame.remove());
  if (!host.querySelector(".dossier-player video")) {
    const player = host.querySelector(".dossier-player"), poster = host.querySelector(".dossier-poster");
    if (player) player.hidden = true;
    if (poster) poster.hidden = false;
  }
}

async function commission(host, taskId) {
  let request = briefCache.get(taskId);
  if (!request) {
    request = fetch(`assets/data/tasks/${encodeURIComponent(taskId)}.json`).then(r => {
      if (!r.ok) throw new Error("Commission unavailable");
      return r.json();
    });
    briefCache.set(taskId, request);
  }
  try {
    const data = await request;
    if (host.dataset.featuredTask !== taskId) return;
    host.querySelector("[data-commission-copy]").textContent = data.task_card.commission;
  } catch {
    briefCache.delete(taskId);
    if (host.dataset.featuredTask === taskId) host.querySelector("[data-commission-copy]").textContent = "Open the complete task to read this commission.";
  }
}

function play(host) {
  const item = featuredDossiers[host.dataset.featuredTask];
  if (!item) return;
  stopFeaturedMedia(host);
  window.dispatchEvent(new CustomEvent("see2work:media-start", { detail: { scope: "featured" } }));
  const player = host.querySelector(".dossier-player");
  host.querySelector(".dossier-poster").hidden = true;
  player.hidden = false;
  // These short excerpts are sourced and timed in assets/media/featured/sources.json.
  player.innerHTML = `<video controls playsinline preload="metadata" poster="${ASSETS}${esc(item.video.key)}-frame.webp" aria-label="${esc(item.video.label)}"><source src="${ASSETS}${esc(item.video.key)}-clip.mp4" type="video/mp4"></video><p class="dossier-player-error" hidden>Playback is unavailable here. ${sourceLink(item.video.url, "Watch the source recording")}</p>`;
  const video = player.querySelector("video");
  video.addEventListener("play", () => window.dispatchEvent(new CustomEvent("see2work:media-start", { detail: { scope: "featured" } })));
  video.addEventListener("error", () => { player.querySelector(".dossier-player-error").hidden = false; });
  video.querySelector("source").addEventListener("error", () => { player.querySelector(".dossier-player-error").hidden = false; });
  video.focus({ preventScroll: true });
  video.play().catch(() => { /* Native controls remain available if autoplay is blocked. */ });
}

export function mountFeaturedDossier(host, { station, task, index }) {
  const item = featuredDossiers[task.task_id];
  if (!item) return;
  const restoreFocus = host.contains(document.activeElement);
  stopFeaturedMedia(host);
  activeHost = host;
  host.classList.add("featured-dossier");
  host.dataset.featuredTask = task.task_id;
  host.dataset.domain = station.key;
  host.setAttribute("role", "region");
  host.setAttribute("aria-labelledby", "featured-task-title");
  host.style.setProperty("--station-color", station.color);
  const video = item.video;
  const range = `${time(video.start)}–${time(video.end)}`;
  const inputs = row(video.file, `${video.label} · ${range}`, `<p>A ${Math.round(video.end - video.start)}-second excerpt from the task’s source recording. Source timestamps: ${range}.</p><div class="dossier-inline-actions"><button type="button" data-featured-play>${playIcon} Play excerpt</button>${sourceLink(video.url, "Full source recording")}</div>`)
    + row("TASK.md", "Commission, required handoff and assessment scope", `<pre data-commission-copy>Loading the original commission…</pre>${sourceLink(`assets/data/source/tasks/${task.task_id}/TASK.md`, "Open task document")}`, "data-commission");
  const evidence = item.evidence.map(file => row(file.file, file.label, `${file.preview ? `<a class="dossier-document-preview" href="${esc(file.url)}" target="_blank" rel="noopener noreferrer"><img src="${ASSETS}${esc(file.preview)}" loading="lazy" alt="First-page preview of ${esc(file.file)}"><span>${file.file.includes("Figure S1") ? "Paper page 14" : "Original document · page 1"}</span></a>` : `<p>${esc(file.label)}. This source is listed in the task’s evidence bundle.</p>`}${sourceLink(file.url, file.preview ? "Open original PDF" : "Open original source")}`)).join("");
  const deliverables = task.deliverables.map(file => {
    const name = typeof file === "string" ? file : file.path || file.name;
    const handoff = file.assessment?.includes("excluded");
    return `<li>${icon(name)}<span class="dossier-file-copy"><strong>${esc(name)}</strong><small>${handoff ? "Required handoff · excluded from assessment" : "Required task artifact"}</small></span></li>`;
  }).join("");
  host.innerHTML = `<header class="dossier-header"><div class="dossier-eyebrow"><span class="dossier-domain-dot" aria-hidden="true"></span><span>${esc(station.name)}</span><span class="dossier-number">${String(index + 1).padStart(2, "0")} / 09</span></div><button type="button" class="dossier-close" data-close aria-label="Close featured task">×</button><h2 id="featured-task-title" tabindex="-1">${esc(item.title)}</h2><p class="dossier-brief">${esc(item.brief)}</p></header><div class="dossier-layout"><div class="dossier-visual"><figure><div class="dossier-screen"><button type="button" class="dossier-poster" data-featured-play aria-label="Play source excerpt: ${esc(video.label)}"><img src="${ASSETS}${esc(item.poster)}" alt="${esc(item.posterAlt)}" width="1200" height="750"><span class="dossier-play">${playIcon}</span><span class="dossier-play-caption">Play source excerpt</span></button><div class="dossier-player" hidden></div></div><figcaption><span>${esc(item.posterKind)}</span><span>${range} source excerpt</span></figcaption></figure><p class="dossier-visual-note">${esc(task.occupation)}<br><span>Watch the evidence. Inspect the commission.</span></p><div class="dossier-actions"><a class="button button--primary" href="${esc(taskURL(task.task_id))}" data-studio-task="${esc(task.task_id)}">Open task <span aria-hidden="true">↗</span></a><button type="button" data-all-tasks class="dossier-all-tasks">All ${station.count} ${esc(station.label.toLowerCase())} tasks <span aria-hidden="true">→</span></button></div></div><div class="dossier-archive"><section class="dossier-section" aria-labelledby="dossier-inputs"><h3 id="dossier-inputs">Inputs <span>01</span></h3>${inputs}</section><section class="dossier-section" aria-labelledby="dossier-evidence"><h3 id="dossier-evidence">Evidence <span>02</span></h3>${evidence}</section><section class="dossier-section" aria-labelledby="dossier-deliverables"><h3 id="dossier-deliverables">Expected deliverables <span>03</span></h3><p class="dossier-output-note">The required handoff for this commission.</p><ul class="dossier-deliverables">${deliverables}</ul></section></div></div>`;
  host.onclick = event => {
    if (event.target.closest("[data-featured-play]")) play(host);
  };
  const brief = host.querySelector("[data-commission]");
  brief.addEventListener("toggle", () => { if (brief.open) commission(host, task.task_id); });
  if (restoreFocus) host.querySelector("h2").focus({ preventScroll: true });
}
window.addEventListener("see2work:media-start", event => { if (event.detail?.scope !== "featured") stopFeaturedMedia(); });
window.addEventListener("see2work:route", () => stopFeaturedMedia());
document.addEventListener("visibilitychange", () => { if (document.hidden) stopFeaturedMedia(); });
