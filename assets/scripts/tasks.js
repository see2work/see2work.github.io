import {loadCatalog,deliverableFormat} from './lib/data.js?release=final-20261127';
import {readState,writeState,taskURL} from './lib/state.js';
import {capturePositions,flip} from './lib/motion.js';
/**
 * assets/scripts/tasks.js: See2Work task atlas (brief task catalogue).
 *
 * Self-starts on #task-explorer-root and fetches assets/data/source/tasks.json
 * (the path can be overridden with data-tasks-src on the root element).
 * Also exports mountTaskAtlas(root, { tasks }), which returns { openTask, destroy }.
 *
 * This module only renders the catalogue. It adds no styles and no dialog.
 * Opening a task dispatches the following event for the separate details module:
 *   window CustomEvent('see2work:task-open', { detail: { taskId } })
 *
 * Class map for the stylesheet:
 *   #task-explorer-root[data-task-atlas="loading|error|ready"]
 *   .task-atlas[data-state][data-filtered][data-results]  (+ --loading | --error | --ready)
 *     .task-atlas__message[role] > .task-atlas__message-title, .task-atlas__message-detail
 *     button.task-atlas__retry
 *     .task-atlas__toolbar
 *       p.task-atlas__summary
 *       .task-atlas__controls
 *         form.task-atlas__search > label.task-atlas__label, input.task-atlas__search-input, p.task-atlas__hint
 *         .task-atlas__field(--scenario|--difficulty) > label.task-atlas__label, select.task-atlas__select[data-filter]
 *         button.task-atlas__reset[disabled]
 *       .task-atlas__domains[role=group] > p.task-atlas__group-label, .task-atlas__domain-list
 *         button.task-atlas__domain(--all)[aria-pressed][data-domain]  style="--task-color"
 *           .task-atlas__domain-swatch, .task-atlas__domain-label, .task-atlas__domain-count
 *     .task-atlas__results
 *       p.task-atlas__count[role=status] > strong.task-atlas__count-shown, .task-atlas__count-total, .task-atlas__count-filters
 *       ul.task-atlas__list > li.task-atlas__item > article.task-card
 *       .task-atlas__empty > p.task-atlas__empty-title, p.task-atlas__empty-hint, button.task-atlas__empty-reset
 *   article.task-card[data-task-id][data-domain][data-difficulty][data-scenario]  style="--task-color"
 *     .task-card__frame[aria-hidden][data-rubric-items][data-input-files][data-input-videos]
 *         style="--rubric-items; --input-files; --input-videos"
 *       .task-card__frame-number
 *       .task-card__marks--rubric > .task-card__mark--rubric[data-polarity?]
 *       .task-card__marks--files  > .task-card__mark--file
 *       .task-card__marks--videos > .task-card__mark--video
 *       .task-card__mark--more (overflow, text "+n")
 *     .task-card__body
 *       header.task-card__header > h3.task-card__title, p.task-card__id > .task-card__id-label, code.task-card__id-value
 *       .task-card__brief > p.task-card__occupation, p.task-card__objective (each: .task-card__label + value span)
 *       dl.task-card__facts > .task-card__fact[data-fact] > dt.task-card__term, dd.task-card__value[data-level?]
 *     footer.task-card__footer > button.task-card__open
 */

const SOURCE_URL = 'assets/data/tasks/index.json';
const ROOT_ID = 'task-explorer-root';
const OPEN_EVENT = 'see2work:task-open';
const FETCH_TIMEOUT_MS = 20000;
const MAX_RUBRIC_MARKS = 32;
const MAX_INPUT_MARKS = 12;

const DOMAINS = Object.freeze(
  [
    ['Media & communication', 'media', 'Media & communication', '#f59e3b'],
    ['Healthcare & care', 'healthcare', 'Healthcare & care', '#4fd1a1'],
    ['Software & interaction', 'software', 'Software & interaction', '#6e9cff'],
    ['Architecture & infrastructure', 'architecture', 'Architecture & infrastructure', '#cdb08a'],
    ['Business & operations', 'business', 'Business & operations', '#ea7bc6'],
    ['Law & public safety', 'law', 'Law & public safety', '#a48bfa'],
    ['Education & coaching', 'education', 'Education & coaching', '#f2d057'],
    ['Science, environment & geography', 'science', 'Science, environment & geography', '#3bc4d6'],
    ['Product & manufacturing', 'product', 'Product & manufacturing', '#a6d45c'],
  ].map(([source, key, label, color]) => Object.freeze({ source, key, label, color })),
);
const OTHER_DOMAIN = Object.freeze({ source: '', key: 'other', label: 'Other domain', color: '#9a9a9a' });

const DIFFICULTIES = Object.freeze(
  [
    ['basic', 'Basic'],
    ['medium', 'Medium'],
    ['hard', 'Hard'],
  ].map(([key, label]) => Object.freeze({ key, label })),
);
const UNRATED = Object.freeze({ key: 'unrated', label: 'Unrated' });

