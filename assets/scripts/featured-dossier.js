/** Nine source-backed commissions. Previews are excerpts, never task outputs. */
import { taskURL } from "./lib/state.js";
const ASSETS = "assets/media/featured/";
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
    poster: "media-frame.webp", posterKind: "Source video frame",
    video: { key: "media", file: "huntley-peking-1000323.mp4", label: "Huntley Film Archives · Peking", url: "https://www.youtube.com/watch?v=iFxhFj-5po8", start: 48, end: 62 },
    evidence: [source("london-charter.pdf", "The London Charter · version 2.1", "https://londoncharter.org/fileadmin/templates/main/docs/london_charter_2_1_en.pdf", "london-charter-preview.webp")],
  },
  "v200-144": {
    title: "Coach AAC communication partners",
    brief: "Use acted communication examples to make a partner-training film and an accessible prompt card for staff rehearsal.",
    poster: "health-frame.webp", posterKind: "Source video frame",
    video: { key: "health", file: "Interaction-examples.mp4", label: "AssistiveWare · acted interaction examples", url: "https://www.youtube.com/watch?v=ZsqblGI5OHA", start: 126, end: 150 },
    evidence: [source("Learn-AAC.pdf", "AssistiveWare · Learn AAC guide", "https://download.assistiveware.com/assistiveware/files/Learn-AAC-guide-English.pdf", "learn-aac-preview.webp")],
  },
  "regression-testing": {
    title: "Reproduce an OBS capture defect",
    brief: "Reconstruct filmed Window Capture failures and verify a repeatable regression suite against two OBS Studio builds.",
    poster: "software-frame.webp", posterKind: "Source video frame",
    video: { key: "software", file: "crop-transform.mp4", label: "OBS Studio · issue recording", url: "https://github.com/obsproject/obs-studio/assets/1467366/4addc91b-2eb7-4155-89aa-41a7655195ea", start: 0, end: 17.65 },
    evidence: [source("CropPad_Issue_Test__Scenes_Collection.zip", "Customer scene collection · OBS issue #8877", "https://github.com/obsproject/obs-studio/files/11709815/CropPad_Issue_Test__Scenes_Collection.zip"), source("OBS_current_log_file_2023-06-11.01-08-25.txt", "Recorded customer session log", "https://github.com/obsproject/obs-studio/files/11713505/OBS_current_log_file_2023-06-11.01-08-25.txt")],
  },
  "v200-165": {
    title: "Redesign a school-street crossing",
    brief: "Connect the Park Lane street film with council policy to propose a crossing layout and editable time-of-day plan.",
    poster: "architecture-frame.webp", posterKind: "Source video frame",
    video: { key: "architecture", file: "Park_Lane2021.mp4", label: "Reading Borough Council · Park Lane", url: "https://www.youtube.com/watch?v=Excp8hORMD0", start: 56, end: 72 },
    evidence: [source("Park_Lane2022.html", "Reading Borough Council · school-street policy", "https://www.reading.gov.uk/vehicles-roads-and-transport/travel-to-school/school-streets/permanent-school-streets/park-lane-primary-school-street-consultation/")],
  },
  "opening-ceremony-rehearsal": {
    title: "Rehearse an opening ceremony",
    brief: "Use parade recordings to plan entrances, shared-space changeovers and a late-deck contingency for a simulated community event.",
    poster: "business-frame.webp", posterKind: "Source video frame",
    video: { key: "business", file: "grandstand-show.mp4", label: "NDP 2024 · grandstand show recording", url: "https://www.youtube.com/watch?v=MRl4NjxdiDY", start: 1330, end: 1350 },
    evidence: [source("morton-theatre-2024.pdf", "Morton Theatre · September 2024 technical rider", "https://static1.squarespace.com/static/5878ef04db29d641c1997e2f/t/66e1f3a9819561631a4ad2f8/1726084009736/UPDATED%2B-%2B9-11-24%2B-%2BTechnical%2BRider%2B-%2BMorton%2BTheatre.pdf", "morton-theatre-preview.webp")],
  },
  "multi-source-incident-reconstruction": {
    title: "Reconstruct a bridge incident",
    brief: "Reconcile independent views and vessel records into a traceable reconstruction of the Dali’s final approach to the Key Bridge.",
    poster: "law-frame.webp", posterKind: "Source video frame",
    video: { key: "law", file: "harbor-camera.mp4", label: "Dali incident · harbor camera", url: "https://www.youtube.com/watch?v=mULzspJZuf8", start: 320, end: 340 },
    evidence: [source("vdr-and-other-electronic-data.csv", "NTSB docket · native vessel record", "https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=csv&FileName=7+-+VOYAGE+DATA+RECORDER+AND+OTHER+ELECTRONIC+DATA+%E2%80%93+ATTACHMENT+1+TABULAR+DATA-Rel.csv&ID=19000870")],
  },
  "valorant-team-tactical-review": {
    title: "Review VALORANT team tactics",
    brief: "Compare LOUD–EDG and GE–EDG match evidence to build a coach-ready review, tactical playbook and practice plan.",
    poster: "education-frame.webp", posterKind: "Source video frame",
    video: { key: "education", file: "loud-edg-map1-lotus.mp4", label: "LOUD vs EDG · map 1, Lotus", url: "https://www.bilibili.com/video/BV199h969EbR/?p=2", start: 520, end: 540 },
    evidence: [source("ge-edg-map1-summit.mp4", "Comparison recording · GE vs EDG, map 1", "https://www.bilibili.com/video/BV1Nsa26sEU1/?p=2"), source("beginners-guide-2024.html", "Riot Games · VALORANT game reference", "https://playvalorant.com/en-us/news/announcements/beginners-guide/")],
  },
  "v100-023": {
    title: "Catalogue Yellowstone flood footage",
    brief: "Match observed flood impacts to public geographic records and assemble a reusable catalogue with an illustrated offline review.",
    poster: "science-frame.webp", posterKind: "Source video frame",
    video: { key: "science", file: "June2022_flood_original.mp4", label: "National Park Service · June 2022 flood", url: "https://www.nps.gov/nps-audiovideo/audiovideo/6c5f5741-1930-4ff6-9740-f24e571e45011080p.mp4", start: 24, end: 44 },
    evidence: [source("NPS_layer_schema.json", "National Park Service · public roads feature layer", "https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Roads/FeatureServer/0?f=pjson"), source("NPS_flood_video_catalog.html", "National Park Service · original video catalogue", "https://www.nps.gov/media/video/view.htm?id=62FEFC5A-F12D-44BA-AC26-AE6ACDA14AA0")],
  },
  "footwear-design": {
    title: "Design a city-commuter shoe",
    brief: "Study entry, fit and flex in reference shoes, then develop an editable concept and a coordinated prototype handoff.",
    poster: "product-frame.webp", posterKind: "Source video frame",
    video: { key: "product", file: "go-flyease-design.mp4", label: "Nike · Go FlyEase, Behind the Design", url: "https://www.youtube.com/watch?v=ZTRsiWa79rY", start: 60, end: 80 },
    evidence: [source("poron-vive-15c-097.pdf", "PORON VIVE · material reference sheet", "https://grogangroup.com/download.sbcms?id=2621", "poron-vive-preview.webp"), source("shoes.stl", "Ricca · reference shoe-last source", "https://github.com/riccca/shoes_last_data/blob/main/shoes.stl")],
  },
};
// Editorial summaries of assets/data/tasks/<id>.json → task_card.commission.
// These describe the requested reasoning, not findings or completed outputs.
const workingNotes = {
  "historical-city-reconstruction": {
    sources: ["Period recordings", "Dated records"],
    challenge: "Reconcile the filmed street with dated records. Keep archival support, interpretation and proposed hidden geometry distinct.",
    use: ["Keep consequential scene decisions linked to source intervals and pages, with unsupported depth and hidden geometry declared."],
    labels: ["The London Charter"],
  },
  "v200-144": {
    sources: ["Acted interactions", "Publisher guidance"],
    challenge: "Preserve complete communication exchanges. Separate observable actions from interpretation and authored coaching.",
    use: ["Apply publisher modeling and available-AAC guidance without treating another board or product as the filmed setup."],
    labels: ["Learn AAC guide"],
  },
  "regression-testing": {
    sources: ["Recorded failures", "Scenes + session log"],
    challenge: "Reconstruct the triggers, then test both OBS builds. Let actual results establish fixes, failures and replay limits.",
    use: ["Reconstruct the filmed Window Capture conditions using the archived customer scene collection.", "Locate trigger steps and expected versus actual behavior; retain the environment and replay limits in the review."],
    labels: ["Scene collection", "Session log"],
  },
  "v200-165": {
    sources: ["Street film", "Target policy"],
    challenge: "Connect observed street states to the target policy. Keep proposed operations and the future pilot distinct from evidence.",
    use: ["Separate the 2021 filmed physical states from the target policy version, proposed operations and unknown measurements."],
    labels: ["School-street policy"],
  },
  "opening-ceremony-rehearsal": {
    sources: ["Parade recordings", "New event conditions"],
    challenge: "Transfer observed changeover dependencies to a smaller ceremony, then plan for a rolling deck arriving 90 seconds late.",
    use: ["This venue reference accompanies the source bundle. The new event follows its own supplied nominal plan and resource envelope."],
    labels: ["Technical rider"],
  },
  "multi-source-incident-reconstruction": {
    sources: ["Independent views", "Vessel records"],
    challenge: "Align the views with factual records. Preserve clock uncertainty and compare supported alternative sequences.",
    use: ["Reconcile camera views with native vessel records, retaining clock conventions, uncertainty and disagreements."],
    labels: ["Vessel recorder data"],
  },
  "valorant-team-tactical-review": {
    sources: ["LOUD–EDG", "GE–EDG"],
    challenge: "Test tactical alternatives across both matches. Separate recurring coordination problems from isolated execution errors.",
    use: ["Use the GE match to test transfer, including the same-map Summit comparison where relevant and a counterexample or boundary case.", "Check the official fundamentals article’s date and scope; observer vision does not establish player knowledge or the tournament patch."],
    labels: ["GE–EDG comparison", "Game reference"],
  },
  "v100-023": {
    sources: ["Flood footage", "Geographic features"],
    challenge: "Match recorded views to defensible feature candidates. Keep supported context and unresolved identities visible.",
    use: ["Retain native layer and feature identifiers while separating geometric context from version, accuracy and current-status limits.", "Keep the original player and publisher caption trace alongside visible observations and geographic candidates."],
    labels: ["Roads feature layer", "Video catalogue"],
  },
  "footwear-design": {
    sources: ["Reference shoes", "Last + material records"],
    challenge: "Turn observed entry, retention and flex tradeoffs into a new concept. Keep supplier claims and proposed targets separate.",
    use: ["Coordinate material choices with the model and drawings while keeping supplier claims, proposed specifications and design targets distinct.", "Build the editable concept around the supplied nominal JPN24 last and retain its limitations."],
    labels: ["Material reference", "Reference shoe last"],
  },
};
const format = file => file.split(".").pop().toUpperCase();
const sourceLink = (url, label = "Open original source") => `<a class="dossier-source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7z"/></svg>';
const briefCache = new Map();
let activeHost = null;

const artifactTypes = {
  BLEND: "Editable 3D scene", MP4: "Review film", XLSX: "Editable workbook",
  ZIP: "Project handoff", PDF: "Document", MD: "Verification report", SVG: "Editable drawing",
  DOCX: "Investigation report", CSV: "Event register", IPYNB: "Calculation notebook",
  DXF: "Editable site plan", HTML: "Interactive review",
};
const artifactName = file => file === "review/index.html" ? "Match review" : file.split("/").pop().replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");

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
  // Short, source-timed excerpts documented in assets/media/featured/sources.json.
  player.innerHTML = `<video controls playsinline preload="metadata" tabindex="0" poster="${ASSETS}${esc(item.video.key)}-frame.webp" aria-label="${esc(item.video.label)}"><source src="${ASSETS}${esc(item.video.key)}-clip.mp4" type="video/mp4"></video><p class="dossier-player-error" hidden>Playback is unavailable here. ${sourceLink(item.video.url, "Watch the source recording")}</p>`;
  const video = player.querySelector("video");
  video.addEventListener("play", () => window.dispatchEvent(new CustomEvent("see2work:media-start", { detail: { scope: "featured" } })));
  const showError = () => { player.querySelector(".dossier-player-error").hidden = false; };
  video.addEventListener("error", showError);
  video.querySelector("source").addEventListener("error", showError);
  video.focus({ preventScroll: true });
  video.play().catch(() => { /* Native controls remain usable when autoplay is blocked. */ });
}

function selectTab(host, button, focus = false) {
  const list = button.closest('[role="tablist"]');
  list.querySelectorAll('[role="tab"]').forEach(tab => {
    const selected = tab === button;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    host.querySelector(`#${tab.getAttribute("aria-controls")}`).hidden = !selected;
  });
  if (focus) button.focus();
}

