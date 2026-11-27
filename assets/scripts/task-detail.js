import {loadCatalog,loadTask} from './lib/data.js';
import {readState,writeState} from './lib/state.js';
/**
 * See2Work: task inspection dialog.
 *
 * Self-starting vanilla ES module. It renders a native <dialog> with the task card,
 * TASK.md instructions, the input inventory, the catalogue record and a host element
 * for the separate rubric inspector (./rubric-inspector.js).
 *
 * Source content is treated strictly as data. Everything is rendered as inert text
 * through DOM APIs, and nothing from the sources is executed or followed.
 *
 * Usage:
 *   window.dispatchEvent(new CustomEvent('see2work:task-open', { detail: { taskId: 'v100-006' } }));
 *   import { openTask } from './task-detail.js'; openTask('v100-006');
 */

const DATA_SOURCE_BASE = 'assets/data/source/';
const TASKS_URL = 'assets/data/source/tasks.json';
const TRANSLATIONS_URL = 'assets/data/translations.json';
const OPEN_EVENT = 'see2work:task-open';
const PENDING_TRANSLATION = 'English text is being prepared';
const LOG_PREFIX = '[task-detail]';

const SOURCE_FILES = [
  { key: 'task_card', label: 'Task card', format: 'JSON', noun: 'task card', type: 'json' },
  { key: 'instructions', label: 'Instructions', format: 'Markdown', noun: 'instructions', type: 'text' },
  { key: 'rubric', label: 'Rubric', format: 'JSON', noun: 'rubric', type: 'json' },
  { key: 'input_manifest', label: 'Input manifest', format: 'JSON', noun: 'input manifest', type: 'json' },
];

const TABS = [
  { key: 'brief', label: 'Brief', title: 'The commission' },
  { key: 'instructions', label: 'Instructions', title: 'Instructions' },
  { key: 'deliverables', label: 'Deliverables', title: 'What to deliver' },
  { key: 'rubric', label: 'Rubric', title: 'Assessment rubric' },
  { key: 'inputs', label: 'Inputs', title: 'Input inventory' },
  { key: 'card', label: 'Task card', title: 'Full task card' },
];

const PANEL_SOURCES = { card: 'task_card', instructions: 'instructions', inputs: 'input_manifest' };

const CJK_RE = /[\u2E80-\u2FDF\u3000-\u303F\u3040-\u30FF\u3100-\u312F\u3190-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/;

const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', 'mpg', 'mpeg', 'wmv', 'flv', '3gp', 'mts', 'm2ts']);

const LABEL_OVERRIDES = {
  task_id: 'Task ID',
  a800_task_slug: 'A800 task slug',
  card_internal_id: 'Historical card ID',
  card_id_matches_task_id: 'Card ID matches task ID',
  scenario_en: 'Scenario (English)',
  scenario_id: 'Scenario ID',
  size_bytes: 'Size',
  sha256: 'SHA-256',
  task_sha256: 'Task SHA-256',
  recorded_asset_id: 'Recorded asset ID',
  difficulty_rationale_from_task_card: 'Difficulty rationale (from task card)',
  video_seconds: 'Video duration',
  task_card: 'Task card',
  input_manifest: 'Input manifest',
};

const WORD_MAP = {
  id: 'ID', ids: 'IDs', sha256: 'SHA-256', sha1: 'SHA-1', md5: 'MD5', url: 'URL', urls: 'URLs',
  uri: 'URI', pdf: 'PDF', pdfs: 'PDFs', json: 'JSON', md: 'Markdown', api: 'API', ui: 'UI',
  xlsx: 'XLSX', docx: 'DOCX', pptx: 'PPTX', csv: 'CSV', mp4: 'MP4', fps: 'FPS', utc: 'UTC',
};

const intFormat = new Intl.NumberFormat('en-US');

/* ------------------------------------------------------------------ state */

const responseCache = new Map();
let basePromise = null;
let translationsMap = Object.create(null);
let inspectorPromise = null;
let inspectorAttempts = 0;
let ui = null;
let current = null;
let sessionSeq = 0;
let restoreTarget = null;
let uidCounter = 0;

/* ------------------------------------------------------------- public API */

export function openTask(taskId) {
  const id=normalizeTaskId(taskId);
  if(!id)return;
  if(readState().get('task')!==id){
    writeState({task:id},{push:true});
    history.replaceState({...history.state,taskEntry:true},'',location.href);
  }
  startTask(id, false);
}

export function closeTask() {
  if (ui && isDialogOpen()) closeDialog();
}

window.addEventListener(OPEN_EVENT, (event) => {
  const detail = event ? event.detail : undefined;
  const id = detail !== null && typeof detail === 'object' ? detail.taskId : detail;
  openTask(id);
});

// Load the original catalog/translations only when startTask opens a task.
// The nine-guide studio does not require the full translation collection.

/* --------------------------------------------------------------- utilities */

function hasOwn(obj, key) {
  return obj !== null && obj !== undefined && Object.prototype.hasOwnProperty.call(obj, key);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasValue(value) {
  return value !== null && value !== undefined && !(typeof value === 'string' && value.trim() === '');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function codeEl(value, extraClass) {
  return el('code', extraClass ? `td-code ${extraClass}` : 'td-code', value === null || value === undefined ? '' : String(value));
}

function uid(prefix) {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

function fmtInt(n) {
  return intFormat.format(n);
}

function formatNumber(n) {
  return Number.isInteger(n) ? intFormat.format(n) : String(n);
}

function formatBytes(n) {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return 'Not recorded';
  if (n < 1000) return `${fmtInt(n)} bytes`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let value = n / 1000;
  let index = 0;
  while (value >= 1000 && index < units.length - 1) {
    value /= 1000;
    index += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[index]}`;
}

function formatDuration(seconds) {
  const base = `${formatNumber(seconds)} s`;
  if (!Number.isFinite(seconds) || seconds < 60) return base;
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts = [];
  if (h) parts.push(`${h} h`);
  if (h || m) parts.push(`${m} min`);
  parts.push(`${s} s`);
  return `${base} (about ${parts.join(' ')})`;
}

function plural(n, singular, pluralForm) {
  return `${fmtInt(n)} ${n === 1 ? singular : pluralForm || `${singular}s`}`;
}

function safeStringify(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch (err) {
    return String(value);
  }
}

function focusQuietly(node) {
  if (!node || typeof node.focus !== 'function') return;
  try {
    node.focus({ preventScroll: true });
  } catch (err) {
    node.focus();
  }
}

function normalizeTaskId(taskId) {
  if (taskId === null || taskId === undefined) return '';
  if (typeof taskId !== 'string' && typeof taskId !== 'number') return '';
  return String(taskId).trim();
}

function humanizeKey(key) {
  const raw = String(key);
  if (hasOwn(LABEL_OVERRIDES, raw)) return LABEL_OVERRIDES[raw];
  if (!/^[A-Za-z][A-Za-z0-9]*(?:[_\- ][A-Za-z0-9]+)*$/.test(raw)) return raw;
  const words = raw.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[_\-\s]+/).filter(Boolean);
  if (words.some((w) => w.length >= 12 && /\d/.test(w))) return raw;
  let english = false;
  if (words.length > 1 && words[words.length - 1].toLowerCase() === 'en') {
    words.pop();
    english = true;
  }
  const label = words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (hasOwn(WORD_MAP, lower)) return WORD_MAP[lower];
      return index === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(' ');
  return english ? `${label} (English)` : label;
}

function isCodeLike(key, str) {
  if (/^[0-9a-f]{32,}$/i.test(str)) return true;
  if (/\s/.test(str) || str.length > 160) return false;
  const k = String(key || '').toLowerCase();
  if (/(?:^|_)(?:id|ids|path|paths|sha256|hash|slug|package|source|target|file|filename)$/.test(k)) return true;
  return /\.(?:json|md|xlsx|docx|pptx|csv|pdf|mp4|mov|txt)$/i.test(str);
}

function isComplex(value) {
  if (Array.isArray(value)) {
    return value.length > 0 && (value.length > 12 || value.some((v) => v !== null && typeof v === 'object'));
  }
  return isPlainObject(value) && Object.keys(value).length > 0;
}

function describeSize(value) {
  if (Array.isArray(value)) return plural(value.length, 'item');
  if (isPlainObject(value)) return plural(Object.keys(value).length, 'field');
  return 'Details';
}

function describeError(err) {
  if (!err) return 'Unknown error.';
  if (err.name === 'SyntaxError') return 'The file could not be parsed.';
  const message = typeof err.message === 'string' ? err.message : String(err);
  if (/^HTTP \d+/.test(message)) return `The server responded with ${message}.`;
  if (err.name === 'TypeError' && /fetch|network|load|import/i.test(message)) {
    return 'The network request failed. Check your connection and try again.';
  }
  return message || 'Unknown error.';
}

function stageError(err, stage) {
  const error = err instanceof Error ? err : new Error(String(err));
  if (!error.tdStage) error.tdStage = stage;
  return error;
}

function extensionOf(path) {
  if (typeof path !== 'string') return '';
  const name = path.split('/').pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/* ------------------------------------------------------------ data access */

function fetchCached(url, type) {
  const absolute = new URL(url, document.baseURI).href;
  const cacheKey = `${type}:${absolute}`;
  if (responseCache.has(cacheKey)) return responseCache.get(cacheKey);
  const promise = fetch(absolute, { credentials: 'same-origin' }).then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`);
    }
    return type === 'json' ? response.json() : response.text();
  });
  responseCache.set(cacheKey, promise);
  promise.catch(() => {
    if (responseCache.get(cacheKey) === promise) responseCache.delete(cacheKey);
  });
  return promise;
}

