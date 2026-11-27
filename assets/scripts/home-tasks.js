import { loadCatalog } from './lib/data.js?release=final-20261127';
import { stations } from './studio/manifest.js';
import { taskURL } from './lib/state.js';
const root = document.getElementById('home-task-list');
loadCatalog().then(tasks => {
  for (const station of stations) {
    const task = tasks.find(t => t.task_id === station.seed);
    if (!task) continue;
    const a = document.createElement('a');
    a.className = 'home-task-preview';
    a.href = taskURL(task.task_id);
    const portrait = document.createElement('img');
    portrait.src = `assets/images/studio/poses/${station.key}.webp`;
    portrait.alt = ''; portrait.loading = 'lazy';
    const text = document.createElement('span');
    const domain = document.createElement('small'); domain.textContent = station.name;
    const title = document.createElement('strong'); title.textContent = task.workflow;
    text.append(domain, title);
    const arrow = document.createElement('em'); arrow.textContent = '↗'; arrow.ariaHidden = 'true';
    a.append(portrait, text, arrow);
    a.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.dispatchEvent(new CustomEvent('see2work:task-open', { detail: { taskId: task.task_id } }));
    });
    root.append(a);
  }
}).catch(() => { root.textContent = 'The task overview could not load. Explore the catalog or reload this page.'; });