const DOMAIN_LOOKUP = new Map();
for (const domain of DOMAINS) {
  DOMAIN_LOOKUP.set(domain.source, domain);
  DOMAIN_LOOKUP.set(domain.key, domain);
  DOMAIN_LOOKUP.set(domain.label.toLowerCase(), domain);
}
const DIFFICULTY_LOOKUP = new Map(DIFFICULTIES.map((difficulty) => [difficulty.key, difficulty]));

const NUMBER = new Intl.NumberFormat('en-US');
const COLLATOR = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

const instances = new WeakMap();
const originals = new WeakMap();
let mountSequence = 0;

class CatalogueError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CatalogueError';
  }
}

/* ------------------------------------------------------------------ helpers */

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value) {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function toCount(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
}

function fold(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokenize(query) {
  return fold(query)
    .split(/\s+/)
    .map((term) => term.replace(/^["'“”‘’]+|["'“”‘’]+$/g, ''))
    .filter(Boolean);
}

function plural(count, singular, pluralForm) {
  return `${NUMBER.format(count)} ${count === 1 ? singular : pluralForm}`;
}

function countText(count) {
  return count == null ? 'Not listed' : NUMBER.format(count);
}

function formatBytes(bytes) {
  if (bytes == null || bytes <= 0) return '';
  if (bytes === 1) return '1 byte';
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[unit]}`;
}

function slug(value) {
  return value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function hasTextSelection() {
  const selection = typeof window.getSelection === 'function' ? window.getSelection() : null;
  return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
}

/** Minimal element builder: text is always set through textContent / text nodes. */
function h(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  const { className, text, attrs, data, vars } = options;
  if (className) node.className = className;
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  if (data) {
    for (const [name, value] of Object.entries(data)) {
      if (value != null) node.dataset[name] = String(value);
    }
  }
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      if (value != null) node.style.setProperty(name, String(value));
    }
  }
  if (text != null) node.textContent = String(text);
  for (const child of [].concat(children)) {
    if (child == null || child === false || child === '') continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

function rememberOriginal(root) {
  if (!originals.has(root)) originals.set(root, Array.from(root.childNodes));
}

function restoreOriginal(root) {
  const nodes = originals.get(root) || [];
  originals.delete(root);
  root.replaceChildren(...nodes);
}

/* ------------------------------------------------------------- data shaping */

function resolveDomain(value) {
  const raw = cleanText(value);
  return DOMAIN_LOOKUP.get(raw) || DOMAIN_LOOKUP.get(raw.toLowerCase()) || OTHER_DOMAIN;
}

function resolveDifficulty(value) {
  const raw = cleanText(value).toLowerCase();
  if (DIFFICULTY_LOOKUP.has(raw)) return DIFFICULTY_LOOKUP.get(raw);
  if (!raw) return UNRATED;
  return Object.freeze({
    key: slug(raw) || UNRATED.key,
    label: raw.charAt(0).toUpperCase() + raw.slice(1),
  });
}

function polarityToken(value) {
  const raw = cleanText(value).toLowerCase();
  if (!raw) return '';
  if (raw === '+' || raw === 'pos') return 'positive';
  if (raw === '-' || raw === '−' || raw === 'neg') return 'negative';
  return slug(raw) || 'other';
}

/**
 * Returns one polarity token per rubric item when the summary can be read that way
 * (array of per-item polarities, or an object of polarity → count that sums to the item count).
 * Otherwise returns null and plain marks are drawn.
 */
function polarityTokens(polarities, expected) {
  if (!expected) return null;
  const tokens = [];
  if (Array.isArray(polarities)) {
    for (const entry of polarities) {
      const token =
        typeof entry === 'string' || typeof entry === 'number'
          ? polarityToken(entry)
          : isObject(entry)
            ? polarityToken(entry.polarity ?? entry.name ?? entry.type)
            : '';
      if (!token) return null;
      tokens.push(token);
      if (tokens.length > expected) return null;
    }
  } else if (isObject(polarities)) {
    for (const [name, value] of Object.entries(polarities)) {
      const count = toCount(value);
      const token = polarityToken(name);
      if (count == null || !token || tokens.length + count > expected) return null;
      for (let index = 0; index < count; index += 1) tokens.push(token);
    }
  } else {
    return null;
  }
  return tokens.length === expected ? Object.freeze(tokens) : null;
}

function toView(row, taskId, index) {
  const input = isObject(row.input_summary) ? row.input_summary : {};
  const rubric = isObject(row.rubric_summary) ? row.rubric_summary : {};
  const scenarioLabel = cleanText(row.scenario_en) || 'Unspecified scenario';
  const scenarioId = cleanText(row.scenario_id);
  const rubricItems = toCount(rubric.items);
  return Object.freeze({
    taskId,
    index,
    workflow: cleanText(row.workflow) || `Task ${taskId}`,
    occupation: cleanText(row.occupation),
    objective: cleanText(row.objective),
    domain: resolveDomain(row.domain),
    difficulty: resolveDifficulty(row.difficulty),
    scenarioId,
    scenarioLabel,
    scenarioKey: scenarioId || `scenario:${scenarioLabel}`,
    files: toCount(input.files),
    videos: toCount(input.videos),
    bytes: toCount(input.bytes),
    rubricItems,
    formats:[...new Set((row.deliverables||[]).map(d=>deliverableFormat(d)))],
    polarityMarks: polarityTokens(rubric.polarities, rubricItems || 0),
  });
}

function buildHaystack(view) {
  const id = view.taskId;
  return fold(
    [
      id,
      id.replace(/[_\-./:]+/g, ' '),
      id.replace(/[^0-9a-z]+/gi, ''),
      view.workflow,
      view.occupation,
      view.objective,
      view.scenarioLabel,
      view.scenarioId,
      view.domain.label,
      view.difficulty.label,
      ...view.formats,
    ]
      .filter(Boolean)
      .join('\n'),
  );
}

/* ------------------------------------------------------------- card markup */

function markStrip(stripKind, markKind, count, max, polarity) {
  const strip = h('span', {
    className: `task-card__marks task-card__marks--${stripKind}`,
    data: { count },
  });
  const shown = count > max ? max - 1 : count;
  for (let index = 0; index < shown; index += 1) {
    strip.append(
      h('span', {
        className: `task-card__mark task-card__mark--${markKind}`,
        data: polarity ? { polarity: polarity[index] } : null,
      }),
    );
  }
  if (count > shown) {
    strip.append(h('span', { className: 'task-card__mark task-card__mark--more', text: `+${count - shown}` }));
  }
  return strip;
}

function buildFrame(view) {
  const rubricCount = view.rubricItems ?? 0;
  const fileCount = view.files ?? 0;
  const videoCount = view.videos ?? 0;
  return h(
    'div',
    {
      className: 'task-card__frame',
      attrs: { 'aria-hidden': 'true', title: `${rubricCount} criteria · ${fileCount} input files, including ${videoCount} videos. Filled: positive; outlined: negative; grey: functional.` },
      data: { rubricItems: rubricCount, inputFiles: fileCount, inputVideos: videoCount },
      vars: { '--rubric-items': rubricCount, '--input-files': fileCount, '--input-videos': videoCount },
    },
    [
      h('span', { className: 'task-card__frame-number', text: String(view.index + 1).padStart(3, '0') }),
      markStrip('rubric', 'rubric', rubricCount, MAX_RUBRIC_MARKS, view.polarityMarks),
      markStrip('files', 'file', fileCount, MAX_INPUT_MARKS, null),
      markStrip('videos', 'video', videoCount, MAX_INPUT_MARKS, null),
    ],
  );
}

function fact(key, term, value, level) {
  return h('div', { className: 'task-card__fact', data: { fact: key } }, [
    h('dt', { className: 'task-card__term', text: term }),
    h('dd', { className: 'task-card__value', data: level ? { level } : null, text: value }),
  ]);
}

function buildCard(view, uid) {
  const titleId = `${uid}-task-${view.index}`;
  const size = formatBytes(view.bytes);

  const header = h('header', { className: 'task-card__header' }, [
    h('h3', { className: 'task-card__title', attrs: { id: titleId }, text: view.workflow }),
    h('p', { className: 'task-card__id' }, [
      h('span', { className: 'task-card__id-label', text: 'Task ID' }),
      ' ',
      h('code', { className: 'task-card__id-value', text: view.taskId }),
    ]),
  ]);

  const brief = h('div', { className: 'task-card__brief' }, [
    view.occupation &&
      h('p', { className: 'task-card__occupation' }, [
        h('span', { className: 'task-card__label', text: 'Occupation' }),
        ' ',
        h('span', { className: 'task-card__occupation-value', text: view.occupation }),
      ]),
    view.objective &&
      h('p', { className: 'task-card__objective' }, [
        h('span', { className: 'task-card__label', text: 'Objective' }),
        ' ',
        h('span', { className: 'task-card__objective-value', text: view.objective }),
      ]),
  ]);

  const facts = h('dl', { className: 'task-card__facts' }, [
    fact('domain', 'Domain', view.domain.label),
    fact('scenario', 'Scenario', view.scenarioLabel),
    fact('difficulty', 'Difficulty', view.difficulty.label, view.difficulty.key),
    fact('rubric', 'Rubric items', countText(view.rubricItems)),
    fact('files', 'Input files', countText(view.files)),
    fact('videos', 'Input videos', countText(view.videos)),
    size && fact('size', 'Input size', size),
  ]);

  const openButton = h('a', {
    className: 'task-card__open',
    attrs: { href:taskURL(view.taskId), 'aria-label': `Open details for task ${view.taskId}: ${view.workflow}` },
    data: { action: 'open-task', taskId: view.taskId },
    text: 'Open details',
  });

  return h(
    'article',
    {
      className: 'task-card',
      attrs: { 'aria-labelledby': titleId },
      data: {
        taskId: view.taskId,
        domain: view.domain.key,
        difficulty: view.difficulty.key,
        scenario: view.scenarioId || null,
      },
      vars: { '--task-color': view.domain.color },
    },
    [
      buildFrame(view),
      h('div', { className: 'task-card__body' }, [header, brief, facts, h('div',{className:'task-card__formats'},view.formats.map(format=>h('span',{className:'task-card__format',text:format})))]),
      h('footer', { className: 'task-card__footer' }, [openButton]),
    ],
  );
}

function buildRecords(rows, uid) {
  const records = [];
  const seen = new Set();
  for (const row of rows) {
    if (!isObject(row)) continue;
    const taskId = cleanText(row.task_id);
    if (!taskId) {
      console.warn('[task-atlas] Ignored a task row without task_id.');
      continue;
    }
    if (seen.has(taskId)) {
      console.warn(`[task-atlas] Ignored duplicate task_id "${taskId}".`);
      continue;
    }
    seen.add(taskId);
    const view = toView(row, taskId, records.length);
    const card = buildCard(view, uid);
    const item = h('li', { className: 'task-atlas__item', data: { taskId } }, [card]);
    records.push({ view, card, item, haystack: buildHaystack(view) });
  }
  return records;
}

function buildScenarioOptions(records) {
  const byKey = new Map();
  for (const { view } of records) {
    let entry = byKey.get(view.scenarioKey);
    if (!entry) {
      entry = { key: view.scenarioKey, label: view.scenarioLabel, domainLabel: view.domain.label, count: 0 };
      byKey.set(view.scenarioKey, entry);
    }
    entry.count += 1;
  }
  const labelUse = new Map();
  for (const entry of byKey.values()) labelUse.set(entry.label, (labelUse.get(entry.label) || 0) + 1);
  return Array.from(byKey.values(), (entry) =>
    Object.freeze({
      key: entry.key,
      count: entry.count,
      display: labelUse.get(entry.label) > 1 ? `${entry.label} (${entry.domainLabel})` : entry.label,
    }),
  ).sort((a, b) => COLLATOR.compare(a.display, b.display));
}

function makeDomainButton(domain, count, listId, isAll) {
  return h(
    'button',
    {
      className: `task-atlas__domain${isAll ? ' task-atlas__domain--all' : ''}`,
      attrs: {
        type: 'button',
        'aria-pressed': 'false',
        'aria-controls': listId,
        'aria-label': `${domain.label} (${plural(count, 'task', 'tasks')})`,
        disabled: count === 0,
      },
      data: { action: 'domain', domain: domain.key },
      vars: domain.color ? { '--task-color': domain.color } : null,
    },
    [
      h('span', { className: 'task-atlas__domain-swatch', attrs: { 'aria-hidden': 'true' } }),
      h('span', { className: 'task-atlas__domain-label', text: domain.label }),
      h('span', { className: 'task-atlas__domain-count', text: NUMBER.format(count) }),
    ],
  );
}

/* ------------------------------------------------------------------- mount */

/**
 * Mounts the task atlas into root using an already-loaded task array.
 * The source rows are only read and are never mutated.
 * @param {Element} root
 * @param {{ tasks: Array<object> }} options
 * @returns {{ openTask: (taskId: string) => boolean, destroy: () => void }}
 */
export function mountTaskAtlas(root, { tasks } = {}) {
  if (!root || typeof root.replaceChildren !== 'function') {
    throw new TypeError('mountTaskAtlas: a root element is required.');
  }
  if (!Array.isArray(tasks)) {
    throw new TypeError('mountTaskAtlas: options.tasks must be an array.');
  }

  const previous = instances.get(root);
  if (previous) previous.destroy();
  rememberOriginal(root);

  mountSequence += 1;
  const uid = `task-atlas-${mountSequence}`;
  const ids = {
    search: `${uid}-search`,
    hint: `${uid}-search-hint`,
    scenario: `${uid}-scenario`,
    difficulty: `${uid}-difficulty`,
    domains: `${uid}-domains-label`,
    list: `${uid}-list`,
  };

  const records = buildRecords(tasks, uid);
  const total = records.length;
  const byId = new Map(records.map((record) => [record.view.taskId, record]));

  const domainCounts = new Map();
  const difficultyCounts = new Map();
  const difficultyOptions = DIFFICULTIES.slice();
  for (const { view } of records) {
    domainCounts.set(view.domain.key, (domainCounts.get(view.domain.key) || 0) + 1);
    difficultyCounts.set(view.difficulty.key, (difficultyCounts.get(view.difficulty.key) || 0) + 1);
    if (!difficultyOptions.some((option) => option.key === view.difficulty.key)) {
      difficultyOptions.push(view.difficulty);
    }
  }
  const domainOptions = DOMAINS.slice();
  if (domainCounts.get(OTHER_DOMAIN.key)) domainOptions.push(OTHER_DOMAIN);
  const domainByKey = new Map(domainOptions.map((domain) => [domain.key, domain]));
  const difficultyByKey = new Map(difficultyOptions.map((difficulty) => [difficulty.key, difficulty]));
  const scenarios = buildScenarioOptions(records);
  const scenarioByKey = new Map(scenarios.map((scenario) => [scenario.key, scenario]));
  const domainsWithTasks = domainOptions.filter((domain) => domainCounts.get(domain.key)).length;

  const orders=['catalog','criteria-desc','criteria-asc','inputs-desc','title'];
  function fromURL(){const p=readState(),domain=p.get('domain')==='health'?'healthcare':p.get('domain');return {query:p.get('q')||'',domain:domainByKey.has(domain)?domain:'',scenario:scenarioByKey.has(p.get('scenario'))?p.get('scenario'):'',difficulty:difficultyByKey.has(p.get('difficulty'))?p.get('difficulty'):'',order:orders.includes(p.get('order'))?p.get('order'):'catalog'};}
  const state = fromURL();
  let destroyed = false;
  let lastSignature = null;
  let lastCountKey = null;
  let instance = null;

  /* Toolbar */
  const searchInput = h('input', {
    className: 'task-atlas__search-input',
    attrs: {
      id: ids.search,
      type: 'search',
      name: 'task-search',
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: 'Task ID, workflow, occupation…',
      'aria-describedby': ids.hint,
      'aria-controls': ids.list,
    },
  });
  const searchForm = h('form', { className: 'task-atlas__search', attrs: { role: 'search', 'aria-label': 'Task catalogue' } }, [
    h('label', { className: 'task-atlas__label', attrs: { for: ids.search }, text: 'Search tasks' }),
    searchInput,
    h('p', {
      className: 'task-atlas__hint',
      attrs: { id: ids.hint },
      text: 'Matches task ID, workflow, occupation, objective, scenario and deliverable formats.',
    }),
  ]);

  const scenarioSelect = h(
    'select',
    {
      className: 'task-atlas__select',
      attrs: { id: ids.scenario, name: 'task-scenario', 'aria-controls': ids.list },
      data: { filter: 'scenario' },
    },
    [
      h('option', { attrs: { value: '' }, text: 'All scenarios' }),
      ...scenarios.map((scenario) =>
        h('option', { attrs: { value: scenario.key }, text: `${scenario.display} (${NUMBER.format(scenario.count)})` }),
      ),
    ],
  );

  const difficultySelect = h(
    'select',
    {
      className: 'task-atlas__select',
      attrs: { id: ids.difficulty, name: 'task-difficulty', 'aria-controls': ids.list },
      data: { filter: 'difficulty' },
    },
    [
      h('option', { attrs: { value: '' }, text: 'All difficulties' }),
      ...difficultyOptions.map((difficulty) => {
        const count = difficultyCounts.get(difficulty.key) || 0;
        return h('option', {
          attrs: { value: difficulty.key, disabled: count === 0 },
          text: `${difficulty.label} (${NUMBER.format(count)})`,
        });
      }),
    ],
  );

  const resetButton = h('button', {
    className: 'task-atlas__reset',
    attrs: { type: 'button', 'aria-controls': ids.list },
    data: { action: 'reset' },
    text: 'Reset filters',
  });

  const domainButtons = [
    makeDomainButton({ key: '', label: 'All domains', color: null }, total, ids.list, true),
    ...domainOptions.map((domain) => makeDomainButton(domain, domainCounts.get(domain.key) || 0, ids.list, false)),
  ];

  const summaryText =
    total === 0
      ? 'No tasks are available in the catalogue.'
      : `${plural(total, 'task', 'tasks')} across ${plural(domainsWithTasks, 'domain', 'domains')} and ${plural(
          scenarios.length,
          'scenario',
          'scenarios',
        )}`;

  const toolbar = h('div', { className: 'task-atlas__toolbar' }, [
    h('p', { className: 'task-atlas__summary', text: summaryText }),
    h('div', { className: 'task-atlas__controls' }, [
      searchForm,
      h('div', { className: 'task-atlas__field task-atlas__field--scenario' }, [
        h('label', { className: 'task-atlas__label', attrs: { for: ids.scenario }, text: 'Scenario' }),
        scenarioSelect,
      ]),
      h('div', { className: 'task-atlas__field task-atlas__field--difficulty' }, [
        h('label', { className: 'task-atlas__label', attrs: { for: ids.difficulty }, text: 'Difficulty' }),
        difficultySelect,
      ]),
      resetButton,
    ]),
    h('div', { className: 'task-atlas__domains', attrs: { role: 'group', 'aria-labelledby': ids.domains } }, [
      h('p', { className: 'task-atlas__group-label', attrs: { id: ids.domains }, text: 'Filter by domain' }),
      h('div', { className: 'task-atlas__domain-list' }, domainButtons),
    ]),
  ]);

  const orderSelect=h('select',{className:'task-atlas__order',attrs:{'aria-label':'Sort tasks'}},[
    ['catalog','Catalogue order'],['criteria-desc','Most criteria'],['criteria-asc','Fewest criteria'],['inputs-desc','Most input files'],['title','Workflow A–Z']
  ].map(([value,label])=>h('option',{attrs:{value},text:label})));
  const orderWrap=h('label',{className:'task-atlas__order-wrap'},['Arrange prints',orderSelect]);toolbar.append(orderWrap);
  orderSelect.addEventListener('change',()=>{state.order=orderSelect.value;apply();});
  /* Results */
  const countStatus = h('p', {
    className: 'task-atlas__count',
    attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
  });
  const list = h('ul', {
    className: 'task-atlas__list',
    attrs: { id: ids.list, role: 'list', 'aria-label': 'Tasks' },
  });
  const emptyState =
    total === 0
      ? h('div', { className: 'task-atlas__empty' }, [
          h('p', { className: 'task-atlas__empty-title', text: 'The task catalogue is empty.' }),
        ])
      : h('div', { className: 'task-atlas__empty' }, [
          h('p', { className: 'task-atlas__empty-title', text: 'No tasks match the current search and filters.' }),
          h('p', {
            className: 'task-atlas__empty-hint',
            text: 'Try a broader search term, or clear the filters to see all tasks.',
          }),
          h('button', {
            className: 'task-atlas__empty-reset',
            attrs: { type: 'button', 'aria-controls': ids.list },
            data: { action: 'reset' },
            text: 'Clear search and filters',
          }),
        ]);

  const atlas = h('div', { className: 'task-atlas task-atlas--ready', data: { state: 'ready', total } }, [
    toolbar,
    h('div', { className: 'task-atlas__results' }, [countStatus,
      h('div', { className: 'task-atlas__legend', attrs: { 'aria-label': 'How to read the task cards' } }, [
        ...[['positive','Positive criterion'],['negative','Negative criterion'],['functional','Functional check']].map(([kind,label]) => h('span', {className:'task-atlas__legend-item'}, [h('i',{className:`task-atlas__legend-mark task-atlas__legend-mark--${kind}`,attrs:{'aria-hidden':'true'}}),label])),
        h('span',{className:'task-atlas__legend-note',text:'Files = all inputs · Videos = included video files · +N = additional items. These marks describe the task, not model scores.'})
      ]), list]),
  ]);

  /* Filtering */
  function hasFilters() {
    return Boolean(state.query.trim() || state.domain || state.scenario || state.difficulty);
  }

  function matches(record, terms, omit) {
    const { view } = record;
    if (omit!=='domain' && state.domain && view.domain.key !== state.domain) return false;
    if (omit!=='scenario' && state.scenario && view.scenarioKey !== state.scenario) return false;
    if (omit!=='difficulty' && state.difficulty && view.difficulty.key !== state.difficulty) return false;
    return terms.every((term) => record.haystack.includes(term));
  }

  function describeFilters() {
    const parts = [];
    const query = state.query.trim();
    if (query) parts.push(`search “${query.length > 60 ? `${query.slice(0, 60)}…` : query}”`);
    if (state.domain) parts.push(`domain: ${domainByKey.get(state.domain)?.label ?? 'Unknown'}`);
    if (state.scenario) parts.push(`scenario: ${scenarioByKey.get(state.scenario)?.display ?? 'Unknown'}`);
    if (state.difficulty) parts.push(`difficulty: ${difficultyByKey.get(state.difficulty)?.label ?? 'Unknown'}`);
    return parts;
  }

  function renderCount(shown, filtered) {
    const filters = filtered ? describeFilters() : [];
    const key = `${shown}|${filters.join('|')}`;
    if (key === lastCountKey) return;
    lastCountKey = key;

    if (total === 0) {
      countStatus.textContent = 'No tasks are available in the catalogue.';
      return;
    }
    const noun = total === 1 ? ' task' : ' tasks';
    const shownNode = h('strong', { className: 'task-atlas__count-shown', text: NUMBER.format(shown) });
    if (!filtered) {
      countStatus.replaceChildren(shownNode, noun, ' match.');
      return;
    }
    countStatus.replaceChildren(
      'Matching ',
      shownNode,
      ' of ',
      h('span', { className: 'task-atlas__count-total', text: NUMBER.format(total) }),
      noun,
      h('span', { className: 'task-atlas__count-filters', text: `, filtered by ${filters.join('; ')}` }),
    );
  }

  function apply() {
    const before=capturePositions(list.querySelectorAll('.task-atlas__item:not([hidden])'));
    const terms = tokenize(state.query);
    writeState({q:state.query||null,domain:state.domain==='healthcare'?'health':state.domain||null,scenario:state.scenario||null,difficulty:state.difficulty||null,order:state.order==='catalog'?null:state.order});
    const visible = records.filter((record) => matches(record, terms));
    visible.sort((a,b)=>state.order==='criteria-desc'?b.view.rubricItems-a.view.rubricItems:state.order==='criteria-asc'?a.view.rubricItems-b.view.rubricItems:state.order==='inputs-desc'?b.view.files-a.view.files:state.order==='title'?a.view.workflow.localeCompare(b.view.workflow):a.view.index-b.view.index);
    for(const button of domainButtons){const key=button.dataset.domain||'',count=records.filter(r=>matches(r,terms,'domain')&&(!key||r.view.domain.key===key)).length;button.querySelector('.task-atlas__domain-count').textContent=count;button.disabled=!count&&key!==state.domain;button.setAttribute('aria-label',`${key?domainByKey.get(key)?.label:'All domains'} (${count} tasks)`);}
    for(const option of scenarioSelect.options){if(!option.value)continue;const count=records.filter(r=>matches(r,terms,'scenario')&&r.view.scenarioKey===option.value).length;option.textContent=`${scenarioByKey.get(option.value).display} (${count})`;option.disabled=!count&&option.value!==state.scenario;}
    for(const option of difficultySelect.options){if(!option.value)continue;const count=records.filter(r=>matches(r,terms,'difficulty')&&r.view.difficulty.key===option.value).length;option.textContent=`${difficultyByKey.get(option.value).label} (${count})`;option.disabled=!count&&option.value!==state.difficulty;}
    for(const record of visible){record.card.querySelector('.task-card__open').href=taskURL(record.view.taskId);for(const node of record.card.querySelectorAll('.task-card__title,.task-card__occupation-value,.task-card__objective-value,.task-card__id-value,.task-card__format')){
      const original=node.dataset.originalText??node.textContent;node.dataset.originalText=original;node.replaceChildren();
      const lower=original.toLowerCase();let cursor=0;
      while(cursor<original.length){let index=original.length,term='';for(const t of terms){const at=lower.indexOf(t,cursor);if(at>=0&&at<index){index=at;term=t;}}node.append(document.createTextNode(original.slice(cursor,index)));if(!term)break;node.append(h('mark',{text:original.slice(index,index+term.length)}));cursor=index+term.length;}
    }}
    const signature = visible.map((record) => record.view.taskId).join('\n');
    if (signature !== lastSignature) {
      list.replaceChildren(...visible.map((record) => record.item));
      lastSignature = signature;
    }
    if (visible.length === 0) {
      if (!emptyState.isConnected) list.after(emptyState);
    } else if (emptyState.isConnected) {
      emptyState.remove();
    }
    const filtered = hasFilters();
    resetButton.disabled = !filtered;
    atlas.dataset.filtered = filtered ? 'true' : 'false';
    atlas.dataset.results = String(visible.length);
    renderCount(visible.length, filtered);
    requestAnimationFrame(()=>flip(list.querySelectorAll('.task-atlas__item:not([hidden])'),before));
  }

  function syncDomainButtons() {
    for (const button of domainButtons) {
      button.setAttribute('aria-pressed', String((button.dataset.domain || '') === state.domain));
    }
  }

  function selectDomain(key) {
    const next = key && key === state.domain ? '' : key;
    if (next && !domainCounts.get(next)) return;
    state.domain = next;
    syncDomainButtons();
    apply();
  }

  function resetFilters(focusSearch) {
    state.query = '';
    state.domain = '';
    state.scenario = '';
    state.difficulty = '';
    state.order='catalog';orderSelect.value='catalog';
    searchInput.value = '';
    scenarioSelect.value = '';
    difficultySelect.value = '';
    syncDomainButtons();
    apply();
    if (focusSearch) searchInput.focus();
  }

  /* Public actions */
  function openTask(taskId) {
    if (destroyed) return false;
    const id = cleanText(taskId);
    if (!id || !byId.has(id)) return false;
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { taskId: id } }));
    return true;
  }

  /* Delegated events */
  function onClick(event) {
    if (destroyed || !(event.target instanceof Element)) return;
    const control = event.target.closest('[data-action]');
    if (control && atlas.contains(control)) {
      if (control.disabled) return;
      const action = control.dataset.action;
      if(action==='open-task'){if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;event.preventDefault();openTask(control.dataset.taskId);}
      else if (action === 'domain') selectDomain(control.dataset.domain || '');
      else if (action === 'reset') resetFilters(true);
      return;
    }
    const card = event.target.closest('.task-card');
    if (card && atlas.contains(card) && event.button === 0 && !event.defaultPrevented && !hasTextSelection()) {
      openTask(card.dataset.taskId);
    }
  }

  function onInput(event) {
    if (event.target !== searchInput) return;
    state.query = searchInput.value;
    apply();
  }

  function onChange(event) {
    if (event.target === scenarioSelect) {
      state.scenario = scenarioSelect.value;
      apply();
    } else if (event.target === difficultySelect) {
      state.difficulty = difficultySelect.value;
      apply();
    }
  }

  function onSubmit(event) {
    if (event.target instanceof Node && atlas.contains(event.target)) event.preventDefault();
  }

  function onKeydown(event) {
    if (event.key !== 'Escape' || event.target !== searchInput || !searchInput.value) return;
    event.preventDefault();
    searchInput.value = '';
    state.query = '';
    apply();
  }

  const listeners = [
    ['click', onClick],
    ['input', onInput],
    ['change', onChange],
    ['submit', onSubmit],
    ['keydown', onKeydown],
  ];

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const [type, handler] of listeners) root.removeEventListener(type, handler);
    if (instances.get(root) === instance) instances.delete(root);
    delete root.dataset.taskAtlas;
    restoreOriginal(root);
  }

  function restoreControls(){searchInput.value=state.query;scenarioSelect.value=state.scenario;difficultySelect.value=state.difficulty;orderSelect.value=state.order;syncDomainButtons();}
  window.addEventListener('popstate',()=>{if(destroyed)return;Object.assign(state,fromURL());restoreControls();apply();});
  restoreControls();
  apply();
  root.replaceChildren(atlas);
  root.removeAttribute('aria-busy');
  root.dataset.taskAtlas = 'ready';
  for (const [type, handler] of listeners) root.addEventListener(type, handler);

  instance = Object.freeze({ openTask, destroy });
  instances.set(root, instance);
  return instance;
}

/* -------------------------------------------------------------- self-start */

async function fetchTasks(source) {
  if(source===SOURCE_URL)return loadCatalog();
  if (typeof fetch !== 'function') {
    throw new CatalogueError('This browser cannot request the catalogue file.');
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : 0;
  try {
    let response;
    try {
      response = await fetch(source, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined,
      });
    } catch (error) {
      throw new CatalogueError(
        error && error.name === 'AbortError'
          ? 'The request timed out before the catalogue arrived.'
          : 'The network request for the catalogue failed.',
      );
    }
    if (!response.ok) {
      throw new CatalogueError(`The server responded with HTTP ${response.status}.`);
    }
    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw new CatalogueError(
        error && error.name === 'AbortError'
          ? 'The request timed out before the catalogue arrived.'
          : 'The catalogue file is not valid JSON.',
      );
    }
    const tasks = Array.isArray(data) ? data : isObject(data) && Array.isArray(data.tasks) ? data.tasks : null;
    if (!tasks) throw new CatalogueError('The catalogue file does not contain a task list.');
    return tasks;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function renderLoading(root) {
  root.dataset.taskAtlas = 'loading';
  root.replaceChildren(
    h('div', { className: 'task-atlas task-atlas--loading', data: { state: 'loading' } }, [
      h('div', { className: 'task-atlas__message', attrs: { role: 'status' } }, [
        h('p', { className: 'task-atlas__message-title', text: 'Loading the task catalogue…' }),
      ]),
    ]),
  );
}

function renderError(root, detail, onRetry) {
  root.dataset.taskAtlas = 'error';
  root.removeAttribute('aria-busy');
  const retry = h('button', {
    className: 'task-atlas__retry',
    attrs: { type: 'button' },
    text: 'Retry loading tasks',
  });
  retry.addEventListener('click', onRetry, { once: true });
  root.replaceChildren(
    h('div', { className: 'task-atlas task-atlas--error', data: { state: 'error' } }, [
      h('div', { className: 'task-atlas__message', attrs: { role: 'alert' } }, [
        h('p', { className: 'task-atlas__message-title', text: 'The task catalogue could not be loaded.' }),
        h('p', { className: 'task-atlas__message-detail', text: `${detail} Check your connection, then try again.` }),
      ]),
      retry,
    ]),
  );
  return retry;
}

async function loadInto(root, fromRetry = false) {
  if (instances.has(root)) return;
  rememberOriginal(root);
  renderLoading(root);
  const retryLoad = () => loadInto(root, true);
  const source = root.dataset.tasksSrc || SOURCE_URL;

  let tasks;
  try {
    tasks = await fetchTasks(source);
  } catch (error) {
    if (instances.has(root)) return;
    if (!(error instanceof CatalogueError)) console.error('[task-atlas]', error);
    const message = error instanceof CatalogueError ? error.message : 'An unexpected error occurred.';
    const retry = renderError(root, message, retryLoad);
    if (fromRetry) retry.focus();
    return;
  }

  if (instances.has(root)) return;
  try {
    mountTaskAtlas(root, { tasks });
  } catch (error) {
    console.error('[task-atlas]', error);
    const retry = renderError(root, 'The catalogue data could not be displayed.', retryLoad);
    if (fromRetry) retry.focus();
    return;
  }
  if (fromRetry) {
    const search = root.querySelector('.task-atlas__search-input');
    if (search) search.focus();
  }
}

function startTaskAtlas() {
  const root = document.getElementById(ROOT_ID);
  if (!root || root.dataset.taskAtlas || instances.has(root)) return;
  loadInto(root);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startTaskAtlas, { once: true });
  } else {
    startTaskAtlas();
  }
}
