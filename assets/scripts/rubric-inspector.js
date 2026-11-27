/**
 * rubric-inspector.js
 *
 * Dependency-free ES module that renders an archived rubric definition as a
 * searchable and filterable list of criterion cards.
 *
 * - Use: import { mountRubricInspector } from './rubric-inspector.js';
 *        const inspector = mountRubricInspector(rootElement, { rubric, translations });
 *        inspector.destroy();
 * - Network, style injection and innerHTML are never used. All data is written
 *   with textContent or text nodes.
 * - Every class name uses the ri-* prefix for the stylesheet. The module hides
 *   elements with the [hidden] attribute, so the stylesheet should keep
 *   `.ri [hidden] { display: none !important; }`.
 * - Counts describe criterion definitions only. The module invents no
 *   outcomes, pass/fail badges or scores.
 */

const CJK_PATTERN =
  /[\u2E80-\u2FFF\u3000-\u303F\u3040-\u30FF\u3100-\u31FF\u3200-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7FF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF\u{1B000}-\u{1B16F}\u{20000}-\u{3134F}]/u;

const PENDING_TEXT = 'English text is being prepared.';
const PENDING_LABEL = 'English label is being prepared';
const MAX_DEPTH = 24;
const SEARCH_DELAY_MS = 150;

const CONDITION_KEYS = ['yes_if', 'no_if', 'procedure', 'evidence_locator', 'target_artifacts', 'reference_ids'];
const FACET_KEYS = ['dimension', 'stage'];
const ORDERED_KEYS = new Set(['procedure', 'steps']);
const REFERENCE_ID_KEYS = ['id', 'reference_id', 'ref_id', 'card_id'];
const REFERENCE_TITLE_KEYS = ['title', 'name', 'label'];

const ACRONYMS = Object.freeze({
  id: 'ID',
  ids: 'IDs',
  url: 'URL',
  urls: 'URLs',
  uri: 'URI',
  api: 'API',
  ui: 'UI',
  llm: 'LLM',
  llms: 'LLMs',
  json: 'JSON',
  pdf: 'PDF',
  html: 'HTML',
  csv: 'CSV',
  doi: 'DOI',
  ai: 'AI',
  sql: 'SQL',
  qa: 'QA',
});

const FILTERS = [
  { value: 'all', label: 'All', phrase: '' },
  { value: 'positive', label: 'Positive', phrase: 'positive' },
  { value: 'negative', label: 'Negative', phrase: 'negative' },
  { value: 'functional', label: 'Agentic checks', phrase: 'functional' },
  { value: 'other', label: 'Other polarity', phrase: 'other or unspecified' },
];

const SCOPE_NOTE =
  'Archived rubric definitions. Counts describe criterion definitions only. This view records no per-task model outcomes. Paper-level aggregate results are reported separately.';

const NEGATIVE_NOTE =
  'Negative criterion: the error trigger describes a defect to detect. Meeting the error trigger is never a pass condition.';

const OTHER_POLARITY_NOTE =
  'The rubric does not specify the polarity of this criterion, so its yes/no conditions use neutral labels.';

let instanceCounter = 0;

/* ------------------------------------------------------------------ */
/* Generic helpers                                                     */
/* ------------------------------------------------------------------ */

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasCJK(value) {
  return typeof value === 'string' && CJK_PATTERN.test(value);
}

function isPrimitiveId(value) {
  return (typeof value === 'string' && value.trim() !== '') || (typeof value === 'number' && Number.isFinite(value));
}

function isIdKey(key) {
  return typeof key === 'string' && /(^|_)ids?$/i.test(key);
}

