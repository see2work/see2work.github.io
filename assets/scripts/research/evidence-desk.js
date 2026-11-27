import {readState,writeState,taskURL} from '../lib/state.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cases={
 date:{
  label:"Plan vs actual date",question:"Which launch date belongs in the retrospective?",
  left:{kind:"Planning record",main:"29 August",sub:"An earlier launch target",file:"NASA_prelaunch_live_shots_August_2022.html",body:"The planning record describes a prospective date. It remains valid evidence of what was planned."},
  right:{kind:"Postflight account",main:"16 November",sub:"The reported launch",file:"ESA_journey_release_2022.html",body:"The later account supplies the actual launch date for the postflight coverage."},
  action:"Qualify the plan. Use the actual date.",decision:"Keep the earlier target only as planning history. Use the postflight account for the actual launch date; do not label the coverage with the old target.",
  pairs:[["postflight-publication","august-planning-record"],["august-planning-record","coverage-launch"]]
 },
 compare:{
  label:"Planned vs observed",question:"Do two similar sequences show the same thing?",
  left:{kind:"Preflight visualization",main:"Planned view",sub:"A representation of the mission",file:"CSA_journey_visualization_2022.mp4",body:"The visualization can help explain a mission phase. It does not establish what a camera later observed."},
  right:{kind:"Postflight coverage",main:"Recorded view",sub:"Published mission coverage",file:"ESA_liftoff_splashdown_2022.m4v",body:"Inspect the visible view and retain its source clock, cuts and playback-speed qualifiers."},
  action:"Compare the phase. Preserve the source.",decision:"A compatible mission phase supports a qualified comparison. It does not prove equal speed, a shared camera or a synchronized event clock.",
  pairs:[["plan-launch","coverage-launch"],["plan-arrays","coverage-arrays-speed"],["plan-lunar","coverage-lunar"]]
 },
 identity:{
  label:"Mission identity",question:"Can a related crew announcement identify this mission?",
  left:{kind:"Related archive record",main:"Artemis II",sub:"A crewed mission announcement",file:"NASA_Artemis_II_crew_release_2023.html",body:"The announcement belongs to a related mission in the same program."},
  right:{kind:"Target of the commission",main:"Artemis I",sub:"The uncrewed mission",file:"ESA_journey_release_2022.html",body:"The retrospective concerns Artemis I. Publisher context and visible cabin imagery must be distinguished."},
  action:"Keep mission identities separate.",decision:"Do not use the Artemis II crew announcement as evidence of an Artemis I crew. Label the source scope explicitly and preserve unresolved visual details.",
  pairs:[["crew-mission-record","postflight-publication"],["postflight-publication","coverage-cabin"]]
 }
};
// Editorial summaries repair source extraction artifacts without changing the records.
const readableRationales={
 date:["The later postflight account reports the 16 November launch. It supersedes the earlier 29 August target when describing what actually happened; the earlier plan remains a valid historical record."],
 compare:["Compatible mission-phase imagery permits a qualified visual comparison. It does not establish equal playback rates, a shared camera or a synchronized event clock."]
};
function rationaleFor(key,data){
 if(readableRationales[key])return readableRationales[key];
 return [...new Set(cases[key].pairs.map(([a,b])=>data.relations.find(e=>e.source===a&&e.target===b)?.rationale).filter(Boolean))];
}
function sheet(d,n){
 return `<article class="case-document"><div class="case-document__head"><span>Source ${n}</span><span>${d.kind}</span></div><div class="case-document__fact"><strong>${d.main}</strong><span>${d.sub}</span></div><p>${d.body}</p><div class="case-document__file"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></svg><span>${d.file}</span></div></article>`;
}
export function mountEvidence(root,data,task){
 let active=cases[readState().get('evidence')]?readState().get('evidence'):'date';
 const keys=Object.keys(cases),r=task.record;
 root.innerHTML=`
 <header class="section__header reading-heading"><hgroup><p class="section__kicker">02 / Inside a real task</p><h2 class="section__title" id="evidence-title">Why does this task require judgment?</h2></hgroup><p class="section__lede">An archive editor needs a release decision, not just a description of a video.</p></header>
 <div class="case-brief"><div><span class="reading-eyebrow">v100-006 · Media & communication</span><h3>Prepare an Artemis I retrospective for release.</h3><p>You are a media archive quality analyst working for a documentary archive producer. Decide which sequences to <strong>keep, qualify, replace or investigate</strong>, using the visible footage and publication context.</p><a class="source-chip" href="${taskURL(r.task_id)}" data-case-task>Read the full task ↗</a></div><dl class="case-facts"><div><dd>${r.input_summary.files}</dd><dt>input files</dt></div><div><dd>${r.input_summary.videos}</dd><dt>videos included</dt></div><div><dd>${r.rubric_summary.items}</dd><dt>rubric criteria</dt></div></dl></div>
 <div class="case-lenses" role="tablist" aria-label="Three evidence challenges">${keys.map(k=>`<button type="button" role="tab" id="case-tab-${k}" aria-controls="case-panel" aria-selected="${k===active}" tabindex="${k===active?0:-1}" data-case="${k}">${cases[k].label}</button>`).join('')}</div>
 <div id="case-panel" class="case-panel" role="tabpanel" aria-labelledby="case-tab-${active}"></div>
 <div class="case-delivery"><div><span class="reading-eyebrow">The work to hand over</span><h3>Turn the judgment into usable files.</h3><p>At least seven source-located decisions, plus a concise illustrated recommendation for another editor.</p></div><div class="case-output"><span class="file-badge file-badge--sheet">XLSX</span><div><strong>Release-readiness matrix</strong><p>Editable decisions, source locators, limits and next actions.</p><small>release-readiness.xlsx</small></div></div><div class="case-output"><span class="file-badge file-badge--doc">DOCX</span><div><strong>Editorial handoff</strong><p>One to three illustrated pages explaining priorities and alternatives.</p><small>editorial-handoff.docx</small></div></div></div>
 <p class="case-provenance">This walkthrough summarizes the task brief and its recorded construction evidence. The source cards are explanatory summaries, not media previews or model outputs.</p>
 <details class="research-detail"><summary><span>See the eight supplied files</span><span aria-hidden="true">+</span></summary><div class="research-detail__body"><ul class="case-file-list">${task.input_manifest.map(f=>`<li><span>${f.kind==='video'?'VIDEO':f.path.split('.').pop().toUpperCase()}</span>${esc(f.path.split('/').pop())}</li>`).join('')}</ul><a class="source-chip" href="${taskURL(r.task_id)}" data-case-task>Open the original task and rubric ↗</a></div></details>`;
 function render(animate=false){
  const c=cases[active],panel=root.querySelector('#case-panel');
  root.querySelectorAll('[data-case]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.case===active));b.tabIndex=b.dataset.case===active?0:-1});
  panel.setAttribute('aria-labelledby','case-tab-'+active);
  panel.innerHTML=`<h3 class="case-question">${c.question}</h3><div class="case-sources">${sheet(c.left,'A')}<div class="case-crosscheck" aria-hidden="true">↔<span>Cross-check</span></div>${sheet(c.right,'B')}</div><div class="case-decision"><span class="decision-mark" aria-hidden="true">↳</span><div><span class="reading-eyebrow">The editorial decision</span><h4>${c.action}</h4><p>${c.decision}</p></div></div><details class="case-rationale"><summary>Read the evidence behind this decision</summary><ul>${rationaleFor(active,data).map(text=>`<li>${esc(text)}</li>`).join('')}</ul></details>`;
  if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.querySelector('.case-decision').animate([{transform:'translateY(6px)',opacity:.65},{transform:'translateY(0)',opacity:1}],{duration:240,easing:'ease-out'});
 }
 function choose(k){active=k;writeState({evidence:k,record:null});render(true)}
 root.addEventListener('click',e=>{
  const tab=e.target.closest('[data-case]');if(tab)choose(tab.dataset.case);
  const a=e.target.closest('[data-case-task]');if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();window.dispatchEvent(new CustomEvent('see2work:task-open',{detail:{taskId:r.task_id}}))}
 });
 root.querySelector('.case-lenses').addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
  e.preventDefault();const i=e.key==='Home'?0:e.key==='End'?keys.length-1:(keys.indexOf(active)+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
  choose(keys[i]);root.querySelector('[data-case="'+keys[i]+'"]').focus({preventScroll:true});
 });
 window.addEventListener('popstate',()=>{const next=cases[readState().get('evidence')]?readState().get('evidence'):'date';if(next!==active){active=next;render()}});
 render();
}
