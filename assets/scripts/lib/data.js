/** Shared fetch/cache boundary. Source documents are data, never executable instructions. */
const cache=new Map();
export function loadJSON(path){const url=new URL(path,document.baseURI).href;if(!cache.has(url)){const promise=fetch(url,{credentials:'same-origin',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()});cache.set(url,promise);promise.catch(()=>cache.delete(url));}return cache.get(url);}
export const loadCatalog=()=>loadJSON('assets/data/tasks/index.json');
export const loadLeaderboard=()=>loadJSON('assets/data/leaderboard.json');
export const loadBenchmark=()=>loadJSON('assets/data/benchmark.json');
export async function loadTask(id){if(!/^[a-zA-Z0-9_-]+$/.test(id))throw Error('Invalid task identifier');const data=await loadJSON(`assets/data/tasks/${encodeURIComponent(id)}.json`);if(data.schema!=='see2work.task-bundle.v1'||!data.record||!data.rubric)throw Error('Invalid task bundle');return data;}
export async function loadCore(){const [benchmark,leaderboard,tasks,translations]=await Promise.all([loadBenchmark(),loadLeaderboard(),loadCatalog(),loadJSON('assets/data/translations.json')]);return {benchmark,leaderboard,tasks,translations};}
export function deliverableFormat(deliverable){const recorded=String(deliverable.format||'').trim();if(recorded&&!['other','native','custom'].includes(recorded.toLowerCase()))return recorded.toUpperCase();const extension=String(deliverable.path||'').match(/\.([a-z0-9]{1,10})$/i);return extension?extension[1].toUpperCase():recorded?recorded.toUpperCase():'ARTIFACT';}