function sourceDesk(item, notes) {
  const video = item.video;
  const files = [{ file: video.file, label: video.label, url: video.url, film: true }, ...item.evidence];
  const initial = item.evidence.findIndex(file => file.preview) + 1 || 0;
  const tabs = files.map((file, i) => `<button type="button" role="tab" id="dossier-source-tab-${i}" aria-controls="dossier-source-${i}" aria-selected="${i === initial}" tabindex="${i === initial ? 0 : -1}"><span class="dossier-type">${file.film ? "FILM" : esc(format(file.file))}</span><span>${esc(file.film ? "Source recording" : notes.labels[i - 1])}</span></button>`).join("");
  const panels = files.map((file, i) => {
    let content;
    if (file.film) {
      // Three real frames at local excerpt offsets 0, 6 and 12 seconds.
      content = `<div class="dossier-filmstrip"><a href="${esc(file.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open full source recording: ${esc(file.label)}"><img src="${ASSETS}${esc(video.key)}-strip.webp" width="780" height="144" loading="lazy" alt="Three frames from ${esc(file.label)}"></a><div class="dossier-film-times">${[0, 6, 12].map(offset => `<span>${time(video.start + offset)}</span>`).join("")}</div></div><div class="dossier-source-caption"><div><h4>${esc(file.label)}</h4><p class="dossier-file-name">${esc(file.file)}</p></div>${sourceLink(file.url, "Full recording")}</div>`;
    } else {
      const preview = file.preview ? `<a class="dossier-document-preview" href="${esc(file.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(file.file)}"><img src="${ASSETS}${esc(file.preview)}" loading="lazy" alt="Original first-page preview of ${esc(file.file)}"><span>Original document · page 1</span></a>` : `<div class="dossier-source-mark" aria-hidden="true"><span>${esc(format(file.file))}</span><i></i><i></i><i></i></div>`;
      content = `<div class="dossier-reference ${file.preview ? "has-preview" : "has-record"}">${preview}<div class="dossier-reference-copy"><h4>${esc(file.label)}</h4><p class="dossier-source-use">${esc(notes.use[i - 1])}</p><p class="dossier-file-name">${esc(file.file)}</p>${sourceLink(file.url, file.preview ? "Open original PDF" : "Open original source")}</div></div>`;
    }
    return `<div role="tabpanel" id="dossier-source-${i}" aria-labelledby="dossier-source-tab-${i}" tabindex="0" ${i === initial ? "" : "hidden"}>${content}</div>`;
  }).join("");
  return `<section class="dossier-source-desk" aria-labelledby="dossier-sources-title"><div class="dossier-section-heading"><h3 id="dossier-sources-title">On the source desk</h3><span>Selected inputs</span></div><div class="dossier-source-tabs" role="tablist" aria-label="Inspect source materials">${tabs}</div><div class="dossier-source-panels">${panels}</div></section>`;
}