function loadBase() {
  if (!basePromise) {
    const tasksPromise = loadCatalog().then(buildTaskIndex);
    const translationsPromise = fetchCached(TRANSLATIONS_URL, 'json').then(
      (raw) => ({ map: normalizeTranslations(raw), error: null }),
      (error) => ({ map: Object.create(null), error }),
    );
    const promise = Promise.all([tasksPromise, translationsPromise]).then(([tasks, translations]) => {
      translationsMap = translations.map;
      return { tasks, translationsError: translations.error };
    });
    basePromise = promise;
    promise.catch(() => {
      if (basePromise === promise) basePromise = null;
    });
  }
  return basePromise;
}

function buildTaskIndex(raw) {
  const index = new Map();
  let rows = null;
  if (Array.isArray(raw)) {
    rows = raw;
  } else if (isPlainObject(raw)) {
    for (const key of ['tasks', 'rows', 'items', 'data']) {
      if (Array.isArray(raw[key])) {
        rows = raw[key];
        break;
      }
    }
    if (!rows) {
      for (const [key, value] of Object.entries(raw)) {
        if (!isPlainObject(value)) continue;
        if (hasValue(value.task_id) && !index.has(String(value.task_id).trim())) index.set(String(value.task_id).trim(), value);
        if (!index.has(key)) index.set(key, value);
      }
      if (index.size) return index;
    }
  }
  if (!rows) throw new Error('The task catalogue has an unexpected format.');
  for (const row of rows) {
    if (isPlainObject(row) && hasValue(row.task_id)) {
      const id = String(row.task_id).trim();
      if (!index.has(id)) index.set(id, row);
    }
  }
  for (const row of rows) {
    if (!isPlainObject(row)) continue;
    for (const aliasKey of ['a800_task_slug', 'card_internal_id']) {
      if (!hasValue(row[aliasKey])) continue;
      const alias = String(row[aliasKey]).trim();
      if (!index.has(alias)) index.set(alias, row);
    }
  }
  return index;
}

function normalizeTranslations(raw) {
  if (!isPlainObject(raw)) return Object.create(null);
  for (const key of ['translations', 'strings', 'entries']) {
    if (isPlainObject(raw[key])) return raw[key];
  }
  return raw;
}

function lookupTranslation(source) {
  const map = translationsMap;
  if (!map || !hasOwn(map, source)) return null;
  const value = map[source];
  if (typeof value === 'string') return value.trim() && value !== source ? value : null;
  if (isPlainObject(value)) {
    for (const key of ['en', 'english', 'text', 'translation', 'value']) {
      const candidate = value[key];
      if (typeof candidate === 'string' && candidate.trim() && candidate !== source) return candidate;
    }
  }
  return null;
}

function safeDataPath(path) {
  if (typeof path !== 'string') return null;
  const trimmed = path.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;
  const segments = trimmed.split('/');
  if (segments.some((s) => s === '' || s === '.' || s === '..')) return null;
  return segments.map((s) => encodeURIComponent(s)).join('/');
}

function sourcePath(row, key) {
  if (!row || !isPlainObject(row.paths)) return null;
  const value = row.paths[key];
  return typeof value === 'string' ? value : null;
}

function sourceUrl(row, key) {
  const safe = safeDataPath(sourcePath(row, key));
  return safe ? DATA_SOURCE_BASE + safe : null;
}

function importInspector() {
  if (!inspectorPromise) {
    const attempt = inspectorAttempts;
    inspectorAttempts += 1;
    const loading = attempt === 0
      ? import('./rubric-inspector.js')
      : import(`./rubric-inspector.js?retry=${attempt}`);
    const promise = loading.catch((err) => {
      if (inspectorPromise === promise) inspectorPromise = null;
      throw err;
    });
    inspectorPromise = promise;
  }
  return inspectorPromise;
}

/* --------------------------------------------------------------- dialog UI */

function ensureUI() {
  if (ui) return ui;

  const dialog = el('dialog', 'td-dialog');
  dialog.id = 'td-dialog';
  dialog.lang = 'en';
  dialog.setAttribute('aria-labelledby', 'td-title');

  const sheet = el('div', 'td-sheet');

  const header = el('header', 'td-header');
  const heading = el('div', 'td-heading');
  const eyebrow = el('p', 'td-eyebrow');
  const title = el('h2', 'td-title');
  title.id = 'td-title';
  title.tabIndex = -1;
  const subtitle = el('p', 'td-subtitle');
  subtitle.hidden = true;
  const meta = el('dl', 'td-meta');
  meta.hidden = true;
  heading.append(eyebrow, title, subtitle, meta);

  const closeButton = el('button', 'td-close', 'Close');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close task details');
  closeButton.setAttribute('aria-keyshortcuts', 'Escape');
  header.append(heading, closeButton);

  const notice = el('div', 'td-notice');
  notice.hidden = true;

  const body = el('div', 'td-body');
  const status = el('div', 'td-status');
  status.setAttribute('aria-live', 'polite');

  const tabsWrap = el('div', 'td-tabs');
  tabsWrap.hidden = true;
  const tablist = el('div', 'td-tablist');
  tablist.setAttribute('role', 'navigation');
  tablist.setAttribute('aria-label', 'Task sections');
  tabsWrap.append(tablist);

  const panels = {};
  let rubricRoot = null;

  for (const tab of TABS) {
    const button = el('button', 'td-tab', tab.label);
    button.type = 'button';
    button.id = `td-tab-${tab.key}`;
    button.setAttribute('aria-current', 'false');
    button.setAttribute('aria-controls', `td-panel-${tab.key}`);
    button.tabIndex = -1;
    button.dataset.tab = tab.key;
    button.addEventListener('click', () => activateTab(tab.key, true));
    tablist.append(button);

    const panel = el('section', `td-panel td-panel--${tab.key}`);
    panel.id = `td-panel-${tab.key}`;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', button.id);
    panel.tabIndex = 0;
    panel.hidden = true;

    const panelTitle = el('h3', 'td-panel-title', tab.title);
    const panelStatus = el('div', 'td-panel-status');
    panelStatus.setAttribute('aria-live', 'polite');
    const content = el('div', 'td-panel-content');

    if (tab.key === 'rubric') {
      content.append(el('p', 'td-panel-note', 'Assessment criteria recorded for this task. This view does not report any model results.'));
      rubricRoot = el('div', 'td-rubric-root');
      rubricRoot.id = 'td-rubric-root';
      content.append(rubricRoot);
    }

    panel.append(panelTitle, panelStatus, content);
    tabsWrap.append(panel);
    panels[tab.key] = { el: panel, tab: button, status: panelStatus, content };
  }

  const stickyClose=el('button','td-close-sticky','×');stickyClose.type='button';stickyClose.setAttribute('aria-label','Close task print');stickyClose.addEventListener('click',()=>closeDialog());tablist.append(stickyClose);
  tablist.addEventListener('keydown', onTablistKeydown);
  body.append(status, tabsWrap);

  const footer = el('footer', 'td-footer');
  footer.hidden = true;
  const sources = el('details', 'td-sources td-disclosure');
  sources.setAttribute('aria-labelledby', 'td-sources-title');
  const sourcesTitle = el('summary', 'td-sources-title td-disclosure-summary', 'Download source files');
  sourcesTitle.id = 'td-sources-title';
  const sourceList = el('ul', 'td-source-list');
  const sourcesNote = el('p', 'td-sources-note', 'Downloads are limited to the recorded task card, TASK.md, rubric and input manifest. Input files are listed as metadata only and are not hosted on this site.');
  sources.append(sourcesTitle, sourceList, sourcesNote);
  footer.append(sources);

  sheet.append(header, notice, body, footer);
  dialog.append(sheet);

  closeButton.addEventListener('click', () => closeDialog());
  dialog.addEventListener('close', onDialogClose);
  dialog.addEventListener('cancel', e=>{e.preventDefault();closeDialog();});
  dialog.addEventListener('scroll', updateSectionSpy, {passive:true});

  let pointerDownOnBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => {
    pointerDownOnBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pointerDownOnBackdrop) closeDialog();
    pointerDownOnBackdrop = false;
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && typeof dialog.showModal !== 'function') {
      event.preventDefault();
      closeDialog();
    }
  });

  (document.body || document.documentElement).append(dialog);

  ui = {
    dialog, title, eyebrow, subtitle, meta, notice, body, status, tabsWrap,
    panels, rubricRoot, footer, sourceList, activeTab: 'brief',
  };
  return ui;
}

