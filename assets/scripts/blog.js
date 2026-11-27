import {whyGuide} from './research/why-guide.js';
const guide=document.querySelector('#blog-guide');
if(guide)guide.innerHTML=whyGuide();
const motion=document.querySelector('.motion-toggle');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function reflectMotion(){motion.hidden=reduced.matches;}
reflectMotion();reduced.addEventListener('change',reflectMotion);
motion.addEventListener('click',()=>{const paused=document.body.classList.toggle('motion-paused');motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'Resume motion':'Pause motion'});
const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('#blog-primary');
toggle.addEventListener('click',()=>{const open=nav.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(open))});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('is-open')){nav.classList.remove('is-open');toggle.setAttribute('aria-expanded','false');toggle.focus()}});
const links=[...document.querySelectorAll('.chapter-nav a')],sections=links.map(a=>document.querySelector(a.hash));
let queued=false;
function updateChapter(){queued=false;const line=Math.min(innerHeight*.3,230);let current=0;sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=line)current=i});if(scrollY+innerHeight>=document.documentElement.scrollHeight-6)current=sections.length-1;links.forEach((a,i)=>{if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});}
function schedule(){if(!queued){queued=true;requestAnimationFrame(updateChapter)}}
// Long articles should not make readers watch several screens scroll past.
// Keep nearby movement gentle, but land directly on distant chapters.
links.forEach(link=>link.addEventListener('click',event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const target=document.querySelector(link.hash);
 const top=target.getBoundingClientRect().top+scrollY-
  (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0)-
  (parseFloat(getComputedStyle(target).scrollMarginTop)||0);
 event.preventDefault();
 if(location.hash!==link.hash)history.pushState(history.state,'',link.hash);
 target.tabIndex=-1;target.focus({preventScroll:true});
 scrollTo({top,behavior:reduced.matches||Math.abs(top-scrollY)>innerHeight*2?'instant':'smooth'});
 schedule();
}));
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('hashchange',schedule);addEventListener('pageshow',schedule);document.fonts.ready.then(schedule);updateChapter();