function deliverableDesk(task) {
  const files = task.deliverables.map(file => typeof file === "string" ? { path: file } : file);
  // Lead with the first assessed artifact, keeping every required handoff available.
  const initial = Math.max(0, files.findIndex(file => !file.assessment?.includes("excluded")));
  const tabs = files.map((file, i) => {
    const name = file.path || file.name;
    return `<button type="button" role="tab" id="dossier-output-tab-${i}" aria-controls="dossier-output-${i}" aria-selected="${i === initial}" tabindex="${i === initial ? 0 : -1}" aria-label="Inspect required deliverable: ${esc(name)}"><span class="dossier-output-fold" aria-hidden="true"></span>${esc(format(name))}</button>`;
  }).join("");
  const panels = files.map((file, i) => {
    const name = file.path || file.name;
    const excluded = file.assessment?.includes("excluded");
    return `<div role="tabpanel" id="dossier-output-${i}" aria-labelledby="dossier-output-tab-${i}" tabindex="0" ${i === initial ? "" : "hidden"}><div class="dossier-artifact-title"><h4>${esc(artifactName(name))}</h4><span>${esc(artifactTypes[format(name)] || "Task artifact")}</span></div><p class="dossier-file-name">${esc(name)}</p><p class="dossier-assessment">${excluded ? "Required handoff · excluded from assessment" : "Required task artifact"}</p></div>`;
  }).join("");
  return `<section class="dossier-output-desk" aria-labelledby="dossier-outputs-title"><div class="dossier-section-heading"><h3 id="dossier-outputs-title">Expected deliverables</h3><span>${files.length} required files</span></div><div class="dossier-output-tabs" role="tablist" aria-label="Inspect required deliverables">${tabs}</div><div class="dossier-output-panels">${panels}</div></section>`;
}