function isDialogOpen() {
  if (!ui) return false;
  return typeof ui.dialog.open === 'boolean' ? ui.dialog.open : ui.dialog.hasAttribute('open');
}

function showDialog() {
  const dialog = ui.dialog;
  if (typeof dialog.showModal === 'function') {
    try {
      dialog.showModal();
      return;
    } catch (err) {
      console.warn(LOG_PREFIX, 'showModal failed; falling back to the open attribute.', err);
    }
  }
  dialog.setAttribute('open', '');
}

function closeDialog(fromHistory=false) {
  if(!fromHistory && readState().has('task')){
    if(history.state?.taskEntry)history.back();
    else writeState({task:null});
  }
  const dialog = ui.dialog;
  if (typeof dialog.close === 'function') {
    if (dialog.open) dialog.close();
  } else if (dialog.hasAttribute('open')) {
    dialog.removeAttribute('open');
    onDialogClose();
  }
}

function onDialogClose() {
  // Native close events are queued; an older event must not tear down a newly opened print.
  if(ui && isDialogOpen())return;
  endSession();
  if (ui) delete ui.dialog.dataset.taskId;
  const target = restoreTarget;
  restoreTarget = null;
  if (target && target.isConnected) focusQuietly(target);
}

function onTablistKeydown(event) {
  if(!event.target.closest('[data-tab]'))return;
  const keys = TABS.map((t) => t.key);
  const index = keys.indexOf(ui.activeTab);
  let next = -1;
  switch (event.key) {
    case 'ArrowRight':
      next = (index + 1) % keys.length;
      break;
    case 'ArrowLeft':
      next = (index - 1 + keys.length) % keys.length;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = keys.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  activateTab(keys[next], true);
}

function activateTab(key, moveFocus) {
  if (!ui || !ui.panels[key]) return;
  ui.activeTab = key;
  for(const tab of TABS){const panel=ui.panels[tab.key],selected=tab.key===key;
    panel.tab.setAttribute('aria-current',selected?'location':'false');
    panel.tab.tabIndex=selected?0:-1;
    panel.el.hidden=false;
  }
  if(moveFocus){
    const panel=ui.panels[key];
    panel.tab.focus({preventScroll:true});
    const top=panel.el.getBoundingClientRect().top-ui.dialog.getBoundingClientRect().top+ui.dialog.scrollTop-76;
    ui.dialog.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  if(key==='rubric'&&current?.row)ensureRubric(current);
}
function updateSectionSpy(){
 if(!ui||!current?.row)return;
 let key='brief';
 for(const tab of TABS)if(ui.panels[tab.key].el.getBoundingClientRect().top<=110)key=tab.key;
 if(key!==ui.activeTab)activateTab(key,false);
}

function setLoading(container, message) {
  container.replaceChildren(el('p', 'td-loading', message));
}

function renderError(container, title, detail, onRetry) {
  const box = el('div', 'td-error');
  box.append(el('p', 'td-error-title', title));
  if (detail) box.append(el('p', 'td-error-detail', detail));
  if (typeof onRetry === 'function') {
    const button = el('button', 'td-retry', 'Retry');
    button.type = 'button';
    button.addEventListener('click', onRetry);
    box.append(button);
  }
  container.replaceChildren(box);
}

/* ---------------------------------------------------------------- sessions */

function isCurrent(session) {
  return session !== null && session === current;
}

function startTask(taskId, force) {
  const id = normalizeTaskId(taskId);
  if (!id) {
    console.warn(LOG_PREFIX, 'A task was requested without a task ID.');
    return;
  }
  const view = ensureUI();
  const wasOpen = isDialogOpen();

  if (wasOpen && !force && current && current.taskId === id) {
    focusQuietly(view.title);
    return;
  }

  if (!wasOpen) {
    const active = document.activeElement;
    restoreTarget = active && active !== document.body && !view.dialog.contains(active) ? active : null;
  }

  endSession();
  sessionSeq += 1;
  const session = {
    seq: sessionSeq,
    taskId: id,
    canonicalId: id,
    row: null,
    rubricHandle: null,
    rubricState: 'idle',
  };
  current = session;

  resetView(session);
  if (!wasOpen) showDialog();
  focusQuietly(view.title);
  loadSession(session);
}

function endSession() {
  const session = current;
  current = null;
  if (!session) return;
  destroyHandle(session.rubricHandle);
  session.rubricHandle = null;
  session.rubricState = 'idle';
  if (ui) ui.rubricRoot.replaceChildren();
}

function destroyHandle(handle) {
  if (handle && typeof handle.destroy === 'function') {
    try {
      handle.destroy();
    } catch (err) {
      console.error(LOG_PREFIX, 'Rubric inspector cleanup failed.', err);
    }
  }
}

function resetView(session) {
  const view = ui;
  view.dialog.dataset.taskId = session.taskId;
  view.eyebrow.replaceChildren('Task ', codeEl(session.taskId));
  view.title.textContent = `Task ${session.taskId}`;
  view.subtitle.replaceChildren();
  view.subtitle.hidden = true;
  view.meta.replaceChildren();
  view.meta.hidden = true;
  view.notice.replaceChildren();
  view.notice.hidden = true;
  view.sourceList.replaceChildren();
  view.footer.hidden = true;
  view.tabsWrap.hidden = true;
  for (const tab of TABS) {
    const panel = view.panels[tab.key];
    panel.status.replaceChildren();
    panel.el.removeAttribute('aria-busy');
    if (tab.key !== 'rubric') panel.content.replaceChildren();
    panel.el.scrollTop = 0;
  }
  view.rubricRoot.replaceChildren();
  activateTab('brief', false);
  view.dialog.scrollTop=0;
  view.body.scrollTop = 0;
  setLoading(view.status, 'Loading task…');
}


function loadSession(session) {
  if (!ui || !isCurrent(session)) return;
  const view = ui;
  session.panelTokens = Object.create(null);
  session.rubricToken = null;
  session.hasTitle = false;
  view.dialog.dataset.state = 'loading';
  view.body.setAttribute('aria-busy', 'true');
  setLoading(view.status, 'Loading task…');

  loadBase()
    .catch((err) => {
      throw stageError(err, 'catalogue');
    })
    .then(async (base) => {
      if (!isCurrent(session)) return;
      let row = findTaskRow(base.tasks, session.taskId);
      if (!row) {
        view.body.removeAttribute('aria-busy');
        view.dialog.dataset.state = 'missing';
        renderError(
          view.status,
          `Task ${session.taskId} was not found.`,
          'The task catalogue has no entry with this ID. Check the link or choose another task.',
          null,
        );
        return;
      }
      const bundle=await loadTask(row.task_id);
      if(!isCurrent(session))return;
      row=bundle.record;
      for(const file of SOURCE_FILES){const url=sourceUrl(row,file.key);if(url)responseCache.set(`${file.type}:${new URL(url,document.baseURI).href}`,Promise.resolve(bundle[file.key]));}
      session.row = row;
      session.canonicalId = hasValue(row.task_id) ? String(row.task_id).trim() : session.taskId;
      try {
        renderHeader(session, row);
        renderNotices(session, row, base);
        renderSources(row);
        renderRecord(row);
      } catch (err) {
        throw stageError(err, 'render');
      }
      view.status.replaceChildren();
      view.body.removeAttribute('aria-busy');
      view.tabsWrap.hidden = false;
      view.footer.hidden = false;
      view.dialog.dataset.state = 'ready';
      for (const key of Object.keys(PANEL_SOURCES)) loadPanel(session, key);
      ensureRubric(session);
    })
    .catch((err) => {
      if (!isCurrent(session)) return;
      console.error(LOG_PREFIX, `Task ${session.taskId} could not be loaded.`, err);
      view.body.removeAttribute('aria-busy');
      view.tabsWrap.hidden = true;
      view.dialog.dataset.state = 'error';
      const title = err && err.tdStage === 'render'
        ? 'The task could not be displayed.'
        : 'The task catalogue could not be loaded.';
      renderError(view.status, title, describeError(err), () => retrySession(session));
    });
}

function retrySession(session) {
  if (!isCurrent(session)) return;
  startTask(session.taskId, true);
}

function findTaskRow(tasks, id) {
  if (!tasks || typeof tasks.get !== 'function') return null;
  if (tasks.has(id)) return tasks.get(id);
  const lower = id.toLowerCase();
  for (const [key, row] of tasks) {
    if (String(key).toLowerCase() === lower) return row;
  }
  return null;
}

/* ------------------------------------------------------------- text helpers */

const MAX_DEPTH = 8;

function lookupVariants(source) {
  const text = String(source);
  const candidates = [text, text.trim(), text.replace(/\s+/g, ' ').trim()];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const translated = lookupTranslation(candidate);
    if (translated !== null) return translated;
  }
  return null;
}

function pendingEl() {
  const node = el('span', 'td-pending', PENDING_TRANSLATION);
  node.title = 'The original text is available in the downloadable source file.';
  return node;
}

function translateSegments(text) {
  const source = String(text);
  if (!CJK_RE.test(source)) return [{ text: source, state: 'source' }];
  const whole = lookupVariants(source);
  if (whole !== null) return [{ text: whole, state: 'translated' }];
  const lines = source.split('\n');
  if (lines.length < 2) return [{ text: PENDING_TRANSLATION, state: 'pending' }];
  const out = [];
  for (const line of lines) {
    let segment;
    if (!CJK_RE.test(line)) {
      segment = { text: line, state: 'source' };
    } else {
      const translated = lookupVariants(line);
      segment = translated !== null
        ? { text: translated, state: 'translated' }
        : { text: PENDING_TRANSLATION, state: 'pending' };
    }
    const last = out[out.length - 1];
    if (segment.state === 'pending' && last && last.state === 'pending') continue;
    out.push(segment);
  }
  return out;
}

function appendSegments(parent, segments, rich) {
  segments.forEach((segment, index) => {
    if (index > 0) parent.append(el('br'));
    if (segment.state === 'pending') {
      parent.append(pendingEl());
      return;
    }
    let target = parent;
    if (segment.state === 'translated') {
      target = el('span', 'td-translated');
      target.lang = 'en';
      parent.append(target);
    }
    segment.text.split('\n').forEach((line, lineIndex) => {
      if (lineIndex > 0) target.append(el('br'));
      if (rich) appendInline(target, line);
      else target.append(line);
    });
  });
}

function renderPlainText(value) {
  const segments = translateSegments(value);
  const multi = segments.length > 1 || segments.some((s) => s.text.includes('\n'));
  const container = el(multi ? 'div' : 'span', multi ? 'td-text td-text--block' : 'td-text');
  appendSegments(container, segments, false);
  return container;
}

function codeText(value, extraClass) {
  const str = value === null || value === undefined ? '' : String(value);
  if (!CJK_RE.test(str)) return codeEl(str, extraClass);
  const translated = lookupVariants(str);
  if (translated === null) return pendingEl();
  return codeEl(translated, extraClass ? `${extraClass} td-translated` : 'td-translated');
}

function displayLabel(key) {
  const raw = String(key);
  if (CJK_RE.test(raw)) {
    const translated = lookupVariants(raw);
    return translated !== null ? { text: translated, pending: false } : { text: PENDING_TRANSLATION, pending: true };
  }
  return { text: humanizeKey(raw), pending: false };
}

function pickText(obj, keys, skipKey) {
  if (!isPlainObject(obj)) return null;
  for (const key of keys) {
    if (key === skipKey || !hasOwn(obj, key)) continue;
    const value = obj[key];
    if (typeof value !== 'string' || !value.trim()) continue;
    if (!CJK_RE.test(value)) return { key, text: value.trim() };
    const translated = lookupVariants(value);
    if (translated !== null && translated.trim()) return { key, text: translated.trim() };
  }
  return null;
}

function formatNumberFor(key, n) {
  if (!Number.isFinite(n)) return String(n);
  const k = String(key || '').toLowerCase();
  if (k === 'bytes' || k.endsWith('_bytes')) return formatBytes(n);
  if (k === 'seconds' || k.endsWith('_seconds') || k === 'duration_s') return formatDuration(n);
  return formatNumber(n);
}

/* ---------------------------------------------------------- generic values */

function renderValue(key, value, depth) {
  if (value === null || value === undefined) return el('span', 'td-empty', 'Not recorded');
  if (typeof value === 'boolean') return el('span', 'td-bool', value ? 'Yes' : 'No');
  if (typeof value === 'number') return el('span', 'td-number', formatNumberFor(key, value));
  if (typeof value === 'string') return renderString(key, value);
  if (depth > MAX_DEPTH) return el('span', 'td-empty', 'Nested data omitted. See the source file.');
  if (Array.isArray(value)) return renderArray(key, value, depth);
  if (isPlainObject(value)) return renderObject(value, depth);
  return el('span', null, String(value));
}

function renderString(key, value) {
  if (!value.trim()) return el('span', 'td-empty', 'Empty');
  if (isCodeLike(key, value)) return codeText(value);
  return renderPlainText(value);
}

function renderArray(key, arr, depth) {
  if (!arr.length) return el('span', 'td-empty', 'None');
  const hasObjects = arr.some((v) => v !== null && typeof v === 'object');
  const list = el(hasObjects ? 'ol' : 'ul', hasObjects ? 'td-items' : 'td-list');
  for (const item of arr) {
    const li = el('li', hasObjects ? 'td-item' : 'td-list-item');
    li.append(renderValue(key, item, depth + 1));
    list.append(li);
  }
  return list;
}

function renderObject(obj, depth) {
  const entries = Object.entries(obj);
  if (!entries.length) return el('span', 'td-empty', 'No fields');
  const dl = el('dl', depth === 0 ? 'td-fields' : 'td-fields td-fields--nested');
  for (const [key, value] of entries) {
    const item = el('div', 'td-field');
    const label = displayLabel(key);
    const dt = el('dt', label.pending ? 'td-field-label td-pending' : 'td-field-label', label.text);
    const dd = el('dd', 'td-field-value');
    dd.append(renderEntry(key, value, depth));
    item.append(dt, dd);
    dl.append(item);
  }
  return dl;
}

function renderEntry(key, value, depth) {
  if (isComplex(value)) {
    const details = el('details', 'td-disclosure');
    if (depth === 0) details.open = true;
    details.append(el('summary', 'td-disclosure-summary', describeSize(value)), renderValue(key, value, depth + 1));
    return details;
  }
  return renderValue(key, value, depth + 1);
}

/* ----------------------------------------------------------------- header */

const TITLE_KEYS = ['title_en', 'task_title_en', 'name_en', 'title', 'task_title', 'name'];
const SUBTITLE_KEYS = ['scenario_en', 'summary_en', 'description_en', 'scenario', 'summary'];
const META_FIELDS = [
  ['difficulty', 'difficulty_level', 'difficulty_tier'],
  ['occupation', 'profession', 'job_role'],
  ['industry', 'sector', 'domain', 'category'],
  ['video_seconds', 'duration_seconds'],
  ['input_count', 'input_file_count', 'num_inputs', 'n_inputs'],
];

function renderHeader(session, row) {
  const view = ui;
  view.eyebrow.replaceChildren('Task ', codeEl(session.canonicalId));
  if (hasValue(row.scenario_id)) view.eyebrow.append(' · Scenario ', codeText(row.scenario_id));

  const title = pickText(row, TITLE_KEYS);
  session.hasTitle = Boolean(title);
  view.title.textContent = row.workflow || (title ? title.text : `Task ${session.canonicalId}`);
  const domains=['媒体与传播','医疗与照护','软件与交互','建筑与基础设施','商业与运营','法律与公共安全','教育与教练','科学、环境与地理','产品与制造'];
  const colors=['#f59e3b','#4fd1a1','#6e9cff','#cdb08a','#ea7bc6','#a48bfa','#f2d057','#3bc4d6','#a6d45c'];
  view.sheet?.style.setProperty('--td-gel',colors[domains.indexOf(row.domain)]||'#ff5a36');
  view.dialog.style.setProperty('--td-gel',colors[domains.indexOf(row.domain)]||'#ff5a36');
  session.hasTitle=true;

  const subtitle = pickText(row, SUBTITLE_KEYS, title ? title.key : null);
  if (subtitle) {
    view.subtitle.textContent = subtitle.text.replace(/\s+/g, ' ');
    view.subtitle.hidden = false;
  } else {
    view.subtitle.replaceChildren();
    view.subtitle.hidden = true;
  }

  view.meta.replaceChildren();
  for (const keys of META_FIELDS) {
    const key = keys.find((k) => hasOwn(row, k) && hasValue(row[k]) && typeof row[k] !== 'object');
    if (!key) continue;
    const item = el('div', 'td-meta-item');
    item.append(el('dt', 'td-meta-label', humanizeKey(key)));
    const dd = el('dd', 'td-meta-value');
    dd.append(renderValue(key, row[key], 1));
    item.append(dd);
    view.meta.append(item);
  }
  view.meta.hidden = view.meta.childElementCount === 0;
}

function applyCardTitle(session, card) {
  if (!ui || !isCurrent(session) || session.hasTitle) return;
  const title = pickText(card, TITLE_KEYS);
  if (!title) return;
  session.hasTitle = true;
  ui.title.textContent = title.text;
}

function renderNotices(session, row, base) {
  const notice = ui.notice;
  notice.replaceChildren();
  notice.setAttribute('role', 'note');
  const items = [];

  if (base.translationsError) {
    const item = el('p', 'td-notice-item');
    item.append(`English translations could not be loaded, so untranslated text is shown as “${PENDING_TRANSLATION}”. `);
    const retry = el('button', 'td-retry', 'Retry translations');
    retry.type = 'button';
    retry.addEventListener('click', () => {
      if (!isCurrent(session)) return;
      basePromise = null;
      startTask(session.taskId, true);
    });
    item.append(retry);
    items.push(item);
  }

  if (row.card_id_matches_task_id === false && hasValue(row.card_internal_id)) {
    const item = el('p', 'td-notice-item');
    item.append(
      'The task card was recorded under the historical ID ',
      codeText(row.card_internal_id),
      '. It is listed here as task ',
      codeEl(session.canonicalId),
      '.',
    );
    items.push(item);
  }

  if (session.canonicalId !== session.taskId) {
    const item = el('p', 'td-notice-item');
    item.append('Opened from the alias ', codeText(session.taskId), '.');
    items.push(item);
  }

  notice.append(...items);
  notice.hidden = items.length === 0;
}

function renderSources(row) {
  const list = ui.sourceList;
  list.replaceChildren();
  for (const file of SOURCE_FILES) {
    const li = el('li', 'td-source');
    li.dataset.source = file.key;
    const path = sourcePath(row, file.key);
    const url = sourceUrl(row, file.key);
    if (url) {
      const link = el('a', 'td-source-link');
      link.href = url;
      const name = path.split('/').pop();
      if (name) link.download = name;
      link.type = file.type === 'json' ? 'application/json' : 'text/markdown';
      link.setAttribute('aria-label', `Download ${file.noun} (${file.format})`);
      link.append(el('span', 'td-source-label', file.label), ' ', el('span', 'td-source-format', file.format));
      li.append(link);
    } else {
      li.classList.add('td-source--missing');
      li.append(el('span', 'td-source-label', file.label), ' ', el('span', 'td-source-missing', path ? 'Unavailable' : 'Not recorded'));
    }
    list.append(li);
  }
  ui.footer.hidden = false;
}

function renderRecord(row) {
  const brief={objective:row.objective,occupation:row.occupation,scenario:row.scenario_en,difficulty:row.difficulty};
  ui.panels.brief.content.replaceChildren(renderObject(brief,0));
  ui.panels.deliverables.content.replaceChildren(renderValue('deliverables',row.deliverables||[],0));

}

/* ------------------------------------------------------------------ panels */

function loadPanel(session, key) {
  if (!ui || !isCurrent(session) || !session.row) return;
  const panel = ui.panels[key];
  const sourceKey = PANEL_SOURCES[key];
  const file = SOURCE_FILES.find((f) => f.key === sourceKey);
  if (!panel || !file) return;
  if (!session.panelTokens) session.panelTokens = Object.create(null);

  const url = sourceUrl(session.row, sourceKey);
  panel.content.replaceChildren();
  if (!url) {
    session.panelTokens[key] = null;
    panel.el.removeAttribute('aria-busy');
    const recorded = sourcePath(session.row, sourceKey);
    panel.status.replaceChildren(el(
      'p',
      'td-empty',
      recorded
        ? `The recorded ${file.noun} path cannot be opened safely, so it was not loaded.`
        : `No ${file.noun} file is recorded for this task.`,
    ));
    return;
  }

  const token = {};
  session.panelTokens[key] = token;
  const stillValid = () => isCurrent(session) && session.panelTokens && session.panelTokens[key] === token;
  panel.el.setAttribute('aria-busy', 'true');
  setLoading(panel.status, `Loading ${file.noun}…`);

  fetchCached(url, file.type)
    .catch((err) => {
      throw stageError(err, 'fetch');
    })
    .then((data) => {
      if (!stillValid()) return;
      let node;
      try {
        node = renderPanelContent(key, data);
      } catch (err) {
        throw stageError(err, 'render');
      }
      panel.content.replaceChildren(node);
      panel.status.replaceChildren();
      panel.el.removeAttribute('aria-busy');
      if (key === 'card' && isPlainObject(data)) applyCardTitle(session, data);
    })
    .catch((err) => {
      if (!stillValid()) return;
      console.error(LOG_PREFIX, `The ${file.noun} for task ${session.taskId} failed.`, err);
      panel.el.removeAttribute('aria-busy');
      panel.content.replaceChildren();
      const title = err && err.tdStage === 'render'
        ? `The ${file.noun} could not be displayed.`
        : `The ${file.noun} could not be loaded.`;
      renderError(panel.status, title, describeError(err), () => {
        if (!stillValid()) return;
        focusQuietly(panel.el);
        loadPanel(session, key);
      });
    });
}

function renderPanelContent(key, data) {
  switch (key) {
    case 'card':
      return renderCard(data);
    case 'instructions':
      return renderInstructions(data);
    case 'inputs':
      return renderInputs(data);
    default:
      return renderValue(key, data, 0);
  }
}

function renderCard(card) {
  const wrap = el('div', 'td-card');
  if (isPlainObject(card)) {
    wrap.append(Object.keys(card).length ? renderObject(card, 0) : el('p', 'td-empty', 'The task card has no fields.'));
  } else {
    wrap.append(renderValue('task_card', card, 0));
  }
  return wrap;
}

function renderInstructions(text) {
  if (typeof text !== 'string' || !text.trim()) return el('p', 'td-empty', 'The instructions file is empty.');
  return renderMarkdown(text);
}

/* ---------------------------------------------------------------- markdown */

const MD_FENCE_RE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;
const MD_HEADING_RE = /^\s{0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const MD_RULE_RE = /^\s{0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const MD_LIST_RE = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const MD_QUOTE_RE = /^\s{0,3}>[ \t]?(.*)$/;
const MD_TABLE_ROW_RE = /^\s*\|.*\|\s*$/;
const MD_TABLE_SEP_RE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const MD_SETEXT_RE = /^\s{0,3}(?:=+|-+)\s*$/;
const MD_INLINE_RE = /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|(!?)\[([^\]\n]*)\]\(\s*([^)\s]*)(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/g;

function renderMarkdown(text) {
  const container = el('div', 'td-markdown');
  let source = String(text);
  if (CJK_RE.test(source)) {
    const whole = lookupVariants(source);
    if (whole !== null) {
      source = whole;
      container.classList.add('td-translated');
    }
  }
  appendBlocks(container, parseMarkdown(source), 0);
  return container;
}

function splitTableRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cell = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') {
      cell += '|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      cells.push(cell.trim());
      cell = '';
      continue;
    }
    cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

function parseMarkdown(source) {
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  const isSeparator = (line) => line !== undefined && line.includes('|') && MD_TABLE_SEP_RE.test(line);
  const isTableStart = (idx) => {
    const line = lines[idx];
    if (!line || !line.includes('|')) return false;
    const next = lines[idx + 1];
    if (isSeparator(next)) return true;
    return MD_TABLE_ROW_RE.test(line) && next !== undefined && MD_TABLE_ROW_RE.test(next);
  };
  const startsBlock = (idx) => {
    const line = lines[idx];
    return MD_FENCE_RE.test(line) || MD_HEADING_RE.test(line) || MD_RULE_RE.test(line)
      || MD_QUOTE_RE.test(line) || MD_LIST_RE.test(line) || isTableStart(idx);
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(MD_FENCE_RE);
    if (fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
      const marker = fence[1];
      const fenceChar = marker[0] === '~' ? '~' : '\\x60';
      const closeRe = new RegExp(`^\\s{0,3}${fenceChar}{${marker.length},}\\s*$`);
      const body = [];
      i += 1;
      while (i < lines.length && !closeRe.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', text: body.join('\n'), info: fence[2].trim() });
      continue;
    }

    const heading = line.match(MD_HEADING_RE);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2], raw: line.trim() });
      i += 1;
      continue;
    }

    if (MD_RULE_RE.test(line)) {
      blocks.push({ type: 'rule' });
      i += 1;
      continue;
    }

    if (isTableStart(i)) {
      let header = null;
      const rows = [];
      if (isSeparator(lines[i + 1])) {
        header = splitTableRow(lines[i]);
        i += 2;
      }
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    if (MD_QUOTE_RE.test(line)) {
      const inner = [];
      while (i < lines.length && MD_QUOTE_RE.test(lines[i])) {
        inner.push(lines[i].match(MD_QUOTE_RE)[1]);
        i += 1;
      }
      blocks.push({ type: 'quote', text: inner.join('\n') });
      continue;
    }

    if (MD_LIST_RE.test(line)) {
      const items = [];
      while (i < lines.length) {
        const currentLine = lines[i];
        const lm = currentLine.match(MD_LIST_RE);
        if (lm && !MD_RULE_RE.test(currentLine)) {
          items.push({
            indent: lm[1].replace(/\t/g, '    ').length,
            ordered: /^\d/.test(lm[2]),
            number: parseInt(lm[2], 10),
            text: lm[3].trim(),
            raw: currentLine.trim(),
          });
          i += 1;
          continue;
        }
        if (!currentLine.trim()) {
          let j = i + 1;
          while (j < lines.length && !lines[j].trim()) j += 1;
          if (j < lines.length && ((MD_LIST_RE.test(lines[j]) && !MD_RULE_RE.test(lines[j])) || /^(?: {2,}|\t)\S/.test(lines[j]))) {
            i = j;
            continue;
          }
          break;
        }
        if (items.length && (/^(?: {2,}|\t)/.test(currentLine) || !startsBlock(i))) {
          const last = items[items.length - 1];
          last.text += `\n${currentLine.trim()}`;
          last.raw += `\n${currentLine.trim()}`;
          i += 1;
          continue;
        }
        break;
      }
      if (items.length) blocks.push({ type: 'list', items });
      else i += 1;
      continue;
    }

    const para = [line.trim()];
    i += 1;
    while (i < lines.length && lines[i].trim() && !MD_SETEXT_RE.test(lines[i]) && !startsBlock(i)) {
      para.push(lines[i].trim());
      i += 1;
    }
    if (i < lines.length && MD_SETEXT_RE.test(lines[i])) {
      const level = lines[i].trim().startsWith('=') ? 1 : 2;
      blocks.push({ type: 'heading', level, text: para.join(' '), raw: para.join('\n') });
      i += 1;
      continue;
    }
    blocks.push({ type: 'paragraph', text: para.join('\n') });
  }
  return blocks;
}