function joinClass(...parts) {
  return parts.filter(Boolean).join(' ');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function button(className, text) {
  const node = el('button', className, text);
  node.type = 'button';
  return node;
}

function emptyNote(text) {
  return el('span', 'ri-empty-value', text);
}

function pendingNode(tag = 'span') {
  return el(tag, 'ri-pending', PENDING_TEXT);
}

function plural(count) {
  return count === 1 ? 'criterion definition' : 'criterion definitions';
}

function normalizeSearch(value) {
  return String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function toTerms(query) {
  const normalized = normalizeSearch(query);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

function firstPresent(object, keys) {
  for (const key of keys) {
    if (hasOwn(object, key) && isPrimitiveId(object[key])) return object[key];
  }
  return undefined;
}

function attachTo(root, node) {
  if (typeof root.replaceChildren === 'function') {
    root.replaceChildren(node);
  } else {
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(node);
  }
}

/* ------------------------------------------------------------------ */
/* Translation                                                         */
/* ------------------------------------------------------------------ */

function createLookup(translations) {
  if (translations instanceof Map) {
    return (key) => (translations.has(key) ? translations.get(key) : undefined);
  }
  if (translations && typeof translations === 'object') {
    return (key) => (hasOwn(translations, key) ? translations[key] : undefined);
  }
  return () => undefined;
}

function translate(ctx, source) {
  const candidates = [source];
  const trimmed = source.trim();
  if (trimmed && trimmed !== source) candidates.push(trimmed);
  for (const candidate of candidates) {
    const value = ctx.lookup(candidate);
    if (typeof value === 'string' && value.trim() !== '' && !hasCJK(value)) return value;
  }
  return null;
}

/**
 * English source values pass through unchanged. Values that contain CJK
 * characters need an exact translation. A value without a translation is
 * recorded as pending, and the module never shows its CJK text.
 */
function resolveText(ctx, raw) {
  const source = String(raw);
  if (!hasCJK(source)) return { text: source, pending: false, translated: false };
  const english = translate(ctx, source);
  if (english !== null) return { text: english, pending: false, translated: true };
  ctx.pending.add(source);
  return { text: '', pending: true, translated: false };
}

function textElement(ctx, tag, className, raw, { code = false } = {}) {
  const node = el(tag, className);
  if (raw === null || raw === undefined) {
    node.classList.add('ri-empty-value');
    node.textContent = 'Not provided';
    return node;
  }
  const resolved = resolveText(ctx, raw);
  if (resolved.pending) {
    node.classList.add('ri-pending');
    node.textContent = PENDING_TEXT;
    return node;
  }
  if (resolved.translated) node.classList.add('ri-text--translated');
  if (code) node.append(el('code', 'ri-code', resolved.text));
  else node.textContent = resolved.text;
  return node;
}

function humanizeKey(ctx, key) {
  const raw = String(key);
  if (hasCJK(raw)) {
    const resolved = resolveText(ctx, raw);
    return resolved.pending ? { text: PENDING_LABEL, pending: true } : { text: resolved.text, pending: false };
  }
  const words = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_\-.:/]+/)
    .filter(Boolean);
  if (!words.length) return { text: raw.trim() ? raw : 'Unnamed field', pending: false };
  const text = words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (hasOwn(ACRONYMS, lower)) return ACRONYMS[lower];
      if (word.length > 1 && /[A-Z]/.test(word) && word === word.toUpperCase()) return word;
      return index === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(' ');
  return { text, pending: false };
}

/* ------------------------------------------------------------------ */
/* Recursive value rendering                                           */
/* ------------------------------------------------------------------ */

function renderValue(ctx, value, opts = {}) {
  const key = opts.key ?? '';
  const depth = opts.depth ?? 0;
  const ancestors = opts.ancestors ?? new Set();

  if (value === null) return emptyNote('No value (null)');
  if (value === undefined) return emptyNote('Not provided');

  switch (typeof value) {
    case 'string':
      return renderString(ctx, value, key);
    case 'number':
    case 'bigint':
      return isIdKey(key)
        ? el('code', 'ri-code', String(value))
        : el('span', 'ri-value ri-value--number', String(value));
    case 'boolean':
      return el('span', `ri-value ri-value--boolean ri-value--${value}`, value ? 'Yes' : 'No');
    case 'object':
      return Array.isArray(value)
        ? renderArray(ctx, value, key, depth, ancestors)
        : renderObject(ctx, value, depth, ancestors);
    default:
      return emptyNote('Unsupported value type');
  }
}

function renderString(ctx, value, key) {
  if (value.length === 0) return emptyNote('Empty text');
  if (value.trim() === '') return emptyNote('Blank text (whitespace only)');
  const resolved = resolveText(ctx, value);
  if (resolved.pending) return pendingNode();
  if (isIdKey(key)) return el('code', 'ri-code', resolved.text);
  const multiline = resolved.text.includes('\n');
  return el(
    multiline ? 'div' : 'span',
    joinClass('ri-text', multiline && 'ri-text--multiline', resolved.translated && 'ri-text--translated'),
    resolved.text,
  );
}

function renderArray(ctx, list, key, depth, ancestors) {
  if (!list.length) return emptyNote('Empty list');
  if (depth > MAX_DEPTH) return emptyNote('Deeper nested content not shown');
  if (ancestors.has(list)) return emptyNote('Repeated reference not shown again');
  ancestors.add(list);

  const ordered = ORDERED_KEYS.has(key);
  const primitives = list.every((item) => item === null || typeof item !== 'object');
  let node;

  if (primitives) {
    node = el(ordered ? 'ol' : 'ul', joinClass('ri-list', isIdKey(key) && 'ri-list--ids', ordered && 'ri-list--ordered'));
    for (const item of list) {
      const li = el('li', 'ri-list__item');
      li.append(renderValue(ctx, item, { key, depth: depth + 1, ancestors }));
      node.append(li);
    }
  } else {
    node = el('ol', 'ri-items');
    const noun = ordered ? 'Step' : 'Item';
    list.forEach((item, index) => {
      const li = el('li', 'ri-item');
      li.append(el('span', 'ri-item__label', `${noun} ${index + 1} of ${list.length}`));
      li.append(renderValue(ctx, item, { key, depth: depth + 1, ancestors }));
      node.append(li);
    });
  }

  ancestors.delete(list);
  return node;
}

function renderObject(ctx, object, depth, ancestors) {
  const keys = Object.keys(object);
  if (!keys.length) return emptyNote('No fields recorded');
  if (depth > MAX_DEPTH) return emptyNote('Deeper nested content not shown');
  if (ancestors.has(object)) return emptyNote('Repeated reference not shown again');
  ancestors.add(object);
  const dl = el('dl', 'ri-fields');
  for (const key of keys) dl.append(renderField(ctx, key, object[key], { depth, ancestors }));
  ancestors.delete(object);
  return dl;
}

function renderField(ctx, key, value, opts = {}) {
  const {
    depth = 0,
    ancestors = new Set(),
    label = null,
    sourceKey = null,
    className = '',
    render = null,
  } = opts;
  const keyText = String(key);
  const wrap = el('div', joinClass('ri-field', className));
  if (!hasCJK(keyText)) wrap.dataset.field = keyText;

  const dt = el('dt', 'ri-field__label');
  if (label) {
    dt.append(document.createTextNode(label));
  } else {
    const human = humanizeKey(ctx, keyText);
    dt.textContent = human.text;
    if (human.pending) dt.classList.add('ri-pending');
  }
  if (sourceKey) {
    dt.append(document.createTextNode(' '));
    dt.append(el('code', 'ri-field__source', sourceKey));
  }

  const dd = el('dd', 'ri-field__value');
  dd.append(render ? render() : renderValue(ctx, value, { key: keyText, depth: depth + 1, ancestors }));

  wrap.append(dt, dd);
  return wrap;
}

function collectText(ctx, value, out, depth = 0, ancestors = new Set()) {
  if (value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (!value.trim()) return;
    const resolved = resolveText(ctx, value);
    if (!resolved.pending) out.push(resolved.text);
    return;
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    out.push(String(value));
    return;
  }
  if (typeof value !== 'object' || depth > MAX_DEPTH || ancestors.has(value)) return;
  ancestors.add(value);
  if (Array.isArray(value)) {
    for (const item of value) collectText(ctx, item, out, depth + 1, ancestors);
  } else {
    for (const key of Object.keys(value)) collectText(ctx, value[key], out, depth + 1, ancestors);
  }
  ancestors.delete(value);
}

/* ------------------------------------------------------------------ */
/* Polarity                                                            */
/* ------------------------------------------------------------------ */

function classifyPolarityText(text) {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return 'other';
  if (normalized.startsWith('func') || normalized.startsWith('agentic')) return 'functional';
  if (normalized.startsWith('+') || normalized.startsWith('pos')) return 'positive';
  if (normalized.startsWith('-') || normalized.startsWith('\u2212') || normalized.startsWith('neg')) return 'negative';
  return 'other';
}

function normalizePolarity(ctx, raw) {
  if (typeof raw === 'number') return raw > 0 ? 'positive' : raw < 0 ? 'negative' : 'other';
  if (typeof raw !== 'string') return 'other';
  const direct = classifyPolarityText(raw);
  if (direct !== 'other') return direct;
  const trimmed = raw.trim();
  if (trimmed.startsWith('\u6b63')) return 'positive';
  if (trimmed.startsWith('\u8d1f') || trimmed.startsWith('\u8ca0')) return 'negative';
  if (hasCJK(raw)) {
    const english = translate(ctx, raw);
    if (english) return classifyPolarityText(english);
  }
  return 'other';
}

function buildPolarityBadge(ctx, raw, polarity) {
  const badge = el('span', `ri-badge ri-badge--${polarity}`);
  if(polarity==='functional'){badge.textContent='□ Agentic check';return badge;}
  if (polarity === 'positive' || polarity === 'negative') {
    badge.append(document.createTextNode(polarity === 'positive' ? '○ Positive criterion' : '× Negative criterion'));
    if (raw !== undefined && raw !== null) {
      const resolved = resolveText(ctx, String(raw));
      if (!resolved.pending && resolved.text.trim().toLowerCase() !== polarity) {
        badge.append(el('span', 'ri-badge__raw', ` (recorded as \u201c${resolved.text}\u201d)`));
      }
    }
    return badge;
  }
  if (raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim())) {
    badge.textContent = 'Polarity not specified';
    return badge;
  }
  if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
    const resolved = resolveText(ctx, String(raw));
    badge.textContent = `Polarity: ${resolved.pending ? PENDING_TEXT : resolved.text}`;
    return badge;
  }
  badge.textContent = 'Polarity recorded as structured data';
  return badge;
}