export function mountFeaturedDossier(host, { station, task, index }) {
  const item = featuredDossiers[task.task_id];
  if (!item) return;
  const notes = workingNotes[task.task_id];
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
  host.innerHTML = `<header class="dossier-header"><div class="dossier-eyebrow"><span>${esc(station.name)}</span><span class="dossier-number">${index + 1} of 9</span></div><button type="button" class="dossier-close" data-close aria-label="Close featured task">×</button><h2 id="featured-task-title" tabindex="-1">${esc(item.title)}</h2><p class="dossier-brief">${esc(item.brief)}</p></header><div class="dossier-layout"><div class="dossier-visual"><figure><div class="dossier-screen"><button type="button" class="dossier-poster" data-featured-play aria-label="Play source excerpt: ${esc(video.label)}"><img src="${ASSETS}${esc(video.key)}-frame.webp" alt="Source video frame from ${esc(video.label)}" width="1280" height="720"><span class="dossier-play">${playIcon}</span><span class="dossier-play-caption">Play source excerpt</span></button><div class="dossier-player" hidden></div></div><figcaption><span>${esc(video.label)}</span><span>${range} · source excerpt</span></figcaption></figure><div class="dossier-role"><span>The commission</span><p>${esc(task.occupation)}</p></div><div class="dossier-actions"><a class="button button--primary" href="${esc(taskURL(task.task_id))}" data-studio-task="${esc(task.task_id)}">Open task</a><button type="button" data-all-tasks class="dossier-all-tasks">All ${station.count} ${esc(station.label.toLowerCase())} tasks</button></div></div><div class="dossier-workbench">${sourceDesk(item, notes)}<section class="dossier-connection" aria-labelledby="dossier-challenge-title"><div class="dossier-relation">${notes.sources.map(label => `<span>${esc(label)}</span>`).join('<b aria-hidden="true">+</b>')}</div><div class="dossier-challenge"><h3 id="dossier-challenge-title">The task challenge</h3><p>${esc(notes.challenge)}</p></div></section>${deliverableDesk(task)}<details class="dossier-commission" data-commission><summary>Read the full commission <span class="dossier-commission-plus" aria-hidden="true">+</span></summary><pre data-commission-copy>Loading the original commission…</pre>${sourceLink(`assets/data/source/tasks/${task.task_id}/TASK.md`, "Open TASK.md")}</details></div></div>`;
  host.onclick = event => {
    if (event.target.closest("[data-featured-play]")) play(host);
    const tab = event.target.closest('[role="tab"]');
    if (tab) selectTab(host, tab);
  };
  host.onkeydown = event => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
    const current = tabs.indexOf(tab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    selectTab(host, tabs[next], true);
  };
  const brief = host.querySelector("[data-commission]");
  brief.addEventListener("toggle", () => { if (brief.open) commission(host, task.task_id); });
  if (restoreFocus) host.querySelector("h2").focus({ preventScroll: true });
}
window.addEventListener("see2work:media-start", event => { if (event.detail?.scope !== "featured") stopFeaturedMedia(); });
window.addEventListener("see2work:route", () => stopFeaturedMedia());
document.addEventListener("visibilitychange", () => { if (document.hidden) stopFeaturedMedia(); });