function stripBlockMarker(text) {
  return String(text).replace(/^\s{0,3}(?:#{1,6}[ \t]+|[-*+][ \t]+|\d{1,9}[.)][ \t]+|>[ \t]?)/, '');
}

function appendRich(parent, text, raw) {
  let segments = translateSegments(text);
  if (raw && raw !== text && segments.some((s) => s.state === 'pending')) {
    const alternate = lookupVariants(raw);
    if (alternate !== null) segments = [{ text: stripBlockMarker(alternate), state: 'translated' }];
  }
  appendSegments(parent, segments, true);
}

function unescapeMarkdown(text) {
  return text.replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1');
}

function appendInline(parent, text) {
  const source = String(text);
  let last = 0;
  for (const match of source.matchAll(MD_INLINE_RE)) {
    if (match.index > last) parent.append(unescapeMarkdown(source.slice(last, match.index)));
    if (match[1] !== undefined) {
      parent.append(codeEl(match[1], 'td-md-inline-code'));
    } else if (match[2] !== undefined || match[3] !== undefined) {
      parent.append(el('strong', 'td-md-strong', unescapeMarkdown(match[2] !== undefined ? match[2] : match[3])));
    } else {
      const isImage = match[4] === '!';
      const label = unescapeMarkdown(match[5] || '');
      const target = match[6] || '';
      const span = el('span', isImage ? 'td-md-image' : 'td-md-link');
      if (isImage) span.append(label ? `Image: ${label}` : 'Image');
      else span.append(label || target);
      if (target && target !== label) span.append(' (', codeEl(target, 'td-md-url'), ')');
      parent.append(span);
    }
    last = match.index + match[0].length;
  }
  if (last < source.length) parent.append(unescapeMarkdown(source.slice(last)));
}

function codeBlockText(text) {
  if (!CJK_RE.test(text)) return text;
  const whole = lookupVariants(text);
  if (whole !== null) return whole;
  return text
    .split('\n')
    .map((line) => {
      if (!CJK_RE.test(line)) return line;
      const indent = line.match(/^\s*/)[0];
      const translated = lookupVariants(line);
      return indent + (translated !== null ? translated : `[${PENDING_TRANSLATION}]`);
    })
    .join('\n');
}

function createMdList(item, nested) {
  const list = el(item.ordered ? 'ol' : 'ul', nested ? 'td-md-list td-md-list--nested' : 'td-md-list');
  if (item.ordered && Number.isFinite(item.number) && item.number !== 1) list.start = item.number;
  return list;
}

function renderMdList(block) {
  const first = block.items[0];
  const root = createMdList(first, false);
  const stack = [{ indent: first.indent, list: root, last: null }];
  for (const item of block.items) {
    let top = stack[stack.length - 1];
    if (item.indent > top.indent + 1 && top.last && stack.length < 6) {
      const sub = createMdList(item, true);
      top.last.append(sub);
      top = { indent: item.indent, list: sub, last: null };
      stack.push(top);
    } else {
      while (stack.length > 1 && item.indent < top.indent) {
        stack.pop();
        top = stack[stack.length - 1];
      }
    }
    const li = el('li', 'td-md-item');
    appendRich(li, item.text, item.raw);
    top.list.append(li);
    top.last = li;
  }
  return root;
}

function renderMdTable(block) {
  const wrap = el('div', 'td-md-table-wrap');
  wrap.tabIndex = 0;
  const table = el('table', 'td-table td-md-table');
  const widths = block.rows.map((r) => r.length);
  if (block.header) widths.push(block.header.length);
  const columns = Math.max(1, ...widths);
  if (block.header) {
    const thead = el('thead');
    const tr = el('tr');
    for (let c = 0; c < columns; c += 1) {
      const th = el('th');
      th.scope = 'col';
      appendRich(th, block.header[c] !== undefined ? block.header[c] : '');
      tr.append(th);
    }
    thead.append(tr);
    table.append(thead);
  }
  const tbody = el('tbody');
  for (const row of block.rows) {
    const tr = el('tr');
    for (let c = 0; c < columns; c += 1) {
      const td = el('td');
      appendRich(td, row[c] !== undefined ? row[c] : '');
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);
  wrap.append(table);
  return wrap;
}

function appendBlocks(parent, blocks, depth) {
  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = Math.min(6, block.level + 3);
        const heading = el(`h${level}`, `td-md-heading td-md-h${block.level}`);
        appendRich(heading, block.text, block.raw);
        parent.append(heading);
        break;
      }
      case 'paragraph': {
        const p = el('p', 'td-md-p');
        appendRich(p, block.text);
        parent.append(p);
        break;
      }
      case 'list':
        parent.append(renderMdList(block));
        break;
      case 'code': {
        const pre = el('pre', 'td-md-code');
        pre.tabIndex = 0;
        pre.append(el('code', 'td-md-code-text', codeBlockText(block.text)));
        parent.append(pre);
        break;
      }
      case 'quote': {
        const quote = el('blockquote', 'td-md-quote');
        if (depth < 3) {
          appendBlocks(quote, parseMarkdown(block.text), depth + 1);
        } else {
          const p = el('p', 'td-md-p');
          appendRich(p, block.text);
          quote.append(p);
        }
        parent.append(quote);
        break;
      }
      case 'rule':
        parent.append(el('hr', 'td-md-rule'));
        break;
      case 'table':
        parent.append(renderMdTable(block));
        break;
      default:
        break;
    }
  }
}

