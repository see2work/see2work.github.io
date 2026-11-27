import {reducedMotion} from './lib/motion.js';
function pencilMark(){
 for(const mark of document.querySelectorAll('.wordmark__two')){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 60 70');svg.setAttribute('aria-hidden','true');svg.classList.add('pencil-ring');svg.innerHTML='<path pathLength="1" d="M49 8C20-3 1 14 6 42S46 72 54 43 38 0 18 11" />';mark.append(svg);
 }
 const logo=document.querySelector('.wordmark__safelight');if(logo){logo.classList.add('wordmark__mark');logo.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 13V34H29V27" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="23" cy="15" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m30 23 7 7M10 24l4 4 8-10" fill="none" stroke="#ff5a36" stroke-width="2"/></svg>'}
}
function finishStory(){
 const panel=document.querySelector('.evidence-panel');if(!panel)return;
 function trace(key='all'){
  if(reducedMotion.matches)return;
  panel.querySelectorAll('.evidence-edge').forEach((path,i)=>{path.getAnimations().forEach(a=>a.cancel());if(key!=='all'&&path.dataset.relation!==key)return;const length=path.getTotalLength();path.animate([{strokeDasharray:`${length} ${length}`,strokeDashoffset:length,opacity:.1},{strokeDasharray:`${length} ${length}`,strokeDashoffset:0,opacity:.85}],{duration:850,delay:(key==='all'?i*55:0),easing:'cubic-bezier(.2,.7,.2,1)'})});
 }
 panel.querySelectorAll('[data-relation-filter]').forEach(button=>button.addEventListener('click',()=>trace(button.dataset.relationFilter)));
 const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){trace();observer.disconnect()}},{threshold:.22});observer.observe(panel);
 const pipeline=document.querySelector('.construction-pipeline');if(pipeline){const stationObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('is-developed');stationObserver.unobserve(e.target)}},{threshold:.6});pipeline.querySelectorAll('li').forEach(n=>stationObserver.observe(n));}
 document.querySelectorAll('.toy-criterion').forEach(button=>button.addEventListener('click',()=>{if(reducedMotion.matches)return;button.animate([{transform:'scale(.92)'},{transform:'scale(1.035)'},{transform:'scale(1)'}],{duration:340,easing:'cubic-bezier(.2,.7,.2,1)'});for(const n of document.querySelectorAll('.toy-results strong'))n.animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)'})}));
}
pencilMark();if(document.querySelector('.evidence-panel'))finishStory();else window.addEventListener('see2work:story-ready',finishStory,{once:true});
