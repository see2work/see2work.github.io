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
 const label=d=>esc(d.label+': '+d.value+'% — '+d.winners.map(m=>m.name+' / '+m.harness).join('; '));
 const desktop=domains.map((d,i)=>{
  const x=38+i*63,y=232-d.value*1.9,w=42/d.winners.length;
  return `<g data-leader-domain="${d.id}" data-value="${d.value}"><title>${label(d)}</title>${d.winners.map((m,j)=>`<rect x="${x+j*w}" y="${y}" width="${w}" height="${d.value*1.9}" fill="${color(m.id)}"/>`).join('')}<text class="leaders-value" x="${x+21}" y="${y-10}" text-anchor="middle">${d.value.toFixed(1)}</text><text class="leaders-domain" x="${x+21}" y="256" text-anchor="middle">${short[i]}</text></g>`;
 }).join('');
 const mobile=domains.map((d,i)=>{
  const y=45+i*31,h=12/d.winners.length;
  return `<g data-leader-domain="${d.id}" data-value="${d.value}"><title>${label(d)}</title><text class="leaders-domain" x="0" y="${y+10}">${short[i]}</text>${d.winners.map((m,j)=>`<rect x="86" y="${y+j*h}" width="${d.value*1.74}" height="${h}" fill="${color(m.id)}"/>`).join('')}<text class="leaders-value" x="302" y="${y+10}" text-anchor="end">${d.value.toFixed(1)}%</text></g>`;
 }).join('');
 return `<figure class="domain-leader-chart"><figcaption>Highest rubric pass rate in each domain <span>0–100%</span></figcaption>
 <svg class="leaders-plot leaders-plot--columns" viewBox="0 0 620 280" role="img" aria-label="Highest domain rubric pass rates; colored by leading model configuration">
 <g class="leaders-grid">${[0,50,100].map(n=>`<path d="M30 ${232-n*1.9}H610"/><text x="22" y="${236-n*1.9}" text-anchor="end">${n}</text>`).join('')}</g>${desktop}</svg>
 <svg class="leaders-plot leaders-plot--rows" viewBox="0 0 310 330" role="img" aria-label="Highest domain rubric pass rates; compact mobile view">
 <g class="leaders-grid">${[0,50,100].map(n=>`<path d="M${86+n*1.74} 28V307"/><text x="${86+n*1.74}" y="16" text-anchor="middle">${n}</text>`).join('')}</g>${mobile}</svg>
 <ul class="leaders-key">${leaders.map(m=>`<li><i style="background:${color(m.id)}"></i><span>${esc(m.name)}<small>${esc(m.harness)}</small></span></li>`).join('')}</ul><p class="leaders-tie-note">Law: Opus-5.5 and DeepSeek-V4.1-Flash share the lead at 59.0%.</p>
 <ul class="visually-hidden">${domains.map(d=>`<li>${label(d)}</li>`).join('')}</ul></figure>`;
}