/* ------------------------------------------------------------------ inputs */

const MANIFEST_LIST_KEYS = ['files', 'inputs', 'input_files', 'items', 'entries', 'assets'];
const FILE_PATH_KEYS = ['path', 'relative_path', 'rel_path', 'file_path', 'file', 'filename', 'file_name', 'name'];
const FILE_SIZE_KEYS = ['size_bytes', 'bytes', 'file_size_bytes', 'size'];
const FILE_HASH_KEYS = ['sha256', 'sha_256', 'hash', 'checksum'];
const FILE_DURATION_KEYS = ['video_seconds', 'duration_seconds', 'duration_s'];
const FILE_MIME_KEYS = ['mime_type', 'media_type', 'content_type', 'mimetype'];

const isNonEmptyString = (v) => typeof v === 'string' && v.trim() !== '';
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

function firstKey(obj, keys, predicate) {
  for (const key of keys) {
    if (hasOwn(obj, key) && predicate(obj[key])) return key;
  }
  return null;
}

function extractManifestFiles(manifest) {
  if (Array.isArray(manifest)) return { files: manifest, rest: null };
  if (!isPlainObject(manifest)) return { files: [], rest: null };
  let filesKey = MANIFEST_LIST_KEYS.find((k) => Array.isArray(manifest[k])) || null;
  if (!filesKey) {
    filesKey = Object.keys(manifest).find((k) => Array.isArray(manifest[k]) && manifest[k].some(isPlainObject)) || null;
  }
  if (!filesKey) {
    const entries = Object.entries(manifest);
    const looksLikeMap = entries.length > 0 && entries.every(([, v]) => isPlainObject(v)
      && (firstKey(v, FILE_SIZE_KEYS, isFiniteNumber) || firstKey(v, FILE_HASH_KEYS, isNonEmptyString)));
    if (looksLikeMap) {
      return {
        files: entries.map(([k, v]) => (firstKey(v, FILE_PATH_KEYS, isNonEmptyString) ? v : { path: k, ...v })),
        rest: null,
      };
    }
    return { files: [], rest: manifest };
  }
  const rest = {};
  for (const [k, v] of Object.entries(manifest)) {
    if (k !== filesKey) rest[k] = v;
  }
  return { files: manifest[filesKey], rest };
}

