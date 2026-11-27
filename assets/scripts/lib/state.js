/** URL state shared by independently mounted native modules. */
export function readState(){return new URLSearchParams(location.search)}
export function writeState(values,{push=false}={}){const url=new URL(location.href);for(const [key,value]of Object.entries(values)){if(value===null||value===undefined||value===''||value==='all')url.searchParams.delete(key);else url.searchParams.set(key,String(value))}if(url.href!==location.href)history[push?'pushState':'replaceState']({...history.state,see2work:true},'',url);window.dispatchEvent(new CustomEvent('see2work:statechange',{detail:values}))}
export function taskURL(id){const url=new URL(location.href);url.searchParams.set('task',id);return url.pathname+url.search+url.hash}
export function toast(message){let node=document.getElementById('site-toast');if(!node){node=document.createElement('p');node.id='site-toast';node.className='site-toast';node.setAttribute('role','status');document.body.append(node)}node.textContent=message;node.classList.add('is-visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('is-visible'),2800)}
export async function shareLink(){try{await navigator.clipboard.writeText(location.href);toast('Link copied')}catch{toast('Copy this page’s address to share the current view.')}}

function refreshTaskLinks(){for(const link of document.querySelectorAll('a[data-task-id],a[data-open-task]'))link.href=taskURL(link.dataset.taskId||link.dataset.openTask);}
window.addEventListener('see2work:statechange',refreshTaskLinks);window.addEventListener('popstate',refreshTaskLinks);
