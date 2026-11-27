const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function domainLeadersChart(lb,models){
 const domains=lb.domainOrder.map(d=>{
  const value=Math.max(...models.map(m=>m.domainRpr[d.id]));
  return {...d,value,winners:models.filter(m=>m.domainRpr[d.id]===value)};
 });
 const leaders=models.filter(m=>domains.some(d=>d.winners.some(w=>w.id===m.id)));
 const palette=['#dca180','#a4baeb','#79bca9'];
 const color=id=>palette[leaders.findIndex(m=>m.id===id)];
 const short=['Media','Health','Software','Arch.','Business','Law','Education','Science','Product'];
 const compact=['Med','Hlth','Soft','Arch','Bus','Law','Edu','Sci','Prod'];
 const label=d=>esc(d.label+': '+d.value+'% — '+d.winners.map(m=>m.name+' / '+m.harness).join('; '));
 return `<figure class="domain-leader-chart"><figcaption>Highest rubric pass rate in each domain <span>0–100%</span></figcaption>
 <div class="leaders-columns" role="img" aria-label="Vertical columns show the highest rubric pass rate in each of nine domains, on the same zero-to-100-percent scale. Law has two joint leaders.">
 <div class="leaders-axis" aria-hidden="true">${[100,75,50,25,0].map(n=>`<span style="--level:${n}%">${n}</span>`).join('')}</div>
 <div class="leaders-bars">${domains.map((d,i)=>`<div class="leader-column" data-leader-domain="${d.id}" data-value="${d.value}" title="${label(d)}"><div class="leader-column__plot"><div class="leader-column__bar" style="height:${d.value}%"><b>${d.value.toFixed(1)}</b>${d.winners.map(m=>`<i style="background:${color(m.id)}"></i>`).join('')}</div></div><span class="leader-column__label"><span class="leader-label-full">${short[i]}</span><span class="leader-label-compact">${compact[i]}</span></span></div>`).join('')}</div></div>
 <ul class="leaders-key">${leaders.map(m=>`<li><i style="background:${color(m.id)}"></i><span>${esc(m.name)}<small>${esc(m.harness)}</small></span></li>`).join('')}</ul><p class="leaders-tie-note">Two colors, one shared lead: Opus-5.5 and DeepSeek-V4.1-Flash both reach 59.0% in Law.</p>
 <ul class="visually-hidden">${domains.map(d=>`<li>${label(d)}</li>`).join('')}</ul></figure>`;
}