function normalizeFile(entry) {
  if (typeof entry === 'string') {
    const ext = extensionOf(entry);
    return { path: entry.trim() || null, ext, size: null, sha: null, duration: null, isVideo: VIDEO_EXTENSIONS.has(ext), extra: null };
  }
  if (!isPlainObject(entry)) {
    return { path: null, ext: '', size: null, sha: null, duration: null, isVideo: false, extra: entry === undefined ? null : { value: entry } };
  }
  const pathKey = firstKey(entry, FILE_PATH_KEYS, isNonEmptyString);
  const sizeKey = firstKey(entry, FILE_SIZE_KEYS, isFiniteNumber);
  const hashKey = firstKey(entry, FILE_HASH_KEYS, isNonEmptyString);
  const durationKey = firstKey(entry, FILE_DURATION_KEYS, isFiniteNumber);
  const mimeKey = firstKey(entry, FILE_MIME_KEYS, isNonEmptyString);
  const path = pathKey ? entry[pathKey].trim() : null;
  const ext = extensionOf(path);
  const mime = mimeKey ? entry[mimeKey] : '';
  const used = new Set([pathKey, sizeKey, hashKey, durationKey].filter(Boolean));
  const extra = {};
  for (const [k, v] of Object.entries(entry)) {
    if (!used.has(k)) extra[k] = v;
  }
  return {
    path,
    ext,
    size: sizeKey ? entry[sizeKey] : null,
    sha: hashKey ? entry[hashKey].trim() : null,
    duration: durationKey ? entry[durationKey] : null,
    isVideo: VIDEO_EXTENSIONS.has(ext) || /^video\//i.test(mime) || durationKey !== null,
    extra: Object.keys(extra).length ? extra : null,
  };
}