function conditionLabel(key, polarity) {
  if (key === 'yes_if') {
    if (polarity === 'positive') return 'Success condition';
    if (polarity === 'negative') return 'Error trigger';
    return 'Yes-if condition';
  }
  if (key === 'no_if') {
    if (polarity === 'positive') return 'Not-met condition';
    if (polarity === 'negative') return 'Error not triggered when';
    return 'No-if condition';
  }
  return null;
}

function conditionModifier(key, polarity) {
  if (key === 'yes_if') {
    if (polarity === 'positive') return 'ri-field--success-condition';
    if (polarity === 'negative') return 'ri-field--error-trigger';
    return 'ri-field--yes-if';
  }
  if (key === 'no_if') return 'ri-field--no-if';
  return `ri-field--${key.replace(/_/g, '-')}`;
}

function conditionsSummary(polarity) {
  if (polarity === 'positive') return 'Success condition, procedure and evidence';
  if (polarity === 'negative') return 'Error trigger, procedure and evidence';
  return 'Conditions, procedure and evidence';
}

/* ------------------------------------------------------------------ */
/* Reference cards                                                     */
/* ------------------------------------------------------------------ */

function normalizeRefs(raw) {
  if (Array.isArray(raw)) return raw.map((value) => ({ key: null, value }));
  if (isPlainObject(raw)) return Object.keys(raw).map((key) => ({ key, value: raw[key] }));
  return null;
}

function referenceIdsOf(entry) {
  const ids = [];
  if (entry.key !== null && entry.key !== '') ids.push(entry.key);
  if (isPlainObject(entry.value)) {
    for (const key of REFERENCE_ID_KEYS) {
      const candidate = entry.value[key];
      if (hasOwn(entry.value, key) && isPrimitiveId(candidate) && !ids.some((id) => String(id) === String(candidate))) {
        ids.push(candidate);
      }
    }
  }
  return ids;
}

function registerRef(ctx, id, index) {
  const raw = String(id);
  if (!ctx.refTargets.has(raw)) ctx.refTargets.set(raw, index);
  const trimmed = raw.trim();
  if (trimmed && !ctx.refTargets.has(trimmed)) ctx.refTargets.set(trimmed, index);
}

function lookupRef(ctx, raw) {
  if (ctx.refTargets.has(raw)) return ctx.refTargets.get(raw);
  const trimmed = raw.trim();
  if (ctx.refTargets.has(trimmed)) return ctx.refTargets.get(trimmed);
  return undefined;
}