function fileKindLabel(file) {
  const extLabel = file.ext ? (hasOwn(WORD_MAP, file.ext) ? WORD_MAP[file.ext] : file.ext.toUpperCase()) : '';
  if (file.isVideo) return extLabel ? `Video (${extLabel})` : 'Video';
  return extLabel ? `${extLabel} file` : 'File';
}

function renderInputs(manifest) {
  const wrap = el('div', 'td-inputs');
  wrap.append(el('p', 'td-panel-note', 'Input files are listed as metadata only. They are not hosted on this site.'));

  if (!Array.isArray(manifest) && !isPlainObject(manifest)) {
    wrap.append(renderValue('input_manifest', manifest, 0));
    return wrap;
  }

  const { files } = extractManifestFiles(manifest);
  const normalized = files.map(normalizeFile);

  if (!normalized.length) {
    wrap.append(el('p', 'td-empty', 'The input manifest does not list any files.'));
  } else {
    const sized = normalized.filter((f) => f.size !== null);
    const videos = normalized.filter((f) => f.isVideo);
    const timed = normalized.filter((f) => f.duration !== null);
    const stats = el('dl', 'td-input-stats');
    const stat = (label, value) => {
      const item = el('div');
      item.append(el('dd', null, value), el('dt', null, label));
      stats.append(item);
    };
    stat('Input files', fmtInt(normalized.length));
    stat('Videos included', fmtInt(videos.length));
    if (sized.length) {
      const total = sized.reduce((sum, f) => sum + f.size, 0);
      stat(sized.length < normalized.length ? 'Recorded size' : 'Total size', formatBytes(total));
    }
    if (timed.length) {
      const seconds = timed.reduce((sum, f) => sum + f.duration, 0);
      stat('Recorded duration', formatDuration(seconds));
    }
    const inventory = el('details', 'td-input-list');
    inventory.append(el('summary', 'td-disclosure-summary', `Browse ${plural(normalized.length, 'input file')}`), renderInputTable(normalized));
    wrap.append(stats, inventory);
  }

  return wrap;
}