function renderReferenceIds(ctx, value, originLabel) {
  if (value === undefined) return emptyNote('Not provided');
  const ids = typeof value === 'string' || typeof value === 'number' ? [value] : value;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string' && typeof id !== 'number')) {
    return renderValue(ctx, value, { key: 'reference_ids', depth: 1 });
  }
  if (!ids.length) return emptyNote('Empty list');

  const list = el('ul', 'ri-list ri-list--ids ri-ref-ids');
  for (const id of ids) {
    const li = el('li', 'ri-list__item');
    const raw = String(id);
    if (!raw.trim()) {
      li.append(emptyNote('Blank ID'));
      list.append(li);
      continue;
    }
    const resolved = resolveText(ctx, raw);
    const shown = resolved.pending ? null : resolved.text;
    const target = lookupRef(ctx, raw);

    if (target !== undefined) {
      const link = button('ri-ref-link');
      link.dataset.refIndex = String(target);
      if (originLabel) link.dataset.originLabel = originLabel;
      if (shown === null) {
        link.append(pendingNode());
        link.setAttribute('aria-label', 'Open reference card (English text is being prepared)');
      } else {
        link.append(el('code', 'ri-code', shown));
        link.setAttribute('aria-label', `Open reference card ${shown}`);
      }
      li.append(link);
    } else {
      li.append(shown === null ? pendingNode() : el('code', 'ri-code', shown));
      if (ctx.hasRefCards) {
        li.append(document.createTextNode(' '));
        li.append(el('span', 'ri-ref-missing', '(no matching reference card in this rubric)'));
      }
    }
    list.append(li);
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* Criterion cards                                                     */
/* ------------------------------------------------------------------ */

function extractCriteria(rubric) {
  if (!hasOwn(rubric, 'criteria') || rubric.criteria === undefined) return { list: [], shape: 'missing' };
  const raw = rubric.criteria;
  if (Array.isArray(raw)) return { list: raw.map((value) => ({ value, key: null })), shape: 'array' };
  if (isPlainObject(raw)) return { list: Object.keys(raw).map((key) => ({ value: raw[key], key })), shape: 'object' };
  return { list: [], shape: 'invalid' };
}

function emptyCriteriaMessage(shape) {
  if (shape === 'missing') return 'This rubric does not include a criteria list.';
  if (shape === 'invalid') {
    return 'The criteria field is not a list or keyed object, so no criterion definitions can be shown. The recorded value is available below.';
  }
  return 'This rubric contains no criterion definitions.';
}

function summarizeCounts(counts) {
  if (!counts.all) return 'No criterion definitions are recorded.';
  const parts = [`${counts.positive} positive`, `${counts.negative} negative`, `${counts.functional} functional`];
  if (counts.other) parts.push(`${counts.other} with other or unspecified polarity`);
  return `${counts.all} ${plural(counts.all)}: ${parts.join(', ')}.`;
}

function buildIdNode(ctx, idValue, position) {
  const wrap = el('span', 'ri-card__id');
  if (isPrimitiveId(idValue)) {
    const resolved = resolveText(ctx, String(idValue));
    if (!resolved.pending) {
      wrap.append(el('code', 'ri-code', resolved.text));
      return { node: wrap, label: resolved.text };
    }
    wrap.classList.add('ri-pending');
    wrap.textContent = `Criterion ${position + 1} (ID: English text is being prepared)`;
    return { node: wrap, label: `#${position + 1}` };
  }
  wrap.classList.add('ri-card__id--missing');
  wrap.textContent = `Criterion ${position + 1} (no ID recorded)`;
  return { node: wrap, label: `#${position + 1}` };
}

function buildCriterionEntry(ctx, criterion, position, fallbackKey) {
  const isObject = isPlainObject(criterion);
  const has = (key) => isObject && hasOwn(criterion, key);
  const get = (key) => (has(key) ? criterion[key] : undefined);

  const faceKeys = new Set();
  const faceText = [];
  const conditionText = [];
  const otherText = [];

  const rawPolarity = get('polarity');
  const polarity = normalizePolarity(ctx, rawPolarity);
  const baseId = `${ctx.prefix}-c${position}`;

  const item = el('li', 'ri-criteria__item');
  const card = el('article', `ri-card ri-card--${polarity}`);
  card.id = baseId;
  card.dataset.polarity = polarity;
  card.dataset.criterionIndex = String(position);
  card.setAttribute('aria-labelledby', `${baseId}-heading`);
  item.append(card);

  /* Header: ID, title, polarity and facets */
  const header = el('header', 'ri-card__header');
  const heading = el('h4', 'ri-card__heading');
  heading.id = `${baseId}-heading`;

  let idValue = get('id');
  if (isPrimitiveId(idValue)) {
    faceKeys.add('id');
  } else if (idValue === undefined && isPrimitiveId(fallbackKey)) {
    idValue = fallbackKey;
  }
  const idInfo = buildIdNode(ctx, idValue, position);
  heading.append(idInfo.node, document.createTextNode(' '));
  if (isPrimitiveId(idValue)) collectText(ctx, idValue, faceText);

  const title = get('title');
  const titleNode = el('span', 'ri-card__title');
  if (isPrimitiveId(title)) {
    faceKeys.add('title');
    const resolved = resolveText(ctx, String(title));
    if (resolved.pending) {
      titleNode.classList.add('ri-pending');
      titleNode.textContent = PENDING_TEXT;
    } else {
      titleNode.textContent = resolved.text;
      if (resolved.translated) titleNode.classList.add('ri-text--translated');
      faceText.push(resolved.text);
    }
  } else {
    titleNode.classList.add('ri-card__title--missing');
    titleNode.textContent = isObject ? 'Untitled criterion' : 'Unstructured criterion entry';
  }
  heading.append(titleNode);
  header.append(heading);

  const meta = el('div', 'ri-card__meta');
  if (typeof rawPolarity === 'string' || typeof rawPolarity === 'number') faceKeys.add('polarity');
  meta.append(buildPolarityBadge(ctx, rawPolarity, polarity));
  collectText(ctx, typeof rawPolarity === 'string' || typeof rawPolarity === 'number' ? rawPolarity : undefined, faceText);
  if (polarity !== 'other') faceText.push(polarity);

  const facets = el('dl', 'ri-card__facets');
  for (const key of FACET_KEYS) {
    const value = get(key);
    if (!isPrimitiveId(value)) continue;
    const group = el('div', 'ri-facet');
    group.append(el('dt', 'ri-facet__label', humanizeKey(ctx, key).text));
    const resolved = resolveText(ctx, String(value));
    const dd = el('dd', 'ri-facet__value');
    if (resolved.pending) {
      dd.classList.add('ri-pending');
      dd.textContent = PENDING_TEXT;
    } else {
      dd.textContent = resolved.text;
      faceText.push(resolved.text);
    }
    group.append(dd);
    facets.append(group);
  }
  if (facets.childElementCount) meta.append(facets);
  header.append(meta);
  card.append(header);

  /* Statement or recorded value */
  const statementBlock = el('div', 'ri-card__statement');
  const statementBody = el('div', 'ri-card__statement-body');
  if (isObject) {
    statementBlock.append(el('p', 'ri-card__label', 'Statement'));
    if (has('statement')) {
      faceKeys.add('statement');
      statementBody.append(renderValue(ctx, get('statement'), { key: 'statement', depth: 1 }));
      collectText(ctx, get('statement'), faceText);
    } else {
      statementBody.append(emptyNote('No statement recorded'));
    }
  } else {
    statementBlock.append(el('p', 'ri-card__label', 'Recorded value'));
    statementBlock.append(
      el('p', 'ri-card__note', 'This entry is not a structured criterion object. Its recorded value is shown as-is.'),
    );
    statementBody.append(renderValue(ctx, criterion, { key: '', depth: 1 }));
    collectText(ctx, criterion, faceText);
  }
  statementBlock.append(statementBody);
  card.append(statementBlock);

  const matchHint = el('p', 'ri-card__match');
  matchHint.hidden = true;
  card.append(matchHint);

  /* Expandable sections */
  const details = [];
  const sectionNames = { conditions: conditionsSummary(polarity), other: 'Additional fields' };

  if (isObject) {
    const conditions = el('details', 'ri-section ri-section--conditions');
    conditions.append(el('summary', 'ri-section__summary', sectionNames.conditions));
    const conditionsBody = el('div', 'ri-section__body');
    if (polarity === 'negative') conditionsBody.append(el('p', 'ri-polarity-note ri-polarity-note--negative', NEGATIVE_NOTE));
    if (polarity === 'other') conditionsBody.append(el('p', 'ri-polarity-note ri-polarity-note--other', OTHER_POLARITY_NOTE));

    const conditionFields = el('dl', 'ri-fields ri-fields--conditions');
    for (const key of CONDITION_KEYS) {
      const value = get(key);
      conditionFields.append(
        renderField(ctx, key, value, {
          depth: 0,
          label: conditionLabel(key, polarity),
          sourceKey: key === 'yes_if' || key === 'no_if' ? key : null,
          className: conditionModifier(key, polarity),
          render: key === 'reference_ids' ? () => renderReferenceIds(ctx, value, idInfo.label) : null,
        }),
      );
      collectText(ctx, value, conditionText);
    }
    conditionsBody.append(conditionFields);
    conditions.append(conditionsBody);
    card.append(conditions);
    details.push(conditions);

    const otherKeys = Object.keys(criterion).filter((key) => !faceKeys.has(key) && !CONDITION_KEYS.includes(key));
    if (otherKeys.length) {
      const other = el('details', 'ri-section ri-section--additional');
      other.append(el('summary', 'ri-section__summary', `${sectionNames.other} (${otherKeys.length})`));
      const otherBody = el('div', 'ri-section__body');
      const otherFields = el('dl', 'ri-fields ri-fields--additional');
      for (const key of otherKeys) {
        otherFields.append(renderField(ctx, key, criterion[key], { depth: 0 }));
        collectText(ctx, criterion[key], otherText);
      }
      otherBody.append(otherFields);
      other.append(otherBody);
      card.append(other);
      details.push(other);
    } else {
      card.append(el('p', 'ri-card__no-additional', 'No additional fields recorded.'));
    }
  }

  const index = {
    face: normalizeSearch(faceText.join(' ')),
    conditions: normalizeSearch(conditionText.join(' ')),
    other: normalizeSearch(otherText.join(' ')),
  };

  return {
    item,
    card,
    stage:Number(get('stage'))|| (polarity==='functional'?3:2),
    artifacts:Array.isArray(get('target_artifacts'))?get('target_artifacts'):[get('target_artifacts')||'Unspecified artifact'],
    polarity,
    details,
    matchHint,
    sectionNames,
    index,
    combined: `${index.face} ${index.conditions} ${index.other}`,
  };
}

/* ------------------------------------------------------------------ */
/* Mount                                                               */
/* ------------------------------------------------------------------ */

export function mountRubricInspector(root, { rubric, translations = {} } = {}) {
  if (!root || typeof root.appendChild !== 'function') {
    throw new TypeError('mountRubricInspector: a root element is required.');
  }

  instanceCounter += 1;
  const prefix = `ri-${instanceCounter}-${Math.random().toString(36).slice(2, 8)}`;

  const cleanups = [];
  const listen = (target, type, handler) => {
    target.addEventListener(type, handler);
    cleanups.push(() => target.removeEventListener(type, handler));
  };

  const ctx = {
    lookup: createLookup(translations),
    pending: new Set(),
    prefix,
    refTargets: new Map(),
    hasRefCards: false,
  };

  const state = { query: '', filter: 'all', timer: 0, destroyed: false };
  let backOrigin = null;

  let searchInput = null;
  let list = null;
  let status = null;
  let emptyState = null;
  let emptyDetail = null;
  const filterButtons = new Map();
  let entries = [];
  const refCards = [];
  let referencesDetails = null;

  const container = el('section', 'ri');
  container.id = prefix;
  container.lang = 'en';
  container.setAttribute('aria-labelledby', `${prefix}-heading`);

  const header = el('header', 'ri-header');
  const heading = el('h3', 'ri-heading', 'Rubric criteria');
  heading.id = `${prefix}-heading`;
  header.append(heading);
  container.append(header);

  const notice = el('p', 'ri-notice');
  notice.setAttribute('role', 'note');
  notice.hidden = true;

  function updateNotice() {
    const count = ctx.pending.size;
    notice.hidden = count === 0;
    notice.textContent = count
      ? `${count} source text ${count === 1 ? 'value is' : 'values are'} still being translated into English and marked \u201c${PENDING_TEXT}\u201d The criterion structure and counts are complete.`
      : '';
  }

  function destroy() {
    if (state.destroyed) return;
    state.destroyed = true;
    if (state.timer) clearTimeout(state.timer);
    state.timer = 0;
    while (cleanups.length) cleanups.pop()();
    backOrigin = null;
    container.remove();
  }

  if (!isPlainObject(rubric)) {
    header.append(
      el(
        'p',
        'ri-message',
        rubric === null || rubric === undefined
          ? 'No rubric definition is available for this task.'
          : 'The rubric definition is not a JSON object, so its criteria cannot be shown.',
      ),
    );
    attachTo(root, container);
    return { destroy };
  }

  /* Rubric identity */
  const identity = [
    ['Rubric', firstPresent(rubric, ['title', 'name', 'rubric_title', 'rubric_name']), false],
    ['Rubric ID', firstPresent(rubric, ['id', 'rubric_id']), true],
    ['Version', firstPresent(rubric, ['version', 'rubric_version', 'schema_version']), false],
  ].filter((row) => row[1] !== undefined);

  if (identity.length) {
    const identityList = el('dl', 'ri-rubric-meta');
    for (const [label, value, code] of identity) {
      const group = el('div', 'ri-rubric-meta__item');
      group.append(el('dt', 'ri-rubric-meta__label', label));
      group.append(textElement(ctx, 'dd', 'ri-rubric-meta__value', value, { code }));
      identityList.append(group);
    }
    header.append(identityList);
  }

  /* Reference cards: built first so criterion reference IDs can link to them */
  if (hasOwn(rubric, 'reference_cards')) {
    const rawRefs = rubric.reference_cards;
    const normalized = normalizeRefs(rawRefs);
    referencesDetails = el('details', 'ri-references');
    referencesDetails.id = `${prefix}-references`;

    const summary = el('summary', 'ri-references__summary');
    summary.append(el('span', 'ri-references__title', 'Reference cards'));
    summary.append(document.createTextNode(' '));
    summary.append(el('span', 'ri-count', normalized ? `(${normalized.length})` : '(recorded value)'));

    const body = el('div', 'ri-references__body');
    if (!normalized) {
      body.append(
        el('p', 'ri-message', 'Reference cards are not recorded as a list or keyed object. The recorded value is shown as-is.'),
      );
      body.append(renderValue(ctx, rawRefs, { key: 'reference_cards' }));
    } else if (!normalized.length) {
      body.append(el('p', 'ri-message', 'No reference cards are recorded in this rubric.'));
    } else {
      ctx.hasRefCards = true;
      body.append(el('p', 'ri-references__note', 'Criteria cite this reference material through their reference IDs.'));
      const refList = el('ol', 'ri-ref-list');
      normalized.forEach((entry, index) => {
        const li = el('li', 'ri-ref-list__item');
        const cardDetails = el('details', 'ri-ref');
        cardDetails.id = `${prefix}-ref-${index}`;

        const cardSummary = el('summary', 'ri-ref__summary');
        const ids = referenceIdsOf(entry);
        if (ids.length) {
          cardSummary.append(textElement(ctx, 'span', 'ri-ref__id', ids[0], { code: true }));
        } else {
          cardSummary.append(el('span', 'ri-ref__id ri-ref__id--missing', `Reference card ${index + 1}`));
        }
        const refTitle = isPlainObject(entry.value) ? firstPresent(entry.value, REFERENCE_TITLE_KEYS) : undefined;
        if (refTitle !== undefined) {
          cardSummary.append(document.createTextNode(' '));
          cardSummary.append(textElement(ctx, 'span', 'ri-ref__title', refTitle));
        }

        const back = button('ri-button ri-ref__back', 'Back to criterion');
        back.hidden = true;
        back.dataset.refIndex = String(index);

        const cardBody = el('div', 'ri-ref__body');
        cardBody.append(back, renderValue(ctx, entry.value, { key: '', depth: 0 }));

        cardDetails.append(cardSummary, cardBody);
        li.append(cardDetails);
        refList.append(li);
        refCards.push({ details: cardDetails, summary: cardSummary, back });
        for (const id of ids) registerRef(ctx, id, index);
      });
      body.append(refList);
    }
    referencesDetails.append(summary, body);
  }

  /* Criteria */
  const extracted = extractCriteria(rubric);
  entries = extracted.list.map((entry, index) => buildCriterionEntry(ctx, entry.value, index, entry.key));

  const counts = { all: entries.length, positive: 0, negative: 0, functional:0, other: 0 };
  let grouping='stage';
  for (const entry of entries) counts[entry.polarity] += 1;

  header.append(el('p', 'ri-summary', summarizeCounts(counts)));
  header.append(el('p', 'ri-scope-note', SCOPE_NOTE));
  header.append(notice);

  const filterInfo = (value) => FILTERS.find((filter) => filter.value === value) || FILTERS[0];

  function statusText(visible) {
    const total = entries.length;
    const query = state.query.trim();
    if (state.filter === 'all' && !query) return `Showing all ${total} ${plural(total)}.`;
    const qualifiers = [];
    if (state.filter !== 'all') qualifiers.push(`${filterInfo(state.filter).phrase} polarity only`);
    if (query) qualifiers.push(`matching \u201c${query}\u201d`);
    return `Showing ${visible} of ${total} ${plural(total)} (${qualifiers.join(', ')}).`;
  }

  function emptyDetailText() {
    const query = state.query.trim();
    const phrase = filterInfo(state.filter).phrase;
    if (query && state.filter !== 'all') return `No ${phrase} criteria match \u201c${query}\u201d.`;
    if (query) return `No criteria match \u201c${query}\u201d.`;
    return `This rubric has no criterion definitions with ${phrase} polarity.`;
  }

  function updateMatchHint(entry, terms) {
    const hint = entry.matchHint;
    if (!terms.length || terms.every((term) => entry.index.face.includes(term))) {
      hint.hidden = true;
      hint.textContent = '';
      return;
    }
    const where = [];
    if (terms.some((term) => entry.index.conditions.includes(term))) where.push(entry.sectionNames.conditions);
    if (terms.some((term) => entry.index.other.includes(term))) where.push(entry.sectionNames.other);
    hint.textContent = where.length ? `Search terms also appear in: ${where.join('; ')}.` : '';
    hint.hidden = where.length === 0;
  }

  function apply() {
    state.timer = 0;
    if (!list) return;
    const terms = toTerms(state.query);
    let visible = 0;
    for (const entry of entries) {
      const polarityMatches = state.filter === 'all' || entry.polarity === state.filter;
      const textMatches = !terms.length || terms.every((term) => entry.combined.includes(term));
      const show = polarityMatches && textMatches;
      entry.item.hidden = !show;
      if (show) visible += 1;
      updateMatchHint(entry, show ? terms : []);
    }
    filterButtons.forEach((filterButton, value) => {
      filterButton.setAttribute('aria-pressed', String(value === state.filter));
    });
    list.querySelectorAll('.ri-lane').forEach(n=>n.remove());
    let previous='';
    const ordered=entries.slice().sort((a,b)=>a.stage-b.stage||(grouping==='artifact'?a.artifacts.join(', ').localeCompare(b.artifacts.join(', ')):0));
    for(const entry of ordered){list.append(entry.item);if(entry.item.hidden)continue;
      const group=String(entry.stage)+(grouping==='artifact'?entry.artifacts.join(', '):'');
      if(group!==previous){const lane=el('li','ri-lane');const title=el('h4','ri-lane__title',entry.stage===3?'Stage 3 · Agentic checks':'Stage 2 · Content criteria');lane.append(title);
        if(grouping==='artifact')lane.append(textElement(ctx,'p','ri-lane__artifact',entry.artifacts.join(' · ')));
        list.insertBefore(lane,entry.item);previous=group;}
    }
    list.hidden = visible === 0;
    emptyState.hidden = visible !== 0;
    emptyDetail.textContent = visible === 0 ? `${emptyDetailText()} Reset to show all ${entries.length}.` : '';
    status.textContent = statusText(visible);
  }

  function applyNow() {
    if (state.timer) clearTimeout(state.timer);
    apply();
  }

  function scheduleApply() {
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(apply, SEARCH_DELAY_MS);
  }

  function resetView(focusSearch) {
    state.query = '';
    state.filter = 'all';
    if (searchInput) searchInput.value = '';
    applyNow();
    if (focusSearch && searchInput) searchInput.focus();
  }

  if (entries.length) {
    const listId = `${prefix}-criteria`;
    const searchId = `${prefix}-search`;
    const hintId = `${prefix}-search-hint`;

    const form = el('form', 'ri-toolbar');
    form.setAttribute('role', 'search');
    form.setAttribute('aria-label', 'Search and filter rubric criteria');
    form.noValidate = true;

    const searchWrap = el('div', 'ri-search');
    const searchLabel = el('label', 'ri-search__label', 'Search criteria');
    searchLabel.htmlFor = searchId;
    searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.id = searchId;
    searchInput.className = 'ri-search__input';
    searchInput.autocomplete = 'off';
    searchInput.spellcheck = false;
    searchInput.placeholder = 'ID, title, condition, artifact\u2026';
    searchInput.setAttribute('enterkeyhint', 'search');
    searchInput.setAttribute('aria-describedby', hintId);
    searchInput.setAttribute('aria-controls', listId);
    const hint = el(
      'p',
      'ri-search__hint',
      'Searches IDs, titles, statements, conditions and all other criterion fields. Add words to narrow results. Press Escape to clear.',
    );
    hint.id = hintId;
    searchWrap.append(searchLabel, searchInput, hint);

    const filterSet = el('fieldset', 'ri-filter');
    filterSet.append(el('legend', 'ri-filter__legend', 'Polarity'));
    const filterOptions = el('div', 'ri-filter__options');
    for (const filter of FILTERS) {
      if (filter.value === 'other' && !counts.other) continue;
      const filterButton = button('ri-filter__button');
      filterButton.dataset.filter = filter.value;
      filterButton.setAttribute('aria-pressed', String(filter.value === 'all'));
      filterButton.setAttribute('aria-controls', listId);
      filterButton.append(el('span', 'ri-filter__name', filter.label));
      filterButton.append(document.createTextNode(' '));
      filterButton.append(el('span', 'ri-filter__count', String(counts[filter.value])));
      filterOptions.append(filterButton);
      filterButtons.set(filter.value, filterButton);
    }
    filterSet.append(filterOptions);

    const actions = el('div', 'ri-toolbar__actions');
    const resetButton = button('ri-button ri-button--reset', 'Reset search and filter');
    const expandButton = button('ri-button ri-button--expand', 'Expand shown criteria');
    const collapseButton = button('ri-button ri-button--collapse', 'Collapse all criteria');
    expandButton.setAttribute('aria-controls', listId);
    collapseButton.setAttribute('aria-controls', listId);
    actions.append(resetButton, expandButton, collapseButton);

    const groupLabel=el('label','ri-group-label','Group criteria '),groupSelect=el('select','ri-group-select');
    groupSelect.setAttribute('aria-label','Group rubric criteria');
    for(const [value,text]of [['stage','By evaluation stage'],['artifact','By stage and artifact']]){const option=el('option','',text);option.value=value;groupSelect.append(option);}
    groupLabel.append(groupSelect);listen(groupSelect,'change',()=>{grouping=groupSelect.value;applyNow();});
    form.append(searchWrap, filterSet,groupLabel, actions);

    status = el('p', 'ri-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');

    list = el('ol', 'ri-criteria');
    list.id = listId;
    list.setAttribute('aria-label', 'Criterion definitions');
    for (const entry of entries) list.append(entry.item);

    emptyState = el('div', 'ri-empty-state');
    emptyState.hidden = true;
    emptyState.append(el('p', 'ri-empty-state__title', 'No matching criteria'));
    emptyDetail = el('p', 'ri-empty-state__detail');
    emptyState.append(emptyDetail);
    const emptyReset = button('ri-button ri-button--reset', 'Reset search and filter');
    emptyState.append(emptyReset);

    const gate=el('aside','ri-validation-gate');gate.append(el('h4','','Stage 1 · Artifact validation'),el('p','','Paper protocol: required files must exist, parse and open or render. A confirmed submission-side failure sets task credit to zero and skips downstream checks. This gate adds no rubric item.'));
    container.append(gate,form,status,list,emptyState);

    listen(searchInput, 'input', () => {
      state.query = searchInput.value;
      scheduleApply();
    });
    listen(searchInput, 'keydown', (event) => {
      if (event.key === 'Escape' && !event.isComposing && searchInput.value) {
        event.preventDefault();
        event.stopPropagation();
        searchInput.value = '';
        state.query = '';
        applyNow();
      }
    });
    listen(form, 'submit', (event) => {
      event.preventDefault();
      state.query = searchInput.value;
      applyNow();
    });
    listen(filterOptions, 'click', (event) => {
      const target = event.target instanceof Element ? event.target.closest('button[data-filter]') : null;
      if (!target || !filterOptions.contains(target)) return;
      state.filter = target.dataset.filter;
      applyNow();
    });
    listen(resetButton, 'click', () => resetView(true));
    listen(emptyReset, 'click', () => resetView(true));
    listen(expandButton, 'click', () => {
      for (const entry of entries) {
        if (!entry.item.hidden) for (const section of entry.details) section.open = true;
      }
    });
    listen(collapseButton, 'click', () => {
      for (const entry of entries) for (const section of entry.details) section.open = false;
    });

    apply();
  } else {
    container.append(el('p', 'ri-message ri-message--empty', emptyCriteriaMessage(extracted.shape)));
    if (extracted.shape === 'invalid') {
      const raw = el('details', 'ri-section ri-section--raw-criteria');
      raw.append(el('summary', 'ri-section__summary', 'Recorded criteria value'));
      const rawBody = el('div', 'ri-section__body');
      rawBody.append(renderValue(ctx, rubric.criteria, { key: 'criteria' }));
      raw.append(rawBody);
      container.append(raw);
    }
  }

  if (referencesDetails) container.append(referencesDetails);

  /* Root metadata: collapsed, rendered on first open */
  const metaKeys = Object.keys(rubric).filter((key) => key !== 'criteria' && key !== 'reference_cards');
  if (metaKeys.length) {
    const metadata = el('details', 'ri-metadata');
    metadata.append(
      el(
        'summary',
        'ri-metadata__summary',
        `Rubric source metadata (${metaKeys.length} ${metaKeys.length === 1 ? 'field' : 'fields'})`,
      ),
    );
    const metadataBody = el('div', 'ri-metadata__body');
    metadataBody.append(
      el(
        'p',
        'ri-metadata__note',
        'These top-level fields are recorded with the archived rubric definition. They describe the definition, not task outcomes.',
      ),
    );
    metadata.append(metadataBody);
    let metadataRendered = false;
    listen(metadata, 'toggle', () => {
      if (!metadata.open || metadataRendered) return;
      metadataRendered = true;
      const fields = el('dl', 'ri-fields ri-fields--metadata');
      for (const key of metaKeys) fields.append(renderField(ctx, key, rubric[key], { depth: 0 }));
      metadataBody.append(fields);
      updateNotice();
    });
    container.append(metadata);
  }

  /* Reference links and return navigation */
  function openReference(index, origin) {
    const target = refCards[index];
    if (!target || !referencesDetails) return;
    referencesDetails.open = true;
    target.details.open = true;
    for (const card of refCards) card.back.hidden = true;
    const label = origin.dataset.originLabel;
    target.back.textContent = label ? `Back to criterion ${label}` : 'Back to criterion';
    target.back.hidden = false;
    backOrigin = origin;
    target.summary.focus();
  }

  function returnToOrigin(back) {
    const origin = backOrigin;
    backOrigin = null;
    if (!origin || !origin.isConnected) {
      back.hidden = true;
      if (searchInput) searchInput.focus();
      return;
    }
    const item = origin.closest('.ri-criteria__item');
    if (item && item.hidden) resetView(false);
    for (let section = origin.closest('details'); section; section = section.parentElement ? section.parentElement.closest('details') : null) {
      section.open = true;
    }
    origin.focus();
    back.hidden = true;
  }

  listen(container, 'click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const link = target.closest('.ri-ref-link');
    if (link && container.contains(link)) {
      event.preventDefault();
      openReference(Number(link.dataset.refIndex), link);
      return;
    }
    const back = target.closest('.ri-ref__back');
    if (back && container.contains(back)) {
      event.preventDefault();
      returnToOrigin(back);
    }
  });

  updateNotice();
  attachTo(root, container);

  return { destroy };
}