function renderInputTable(files) {
  const showDuration = files.some((f) => f.duration !== null);
  const names = new Map();
  for (const file of files) {
    const name = file.path?.split('/').pop();
    names.set(name, (names.get(name) || 0) + 1);
  }
  const captionId = uid('td-inputs-caption');

  const wrap = el('div', 'td-table-wrap');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-labelledby', captionId);

  const table = el('table', 'td-table td-inputs-table');
  const caption = el('caption', 'td-table-caption', 'Input files (metadata only)');
  caption.id = captionId;
  table.append(caption);

  const columns = ['File', 'Type', 'Size'];
  if (showDuration) columns.push('Duration');

  const thead = el('thead');
  const headRow = el('tr');
  for (const label of columns) {
    const th = el('th', null, label);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  table.append(thead);

  const tbody = el('tbody');
  for (const file of files) {
    const tr = el('tr', file.isVideo ? 'td-input-row td-input-row--video' : 'td-input-row');

    const nameCell = el('td', 'td-file');
    if (!file.path) {
      nameCell.append(el('span', 'td-empty', 'Unnamed file'));
    } else {
      const name = file.path.split('/').pop();
      const node = codeText(names.get(name) > 1 ? file.path : name, 'td-path');
      node.title = file.path;
      nameCell.append(node);
      if (node.classList.contains('td-pending') && file.ext) nameCell.append(' ', codeEl(`.${file.ext}`));
    }
    tr.append(nameCell);

    tr.append(el('td', 'td-file-type', fileKindLabel(file)));

    const sizeCell = el('td', 'td-file-size');
    if (file.size !== null) sizeCell.textContent = formatBytes(file.size);
    else sizeCell.append(el('span', 'td-empty', 'Not recorded'));
    tr.append(sizeCell);

    if (showDuration) {
      const durationCell = el('td', 'td-file-duration');
      if (file.duration !== null) durationCell.textContent = formatDuration(file.duration);
      else durationCell.append(el('span', 'td-empty', '—'));
      tr.append(durationCell);
    }

    tbody.append(tr);
  }
  table.append(tbody);
  wrap.append(table);
  return wrap;
}

/* ------------------------------------------------------------------ rubric */

function resolveMount(mod) {
  if (!mod) return null;
  if (typeof mod.mountRubricInspector === 'function') return mod.mountRubricInspector;
  if (mod.default && typeof mod.default.mountRubricInspector === 'function') return mod.default.mountRubricInspector;
  if (typeof mod.default === 'function') return mod.default;
  return null;
}

function normalizeHandle(result) {
  if (typeof result === 'function') return { destroy: result };
  if (result && typeof result.destroy === 'function') return result;
  return null;
}

function ensureRubric(session) {
  if (!ui || !isCurrent(session) || !session.row) return;
  if (session.rubricState !== 'idle') return;
  const panel = ui.panels.rubric;
  const url = sourceUrl(session.row, 'rubric');

  if (!url) {
    session.rubricState = 'missing';
    panel.el.removeAttribute('aria-busy');
    const recorded = sourcePath(session.row, 'rubric');
    panel.status.replaceChildren(el(
      'p',
      'td-empty',
      recorded
        ? 'The recorded rubric path cannot be opened safely, so it was not loaded.'
        : 'No rubric file is recorded for this task.',
    ));
    return;
  }

  const token = {};
  session.rubricToken = token;
  session.rubricState = 'loading';
  const stillValid = () => isCurrent(session) && session.rubricToken === token;
  panel.el.setAttribute('aria-busy', 'true');
  setLoading(panel.status, 'Loading rubric…');
  ui.rubricRoot.replaceChildren();

  const rubricPromise = fetchCached(url, 'json').catch((err) => {
    throw stageError(err, 'fetch');
  });
  const modulePromise = importInspector().catch((err) => {
    throw stageError(err, 'import');
  });

  Promise.all([rubricPromise, modulePromise])
    .then(([rubric, mod]) => {
      if (!stillValid()) return undefined;
      const mount = resolveMount(mod);
      if (!mount) throw stageError(new Error('The rubric viewer is unavailable.'), 'import');
      let result;
      try {
        result = mount(ui.rubricRoot, { rubric, translations: translationsMap });
      } catch (err) {
        throw stageError(err, 'mount');
      }
      return Promise.resolve(result).then(
        (resolved) => {
          const handle = normalizeHandle(resolved);
          if (!stillValid()) {
            destroyHandle(handle);
            return;
          }
          session.rubricHandle = handle;
          session.rubricState = 'ready';
          panel.status.replaceChildren();
          panel.el.removeAttribute('aria-busy');
        },
        (err) => {
          throw stageError(err, 'mount');
        },
      );
    })
    .catch((err) => {
      if (!stillValid()) return;
      console.error(LOG_PREFIX, `The rubric for task ${session.taskId} failed.`, err);
      destroyHandle(session.rubricHandle);
      session.rubricHandle = null;
      session.rubricState = 'error';
      panel.el.removeAttribute('aria-busy');
      if (ui) ui.rubricRoot.replaceChildren();
      const stage = err && err.tdStage;
      const title = stage === 'import'
        ? 'The rubric viewer could not be loaded.'
        : stage === 'mount'
          ? 'The rubric could not be displayed.'
          : 'The rubric could not be loaded.';
      renderError(panel.status, title, describeError(err), () => {
        if (!isCurrent(session) || session.rubricState !== 'error') return;
        focusQuietly(panel.el);
        session.rubricState = 'idle';
        ensureRubric(session);
      });
    });
}

/* --------------------------------------------------------------- bootstrap */

if (typeof window !== 'undefined' && !window.See2WorkTaskDetail) {
  window.See2WorkTaskDetail = Object.freeze({ openTask, closeTask, eventName: OPEN_EVENT });
}

// A shared task link opens the print; browser Back restores the previous page state.
window.addEventListener('popstate',()=>{const id=readState().get('task');if(id)startTask(id,false);else if(ui&&isDialogOpen())closeDialog(true)});
const initialTask=readState().get('task');
if(initialTask){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>startTask(initialTask,false),{once:true});else startTask(initialTask,false);}
