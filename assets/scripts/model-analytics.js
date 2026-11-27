import {readState,writeState} from './lib/state.js';
import {capturePositions,flip} from './lib/motion.js';
/**
 * See2Work — Model analytics
 * assets/scripts/model-analytics.js
 *
 * Self-starting, dependency-free ES module. It reads assets/data/leaderboard.json
 * and renders two linked views into #model-analytics-root. That element is created
 * as the next sibling of #leaderboard-root inside #leaderboard, so the core
 * leaderboard renderer cannot clear it.
 *
 *   1. Scatter plot: each configuration's reported RPR (x) against All-pass % (y).
 *   2. Heatmap table: RPR (%) for each configuration in each domain (domainOrder).
 *
 * Selection is linked across the plot point, the readout, the legend, the heatmap row
 * and the data table row. Selection only highlights; it never filters. All
 * configurations in the data are always shown. Family filtering belongs to the
 * separate leaderboard module.
 *
 * This file injects no styles. The only inline values are data-carrying custom
 * properties. Styling contract for the stylesheet author:
 *
 *   .ma-root[data-selected-model-id][aria-busy]
 *   .ma-header > .ma-title (tabindex -1, receives focus after a retry) + .ma-intro
 *   .ma-status (loading) | .ma-error > .ma-error-message .ma-error-detail button.ma-retry
 *   section.ma-panel.ma-panel--scatter / .ma-panel--heatmap > .ma-panel-title .ma-panel-note
 *
 *   Scatter
 *     .ma-scatter-layout > figure.ma-figure + .ma-side
 *     svg.ma-scatter: viewBox 0 0 720 460, width="100%", no height and no pixel width
 *       g.ma-grid > line.ma-grid-line(--x|--y), text.ma-tick-label(--x|--y)
 *       g.ma-axes > line.ma-axis(--x|--y), text.ma-axis-title(--x|--y)
 *       g.ma-hairlines > line.ma-hairline(--x|--y)   selection projections; display toggled
 *       g.ma-points[role=radiogroup] > g.ma-point[.is-selected][role=radio][aria-checked]
 *         > circle.ma-point-hit (fill none, pointer-events all) circle.ma-point-mark text.ma-point-number
 *       g.ma-selected-layer > circle.ma-selected-ring circle.ma-selected-mark text.ma-selected-number
 *       g.ma-axis-tag(--x|--y) > rect.ma-axis-tag-box text.ma-axis-tag-text
 *       Note: SVG <text> sits in viewBox units, so it scales with the plot.
 *     figcaption.ma-axis-note (exact axis ranges), p.ma-unplotted, p.ma-empty
 *     .ma-side > .ma-readout[aria-live] + .ma-legend-wrap
 *       .ma-readout > .ma-readout-kicker .ma-readout-head(.ma-readout-number img.ma-readout-icon .ma-readout-name)
 *                     dl.ma-readout-facts > .ma-fact(--harness|--provider|--reasoning) > dt + dd
 *                     dl.ma-readout-metrics > .ma-metric(--rpr|--all-pass|--count) > dt + dd
 *                     .ma-readout-note
 *       .ma-legend-wrap > .ma-legend-title + ol.ma-legend > li.ma-legend-item[.is-selected][.is-unplotted]
 *         > button.ma-legend-button[aria-pressed] > .ma-legend-number img.ma-legend-icon
 *           .ma-legend-text(.ma-legend-name .ma-legend-harness) .ma-legend-value(.ma-legend-value-label)
 *     details.ma-table-details > summary.ma-table-summary + .ma-table-scroll[role=region][tabindex=0]
 *       > table.ma-data-table > tr.ma-data-row[.is-selected][aria-current]
 *
 *   Heatmap
 *     .ma-heatmap-key > p.ma-heatmap-key-item(--best|--scale|--missing|--select) .ma-best-mark--key
 *     p.ma-scroll-hint (optional; for narrow screens)
 *     .ma-heatmap-scroll[role=region][tabindex=0]: keep overflow-x here, never on body
 *       table.ma-heatmap with --score-min and --score-max (unitless, the data range of all cells)
 *         th.ma-heatmap-corner, th.ma-heatmap-domain[data-domain-id] (abbr title = full label)
 *         tr.ma-heatmap-row[.is-selected] > th.ma-heatmap-model > button.ma-heatmap-model-button[aria-pressed]
 *           > .ma-heatmap-number img.ma-heatmap-icon .ma-heatmap-model-text(.ma-heatmap-model-name .ma-heatmap-model-harness)
 *         td.ma-cell[data-domain-id]
 *           --cell-score: the actual value, unitless percent (for example 62.5)
 *           --cell-ratio: 0–1 position of that value within --score-min…--score-max
 *           --domain-color: set only if the data supplies domainOrder[].color
 *           .ma-cell--best (.ma-cell--tied) | .ma-cell--missing
 *           > .ma-cell-value + .ma-best-mark[role=img]
 *
 *   img.ma-icon: provider icons with intrinsic 20×20 hints and alt="" (provider names
 *   appear as text). Reduced motion and responsive sizing are left to CSS.
 */

const DATA_URL = 'assets/data/leaderboard.json';
const ROOT_ID = 'model-analytics-root';
const ANCHOR_ID = 'leaderboard-root';
const SECTION_ID = 'leaderboard';
const ALL_PASS_TOTAL = 120;
const FETCH_TIMEOUT_MS = 20000;
const ANCHOR_WAIT_MS = 15000;
const SVG_NS = 'http://www.w3.org/2000/svg';
const NOT_REPORTED = 'Not reported';
const BEST_GLYPH = '\u2605';

const DEFAULT_DOMAIN_IDS = [
  'media', 'health', 'software', 'architecture', 'business',
  'law', 'education', 'science', 'product',
];

const PLOT = Object.freeze({ width: 720, height: 460, left: 78, right: 30, top: 24, bottom: 70 });
const POINT_RADIUS = 11;
const HIT_RADIUS = 19;

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six',
  'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];

const pctFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

class DataError extends Error {}

let idCounter = 0;
let activeLoad = 0;

/* ------------------------------------------------------------------ helpers */

const nextId = (prefix) => `ma-${prefix}-${++idCounter}`;
const round = (v) => Math.round(v * 100) / 100;
const countWord = (n) => NUMBER_WORDS[n] ?? String(n);

function applyAttrs(node, attrs) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'text') node.textContent = String(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
}

function appendChildren(node, children) {
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
}

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  applyAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

function s(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  applyAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

function setAttrs(node, attrs) {
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
}

function cleanText(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function titleCase(id) {
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function safeAssetPath(value) {
  const path = cleanText(value);
  if (!path) return '';
  try {
    const url = new URL(path, document.baseURI);
    if (url.protocol === 'data:') return /^data:image\//i.test(path) ? path : '';
    if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'file:') return '';
    return url.origin === window.location.origin ? path : '';
  } catch {
    return '';
  }
}

const fmtPct = (v) => (v === null ? NOT_REPORTED : `${pctFormat.format(v)}%`);
const fmtCountValue = (c) => (Number.isInteger(c) ? String(c) : pctFormat.format(c));
const fmtCount = (c) => (c === null ? NOT_REPORTED : `${fmtCountValue(c)} / ${ALL_PASS_TOTAL}`);
const fmtCountWords = (c) => (c === null ? 'count not reported' : `${fmtCountValue(c)} of ${ALL_PASS_TOTAL}`);
const fmtTick = (v, decimals) => v.toFixed(decimals);
const isPlottable = (m) => m.rpr !== null && m.allPassPercent !== null;
const labelText = (m) => (m.harness ? `${m.name} (${m.harness})` : m.name);

function describeModel(m) {
  const harness = m.harness ? `, ${m.harness}` : '';
  return `${m.name}${harness}: RPR ${fmtPct(m.rpr)}, All-pass ${fmtPct(m.allPassPercent)} (${fmtCountWords(m.allPassCount)})`;
}

function providerIcon(model, extraClass) {
  if (!model.icon) return null;
  const img = h('img', {
    class: `ma-icon ${extraClass}`,
    src: model.icon,
    alt: '',
    width: 20,
    height: 20,
    decoding: 'async',
  });
  img.addEventListener('error', () => img.remove(), { once: true });
  return img;
}

function modelLabel(model, prefix) {
  return h('span', { class: `${prefix}-text` }, [
    h('span', { class: `${prefix}-name`, text: model.name }),
    ' ',
    h('span', { class: `${prefix}-harness`, text: model.harness || 'Harness not reported' }),
  ]);
}

/* -------------------------------------------------------------- data shape */

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.models)) {
    throw new DataError('The leaderboard data file does not list any model configurations.');
  }

  const domainSource = Array.isArray(raw.domainOrder) && raw.domainOrder.length ? raw.domainOrder : DEFAULT_DOMAIN_IDS;
  const seenDomains = new Set();
  const domains = [];
  for (const entry of domainSource) {
    const d = typeof entry === 'string' ? { id: entry } : entry;
    const id = d && typeof d === 'object' ? cleanText(d.id) : '';
    if (!id || seenDomains.has(id)) continue;
    seenDomains.add(id);
    const label = cleanText(d.label) || titleCase(id);
    domains.push({ id, label, tableLabel: cleanText(d.tableLabel) || label, color: cleanText(d.color) || null });
  }

  const rootReasoning =
    cleanText(raw.reasoningSetting) ||
    cleanText(raw.experiment && raw.experiment.reasoningSetting) ||
    cleanText(raw.meta && raw.meta.reasoningSetting);

  const usedIds = new Set();
  const models = raw.models
    .filter((m) => m && typeof m === 'object')
    .map((m, index) => {
      let id = cleanText(m.id) || `model-${index + 1}`;
      if (usedIds.has(id)) id = `${id}-${index + 1}`;
      usedIds.add(id);
      const source = m.domainRpr && typeof m.domainRpr === 'object' ? m.domainRpr : {};
      const domainRpr = {};
      for (const d of domains) domainRpr[d.id] = toNumber(source[d.id]);
      return {
        id,
        name: cleanText(m.name) || id,
        familyId: cleanText(m.familyId),
        provider: cleanText(m.provider),
        harness: cleanText(m.harness),
        icon: safeAssetPath(m.icon),
        rpr: toNumber(m.rpr),
        allPassPercent: toNumber(m.allPassPercent),
        allPassCount: toNumber(m.allPassCount),
        reasoningSetting: cleanText(m.reasoningSetting) || rootReasoning,
        domainRpr,
        sourceIndex: index,
        number: 0,
      };
    });

  if (!models.length) throw new DataError('The leaderboard data file does not list any model configurations.');

  models.sort((a, b) => {
    if (a.rpr === null && b.rpr === null) return a.sourceIndex - b.sourceIndex;
    if (a.rpr === null) return 1;
    if (b.rpr === null) return -1;
    return b.rpr - a.rpr || a.sourceIndex - b.sourceIndex;
  });
  models.forEach((m, i) => { m.number = i + 1; });

  return { models, domains };
}

/* ------------------------------------------------------------------ scales */

function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * power;
}

function niceAxis(values) {
  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  const floor = dataMin >= 0 ? 0 : -Infinity;
  const ceiling = dataMax <= 100 ? 100 : Infinity;
  let lo = dataMin;
  let hi = dataMax;
  if (!(hi > lo)) { lo -= 5; hi += 5; }
  const pad = (hi - lo) * 0.1;
  lo = Math.max(floor, lo - pad);
  hi = Math.min(ceiling, hi + pad);
  const step = niceStep((hi - lo) / 5);
  lo = Math.max(floor, Math.floor(lo / step + 1e-9) * step);
  hi = Math.min(ceiling, Math.ceil(hi / step - 1e-9) * step);
  if (!(hi > lo)) hi = lo + step;
  const decimals = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9));
  lo = Number(lo.toFixed(decimals + 2));
  hi = Number(hi.toFixed(decimals + 2));
  const ticks = [];
  for (let i = 0; i <= 60; i += 1) {
    const v = lo + i * step;
    if (v > hi + step * 1e-6) break;
    ticks.push(Number(v.toFixed(decimals)));
  }
  return { min: lo, max: hi, step, decimals, ticks };
}

const rangeText = (axis) => `${fmtTick(axis.min, axis.decimals)}–${fmtTick(axis.max, axis.decimals)}%`;
const isFullRange = (axis) => axis.min <= 0 && axis.max >= 100;

/* ------------------------------------------------------------------ mount */

function findAnchor() {
  const anchor = document.getElementById(ANCHOR_ID);
  const section = document.getElementById(SECTION_ID) || (anchor ? anchor.closest('section') : null);
  return anchor || section ? { anchor, section } : null;
}

function waitForAnchor() {
  return new Promise((resolve) => {
    const found = findAnchor();
    if (found) { resolve(found); return; }
    let timer = 0;
    const observer = new MutationObserver(() => {
      const f = findAnchor();
      if (f) { observer.disconnect(); clearTimeout(timer); resolve(f); }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    timer = setTimeout(() => { observer.disconnect(); resolve(null); }, ANCHOR_WAIT_MS);
  });
}

function placeRoot({ anchor, section }) {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = ROOT_ID;
  }
  if (anchor && anchor.parentNode) {
    if (anchor.nextElementSibling !== root) anchor.after(root);
  } else if (section && root.parentNode !== section) {
    section.append(root);
  }
  root.classList.add('ma-root');
  return root;
}

function headingLevels(section, anchor) {
  let base = 2;
  if (section) {
    const found = Array.from(section.querySelectorAll('h1, h2, h3, h4, h5, h6')).find(
      (hd) => !(anchor && anchor.contains(hd)) && !hd.closest(`#${ROOT_ID}`),
    );
    if (found) base = Number(found.tagName.charAt(1)) || 2;
  }
  base = Math.min(Math.max(base, 1), 4);
  return { title: base + 1, panel: base + 2 };
}

/* ----------------------------------------------------------------- loading */

function buildHeader(levels, count) {
  const intro = count
    ? `Two linked views of the same ${countWord(count)} model configurations: overall RPR against All-pass, and RPR in each domain. Choosing a configuration in the plot, its list or the heatmap highlights it in every view. Nothing is filtered, and the leaderboard’s family filter does not apply here.`
    : 'Two linked views of the model configurations in the leaderboard data.';
  return h('header', { class: 'ma-header' }, [
    h(`h${levels.title}`, { class: 'ma-title', tabindex: '-1', text: 'Model analytics' }),
    h('p', { class: 'ma-intro', text: intro }),
  ]);
}

function renderError(root, levels, detail) {
  const retry = h('button', { type: 'button', class: 'ma-retry', text: 'Retry' });
  retry.addEventListener('click', () => load(root, levels, true));
  root.replaceChildren(
    buildHeader(levels, 0),
    h('div', { class: 'ma-error', role: 'alert' }, [
      h('p', { class: 'ma-error-message', text: 'Model analytics could not be loaded.' }),
      h('p', { class: 'ma-error-detail', text: detail }),
      retry,
    ]),
  );
}

async function load(root, levels, fromRetry) {
  const token = ++activeLoad;
  root.setAttribute('aria-busy', 'true');
  root.replaceChildren(
    buildHeader(levels, 0),
    h('p', { class: 'ma-status', role: 'status', text: 'Loading model analytics…' }),
  );

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : 0;
  const timedOut = () => Boolean(controller && controller.signal.aborted);

  try {
    let response;
    try {
      response = await fetch(DATA_URL, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined,
      });
    } catch {
      throw new DataError(
        timedOut()
          ? 'The request for the leaderboard data timed out.'
          : 'The leaderboard data file could not be reached. Check your connection and try again.',
      );
    }
    if (!response.ok) throw new DataError(`The leaderboard data file returned HTTP ${response.status}.`);

    let raw;
    try {
      raw = await response.json();
    } catch {
      throw new DataError(
        timedOut() ? 'The request for the leaderboard data timed out.' : 'The leaderboard data file is not valid JSON.',
      );
    }

    const data = normalizeData(raw);
    if (token !== activeLoad) return;
    renderAnalytics(root, levels, data);
    if (fromRetry) {
      const title = root.querySelector('.ma-title');
      if (title) title.focus();
    }
  } catch (error) {
    if (token !== activeLoad) return;
    if (!(error instanceof DataError)) console.error('[model-analytics]', error);
    renderError(
      root,
      levels,
      error instanceof DataError ? error.message : 'An unexpected problem occurred while preparing the charts.',
    );
    if (fromRetry) {
      const retry = root.querySelector('.ma-retry');
      if (retry) retry.focus();
    }
  } finally {
    if (timer) clearTimeout(timer);
    if (token === activeLoad) root.removeAttribute('aria-busy');
  }
}

/* -------------------------------------------------------------- rendering */

function renderAnalytics(root, levels, data) {
  const state = {
    root,
    data,
    byId: new Map(data.models.map((m) => [m.id, m])),
    selectedId: null,
    readoutId: null,
    readout: null,
    plotted: [],
    byX: [],
    byY: [],
    points: new Map(),
    legend: new Map(),
    heatRows: new Map(),
    tableRows: new Map(),
    overlay: null,
  };

  const header = buildHeader(levels, data.models.length);
  const scatter = buildScatterPanel(state, levels);
  const heatmap = buildHeatmapPanel(state, levels);

  const initial = data.models.find((m) => m.rpr !== null) || data.models[0];
  updateReadout(state, initial); // populated before insertion, so it is not announced on load

  root.replaceChildren(header, scatter, heatmap);
  select(state, initial.id, { force: true });
}

function select(state, id, { force = false } = {}) {
  const model = state.byId.get(id);
  if (!model) return;
  if (!force && state.selectedId === id) return;
  state.selectedId = id;
  state.root.setAttribute('data-selected-model-id', id);

  const rovingId = state.points.has(id) ? id : (state.plotted[0] ? state.plotted[0].id : null);
  for (const [pid, point] of state.points) {
    const on = pid === id;
    point.setAttribute('aria-checked', String(on));
    point.setAttribute('tabindex', pid === rovingId ? '0' : '-1');
    point.classList.toggle('is-selected', on);
  }
  for (const [mid, entry] of state.legend) {
    const on = mid === id;
    entry.item.classList.toggle('is-selected', on);
    entry.button.setAttribute('aria-pressed', String(on));
  }
  for (const [mid, entry] of state.heatRows) {
    const on = mid === id;
    entry.row.classList.toggle('is-selected', on);
    entry.button.setAttribute('aria-pressed', String(on));
  }
  for (const [mid, row] of state.tableRows) {
    const on = mid === id;
    row.classList.toggle('is-selected', on);
    if (on) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
  }

  updateReadout(state, model);
  updateOverlay(state, model);
}

/* ---------------------------------------------------------------- scatter */

function buildScatterPanel(state, levels) {
  const { models } = state.data;
  const plotted = models.filter(isPlottable);
  const plottedIds = new Set(plotted.map((m) => m.id));
  const unplotted = models.filter((m) => !plottedIds.has(m.id));
  state.plotted = plotted;
  state.byX = plotted.slice().sort((a, b) => a.rpr - b.rpr || a.number - b.number);
  state.byY = plotted.slice().sort((a, b) => a.allPassPercent - b.allPassPercent || a.number - b.number);

  const headingId = nextId('scatter-heading');
  const section = h('section', { class: 'ma-panel ma-panel--scatter', 'aria-labelledby': headingId }, [
    h(`h${levels.panel}`, { class: 'ma-panel-title', id: headingId, text: 'RPR versus All-pass' }),
    h('p', {
      class: 'ma-panel-note',
      text: 'Each numbered point is one configuration, placed at its exact reported RPR (horizontal) and All-pass rate (vertical). The numbers match the list. Hover, focus or click a point, or pick from the list, to read its values. Inside the plot, arrow keys move between points.',
    }),
  ]);

  const figure = h('figure', { class: 'ma-figure' });
  let caption = null;
  if (plotted.length) {
    const built = buildScatterSvg(state);
    figure.append(built.svg);
    caption = built.caption;
  } else {
    figure.append(h('p', {
      class: 'ma-empty',
      text: 'No configuration has both RPR and All-pass reported, so there is nothing to plot.',
    }));
  }
  if (unplotted.length) {
    figure.append(h('p', {
      class: 'ma-unplotted',
      text: `Not plotted because a value is not reported: ${unplotted.map(labelText).join('; ')}.`,
    }));
  }
  if (caption) figure.append(caption);

  state.readout = h('div', { class: 'ma-readout', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const side = h('div', { class: 'ma-side' }, [state.readout, buildLegend(state, plottedIds)]);

  section.append(h('div', { class: 'ma-scatter-layout' }, [figure, side]), buildDataTable(state));
  return section;
}

function buildScatterSvg(state) {
  const { plotted } = state;
  const { width: W, height: H, left: L, top: T } = PLOT;
  const R = W - PLOT.right;
  const B = H - PLOT.bottom;
  const xAxis = niceAxis(plotted.map((m) => m.rpr));
  const yAxis = niceAxis(plotted.map((m) => m.allPassPercent));
  const sx = (v) => L + ((v - xAxis.min) / (xAxis.max - xAxis.min)) * (R - L);
  const sy = (v) => B - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * (B - T);

  const titleId = nextId('scatter-title');
  const descId = nextId('scatter-desc');
  const word = countWord(plotted.length);

  const svg = s('svg', {
    class: 'ma-scatter',
    viewBox: `0 0 ${W} ${H}`,
    width: '100%',
    role: 'group',
    'aria-labelledby': titleId,
    'aria-describedby': descId,
  }, [
    s('title', { id: titleId, text: `Scatter plot of RPR versus All-pass for ${word} model configurations` }),
    s('desc', {
      id: descId,
      text: `${plotted.length} points, one per configuration, at exact reported values with no added offsets. Horizontal axis: RPR from ${rangeText(xAxis)}. Vertical axis: All-pass from ${rangeText(yAxis)}. Arrow keys move to the nearest point to the right, left, above or below. Home and End jump to the lowest and highest RPR.`,
    }),
  ]);

  const grid = s('g', { class: 'ma-grid', 'aria-hidden': 'true' });
  for (const t of xAxis.ticks) {
    const x = round(sx(t));
    grid.append(
      s('line', { class: 'ma-grid-line ma-grid-line--x', x1: x, y1: T, x2: x, y2: B }),
      s('text', {
        class: 'ma-tick-label ma-tick-label--x', x, y: B + 22,
        'text-anchor': 'middle', 'dominant-baseline': 'middle',
        text: `${fmtTick(t, xAxis.decimals)}%`,
      }),
    );
  }
  for (const t of yAxis.ticks) {
    const y = round(sy(t));
    grid.append(
      s('line', { class: 'ma-grid-line ma-grid-line--y', x1: L, y1: y, x2: R, y2: y }),
      s('text', {
        class: 'ma-tick-label ma-tick-label--y', x: L - 10, y,
        'text-anchor': 'end', 'dominant-baseline': 'middle',
        text: `${fmtTick(t, yAxis.decimals)}%`,
      }),
    );
  }

  const axes = s('g', { class: 'ma-axes', 'aria-hidden': 'true' }, [
    s('line', { class: 'ma-axis ma-axis--x', x1: L, y1: B, x2: R, y2: B }),
    s('line', { class: 'ma-axis ma-axis--y', x1: L, y1: T, x2: L, y2: B }),
    s('text', {
      class: 'ma-axis-title ma-axis-title--x', x: round((L + R) / 2), y: H - 16,
      'text-anchor': 'middle', 'dominant-baseline': 'middle', text: 'RPR (%) →',
    }),
    s('text', {
      class: 'ma-axis-title ma-axis-title--y',
      transform: `translate(20 ${round((T + B) / 2)}) rotate(-90)`,
      'text-anchor': 'middle', 'dominant-baseline': 'middle', text: 'All-pass (%) →',
    }),
  ]);

  const hairX = s('line', { class: 'ma-hairline ma-hairline--x' });
  const hairY = s('line', { class: 'ma-hairline ma-hairline--y' });
  const hairlines = s('g', {
    class: 'ma-hairlines', 'aria-hidden': 'true', 'pointer-events': 'none', display: 'none',
  }, [hairX, hairY]);

  const pointsGroup = s('g', {
    class: 'ma-points',
    role: 'radiogroup',
    'aria-label': 'Model configurations. Arrow keys move between points.',
  });
  for (const m of plotted.slice().reverse()) {
    const point = s('g', {
      class: 'ma-point',
      role: 'radio',
      tabindex: '-1',
      'aria-checked': 'false',
      'aria-label': `Point ${m.number}. ${describeModel(m)}`,
      'data-model-id': m.id,
      'data-family-id': m.familyId || null,
      transform: `translate(${round(sx(m.rpr))} ${round(sy(m.allPassPercent))})`,
    }, [
      s('circle', { class: 'ma-point-hit', r: HIT_RADIUS, fill: 'none', 'pointer-events': 'all' }),
      s('circle', { class: 'ma-point-mark', r: POINT_RADIUS }),
      s('text', {
        class: 'ma-point-number', 'text-anchor': 'middle', 'dominant-baseline': 'central',
        'aria-hidden': 'true', text: String(m.number),
      }),
    ]);
    point.addEventListener('pointerenter', () => select(state, m.id));
    point.addEventListener('click', () => select(state, m.id));
    point.addEventListener('focus', () => select(state, m.id));
    state.points.set(m.id, point);
    pointsGroup.append(point);
  }
  pointsGroup.addEventListener('keydown', (event) => handlePointKey(state, event));

  const ringNumber = s('text', {
    class: 'ma-selected-number', 'text-anchor': 'middle', 'dominant-baseline': 'central',
  });
  const selectedLayer = s('g', {
    class: 'ma-selected-layer', 'aria-hidden': 'true', 'pointer-events': 'none', display: 'none',
  }, [
    s('circle', { class: 'ma-selected-ring', r: POINT_RADIUS + 5 }),
    s('circle', { class: 'ma-selected-mark', r: POINT_RADIUS }),
    ringNumber,
  ]);

  const tagX = makeTag('x');
  const tagY = makeTag('y');

  svg.append(grid, axes, hairlines, pointsGroup, selectedLayer, tagX.group, tagY.group);

  state.overlay = {
    sx, sy, L, B, W, hairX, hairY, selectedLayer, ringNumber, tagX, tagY,
    nodes: [hairlines, selectedLayer, tagX.group, tagY.group],
  };

  const zoomNote = (axis) => (isFullRange(axis) ? '' : ', zoomed to the reported values rather than 0–100%');
  const caption = h('figcaption', {
    class: 'ma-axis-note',
    text: `Horizontal axis: RPR, ${rangeText(xAxis)}${zoomNote(xAxis)}, gridlines every ${fmtTick(xAxis.step, xAxis.decimals)} percentage points. Vertical axis: All-pass, ${rangeText(yAxis)}${zoomNote(yAxis)}, gridlines every ${fmtTick(yAxis.step, yAxis.decimals)} percentage points.`,
  });

  return { svg, caption };
}

function makeTag(axis) {
  const box = s('rect', { class: 'ma-axis-tag-box', rx: 4, ry: 4, height: 22 });
  const label = s('text', { class: 'ma-axis-tag-text', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
  const group = s('g', {
    class: `ma-axis-tag ma-axis-tag--${axis}`, 'aria-hidden': 'true', 'pointer-events': 'none', display: 'none',
  }, [box, label]);
  return { group, box, label };
}

function placeTag(tag, value, anchorX, centerY, align, maxX) {
  tag.label.textContent = value;
  let width = 0;
  try { width = tag.label.getComputedTextLength(); } catch { width = 0; }
  if (!width) width = value.length * 7.4;
  const boxWidth = round(width + 14);
  let cx = align === 'center' ? anchorX : anchorX - boxWidth / 2;
  cx = Math.min(Math.max(cx, boxWidth / 2 + 2), maxX - boxWidth / 2 - 2);
  setAttrs(tag.box, { x: round(cx - boxWidth / 2), y: round(centerY - 11), width: boxWidth });
  setAttrs(tag.label, { x: round(cx), y: round(centerY) });
}

function updateOverlay(state, model) {
  const o = state.overlay;
  if (!o) return;
  const show = Boolean(model) && isPlottable(model);
  for (const node of o.nodes) {
    if (show) node.removeAttribute('display');
    else node.setAttribute('display', 'none');
  }
  if (!show) return;
  const px = round(o.sx(model.rpr));
  const py = round(o.sy(model.allPassPercent));
  setAttrs(o.hairX, { x1: px, y1: py, x2: px, y2: o.B });
  setAttrs(o.hairY, { x1: o.L, y1: py, x2: px, y2: py });
  o.selectedLayer.setAttribute('transform', `translate(${px} ${py})`);
  o.ringNumber.textContent = String(model.number);
  placeTag(o.tagX, fmtPct(model.rpr), px, o.B + 22, 'center', o.W);
  placeTag(o.tagY, fmtPct(model.allPassPercent), o.L - 6, py, 'end', o.W);
}

function neighbour(list, id, direction) {
  const index = list.findIndex((m) => m.id === id);
  if (index < 0) return list[0] ? list[0].id : null;
  const next = Math.min(Math.max(index + direction, 0), list.length - 1);
  return list[next].id;
}

function handlePointKey(state, event) {
  const point = event.target instanceof Element ? event.target.closest('.ma-point') : null;
  if (!point) return;
  const id = point.getAttribute('data-model-id');
  let targetId = null;
  switch (event.key) {
    case 'Enter':
    case ' ':
    case 'Spacebar':
      event.preventDefault();
      select(state, id);
      return;
    case 'ArrowRight': targetId = neighbour(state.byX, id, 1); break;
    case 'ArrowLeft': targetId = neighbour(state.byX, id, -1); break;
    case 'ArrowUp': targetId = neighbour(state.byY, id, 1); break;
    case 'ArrowDown': targetId = neighbour(state.byY, id, -1); break;
    case 'Home': targetId = state.byX[0] ? state.byX[0].id : null; break;
    case 'End': targetId = state.byX.length ? state.byX[state.byX.length - 1].id : null; break;
    default: return;
  }
  event.preventDefault();
  if (!targetId) return;
  select(state, targetId);
  const target = state.points.get(targetId);
  if (target) target.focus();
}

/* ---------------------------------------------------------- readout/legend */

function fact(label, value, key) {
  return h('div', { class: `ma-fact ma-fact--${key}` }, [h('dt', { text: label }), h('dd', { text: value })]);
}

function metric(label, value, key) {
  return h('div', { class: `ma-metric ma-metric--${key}` }, [h('dt', { text: label }), h('dd', { text: value })]);
}

function updateReadout(state, model) {
  const readout = state.readout;
  if (!readout || !model || state.readoutId === model.id) return;
  state.readoutId = model.id;
  readout.replaceChildren(
    h('p', { class: 'ma-readout-kicker', text: 'Selected configuration' }),
    h('div', { class: 'ma-readout-head' }, [
      h('span', { class: 'ma-readout-number', 'aria-hidden': 'true', text: String(model.number) }),
      providerIcon(model, 'ma-readout-icon'),
      h('p', { class: 'ma-readout-name', text: model.name }),
    ]),
    h('dl', { class: 'ma-readout-facts' }, [
      fact('Harness', model.harness || NOT_REPORTED, 'harness'),
      fact('Provider', model.provider || NOT_REPORTED, 'provider'),
      model.reasoningSetting ? fact('Reasoning setting', model.reasoningSetting, 'reasoning') : null,
    ]),
    h('dl', { class: 'ma-readout-metrics' }, [
      metric('RPR', fmtPct(model.rpr), 'rpr'),
      metric('All-pass', fmtPct(model.allPassPercent), 'all-pass'),
      metric('All-pass count', fmtCount(model.allPassCount), 'count'),
    ]),
    isPlottable(model)
      ? null
      : h('p', { class: 'ma-readout-note', text: 'Not plotted, because a required value is not reported.' }),
  );
}

function buildLegend(state, plottedIds) {
  const titleId = nextId('legend-title');
  const list = h('ol', { class: 'ma-legend', 'aria-labelledby': titleId });
  for (const m of state.data.models) {
    const button = h('button', {
      type: 'button',
      class: 'ma-legend-button',
      'aria-pressed': 'false',
      'data-model-id': m.id,
      'data-family-id': m.familyId || null,
    }, [
      h('span', { class: 'ma-legend-number', text: String(m.number) }),
      ' ',
      providerIcon(m, 'ma-legend-icon'),
      modelLabel(m, 'ma-legend'),
      ' ',
      h('span', { class: 'ma-legend-value' }, [
        h('span', { class: 'ma-legend-value-label', text: 'RPR' }),
        ' ',
        fmtPct(m.rpr),
      ]),
      plottedIds.has(m.id) ? null : h('span', { class: 'ma-legend-unplotted', text: ' (not plotted)' }),
    ]);
    button.addEventListener('click', () => select(state, m.id));
    const item = h('li', { class: 'ma-legend-item', 'data-model-id': m.id }, [button]);
    if (!plottedIds.has(m.id)) item.classList.add('is-unplotted');
    state.legend.set(m.id, { item, button });
    list.append(item);
  }
  return h('div', { class: 'ma-legend-wrap' }, [
    h('p', { class: 'ma-legend-title', id: titleId, text: 'Configurations, highest RPR first' }),
    list,
  ]);
}

function buildDataTable(state) {
  const captionId = nextId('data-caption');
  const headers = ['Point', 'Model configuration', 'Harness', 'RPR', 'All-pass', 'All-pass count'];
  const tbody = h('tbody');
  for (const m of state.data.models) {
    const row = h('tr', { class: 'ma-data-row', 'data-model-id': m.id }, [
      h('td', { class: 'ma-data-number', text: String(m.number) }),
      h('th', { scope: 'row', class: 'ma-data-model' }, [
        providerIcon(m, 'ma-data-icon'),
        ' ',
        h('span', { class: 'ma-data-name', text: m.name }),
      ]),
      h('td', { class: 'ma-data-harness', text: m.harness || NOT_REPORTED }),
      h('td', { class: 'ma-data-value ma-data-value--rpr', text: fmtPct(m.rpr) }),
      h('td', { class: 'ma-data-value ma-data-value--all-pass', text: fmtPct(m.allPassPercent) }),
      h('td', { class: 'ma-data-value ma-data-value--count', text: fmtCount(m.allPassCount) }),
    ]);
    state.tableRows.set(m.id, row);
    tbody.append(row);
  }
  const table = h('table', { class: 'ma-data-table' }, [
    h('caption', { class: 'ma-data-table-caption', id: captionId, text: 'Values behind the scatter plot' }),
    h('thead', {}, [h('tr', {}, headers.map((t) => h('th', { scope: 'col', text: t })))]),
    tbody,
  ]);
  return h('details', { class: 'ma-table-details' }, [
    h('summary', { class: 'ma-table-summary', text: 'Show plotted values as a table' }),
    h('div', { class: 'ma-table-scroll', role: 'region', tabindex: '0', 'aria-labelledby': captionId }, [table]),
  ]);
}

function exposure(value){
 const stops=[[23,34,44],[31,70,88],[47,123,120],[180,174,98],[246,229,174]];
 const t=Math.max(0,Math.min(4,(value-25)/55*4)),i=Math.min(3,Math.floor(t)),p=t-i;
 const rgb=stops[i].map((c,k)=>Math.round(c+(stops[i+1][k]-c)*p));
 const lum=rgb.map(c=>{const v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 return {background:`rgb(${rgb.join(',')})`,text:lum>.22?'#17191c':'#eee8dc'};
}
/* ---------------------------------------------------------------- heatmap */

function buildHeatmapPanel(state, levels) {
  const { models, domains } = state.data;
  const headingId = nextId('heatmap-heading');
  const captionId = nextId('heatmap-caption');
  const keyId = nextId('heatmap-key');

  const values = [];
  const bests = new Map();
  let tiedColumns = 0;
  let anyMissing = false;
  for (const d of domains) {
    let max = null;
    for (const m of models) {
      const v = m.domainRpr[d.id];
      if (v === null) { anyMissing = true; continue; }
      values.push(v);
      if (max === null || v > max) max = v;
    }
    const ids = new Set(max === null ? [] : models.filter((m) => m.domainRpr[d.id] === max).map((m) => m.id));
    if (ids.size > 1) tiedColumns += 1;
    bests.set(d.id, ids);
  }
  const minScore = values.length ? Math.min(...values) : null;
  const maxScore = values.length ? Math.max(...values) : null;

  const section = h('section', { class: 'ma-panel ma-panel--heatmap', 'aria-labelledby': headingId }, [
    h(`h${levels.panel}`, {
      class: 'ma-panel-title', id: headingId, text: `RPR across the ${countWord(domains.length)} domains`,
    }),
    h('p', {
      class: 'ma-panel-note',
      text: 'Each cell is a configuration’s RPR within one domain. Select a column heading to sort; select a model to highlight it in both views. Per-scenario model results are not published.',
    }),
  ]);

  const tieNote = tiedColumns
    ? ` ${tiedColumns} ${tiedColumns === 1 ? 'column includes' : 'columns include'} a tie.`
    : '';
  const key = h('div', { class: 'ma-heatmap-key', id: keyId }, [
    h('p', { class: 'ma-heatmap-key-item ma-heatmap-key-item--best' }, [
      h('span', { class: 'ma-best-mark ma-best-mark--key', 'aria-hidden': 'true', text: '' }),
      ` Marks the highest RPR in each domain column. Tied highest values are all marked.${tieNote}`,
    ]),
    values.length
      ? h('p', {
        class: 'ma-heatmap-key-item ma-heatmap-key-item--scale',
        text: `Cell intensity follows the printed value. Values in this table range from ${fmtPct(minScore)} to ${fmtPct(maxScore)}.`,
      })
      : null,
    anyMissing
      ? h('p', {
        class: 'ma-heatmap-key-item ma-heatmap-key-item--missing',
        text: '“Not reported” means the data has no value for that cell. It is not counted as zero.',
      })
      : null,
    h('p', {
      class: 'ma-heatmap-key-item ma-heatmap-key-item--select',
      text: 'Select a model name to highlight it in both views.',
    }),
  ]);

  const table = h('table', { class: 'ma-heatmap', 'aria-describedby': keyId });
  if (values.length) {
    table.style.setProperty('--score-min', String(minScore));
    table.style.setProperty('--score-max', String(maxScore));
  }
  table.append(h('caption', {
    class: 'ma-heatmap-caption',
    id: captionId,
    text: `RPR (%) by domain for all ${countWord(models.length)} model configurations`,
  }));

  const headRow = h('tr', {}, [h('th', { scope: 'col', class: 'ma-heatmap-corner', text: 'Model configuration' })]);
  for (const d of domains) {
    const th = h('th', { scope: 'col', class: 'ma-heatmap-domain', 'data-domain-id': d.id }, [
      d.tableLabel !== d.label ? h('abbr', { title: d.label, text: d.tableLabel }) : d.label,
    ]);
    if (d.color) th.style.setProperty('--domain-color', d.color);
    const sortButton=h('button',{type:'button',text:d.tableLabel||d.label,'aria-label':`Sort by ${d.label} RPR`});
    th.replaceChildren(sortButton);th.setAttribute('aria-sort','none');
    sortButton.addEventListener('click',()=>{const dir=th.getAttribute('aria-sort')==='descending'?'asc':'desc';sortRows(d.id,dir);writeState({sort:d.id,dir});window.dispatchEvent(new CustomEvent('see2work:domain-sort',{detail:{domain:d.id,dir}}));});
    headRow.append(th);
  }
  table.append(h('thead', {}, [headRow]));

  const tbody = h('tbody');
  for (const m of models) {
    const button = h('button', {
      type: 'button',
      class: 'ma-heatmap-model-button',
      'aria-pressed': 'false',
      'data-model-id': m.id,
    }, [
      h('span', { class: 'ma-heatmap-number', text: String(m.number) }),
      ' ',
      providerIcon(m, 'ma-heatmap-icon'),
      modelLabel(m, 'ma-heatmap-model'),
    ]);
    button.addEventListener('click', () => select(state, m.id));

    const row = h('tr', {
      class: 'ma-heatmap-row',
      'data-model-id': m.id,
      'data-family-id': m.familyId || null,
    }, [h('th', { scope: 'row', class: 'ma-heatmap-model' }, [button])]);

    for (const d of domains) {
      const v = m.domainRpr[d.id];
      const cell = h('td', { class: 'ma-cell', 'data-domain-id': d.id });
      if (d.color) cell.style.setProperty('--domain-color', d.color);
      if (v === null) {
        cell.classList.add('ma-cell--missing');
        cell.append(h('span', { class: 'ma-cell-value', text: NOT_REPORTED }));
      } else {
        cell.style.setProperty('--cell-score', String(v));
        const color=exposure(v);cell.style.setProperty('--exposure-background',color.background);cell.style.setProperty('--exposure-text',color.text);
        const ratio = maxScore > minScore ? (v - minScore) / (maxScore - minScore) : 1;
        cell.style.setProperty('--cell-ratio', ratio.toFixed(4));
        cell.append(h('span', { class: 'ma-cell-value', text: fmtPct(v) }));
        const bestIds = bests.get(d.id);
        if (bestIds && bestIds.has(m.id)) {
          const tied = bestIds.size > 1;
          const label = tied ? `tied highest in ${d.label}` : `highest in ${d.label}`;
          cell.classList.add('ma-cell--best');
          if (tied) cell.classList.add('ma-cell--tied');
          cell.append(' ', h('span', { class: 'ma-best-mark', role: 'img', 'aria-label': label, title: label, text: '' }));
        }
      }
      row.append(cell);
    }
    state.heatRows.set(m.id, { row, button });
    tbody.append(row);
  }
  table.append(tbody);
  for(const mark of table.querySelectorAll('.ma-best-mark'))mark.innerHTML='<svg class="heat-pencil" viewBox="0 0 100 55" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M84 7C44-4 2 6 5 30S64 60 89 40 95 8 67 5"/></svg>';
  const circleObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)table.querySelectorAll('.heat-pencil path').forEach((path,i)=>path.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:900,delay:i*40,easing:'cubic-bezier(.65,0,.35,1)'}));circleObserver.disconnect();}},{threshold:.3});circleObserver.observe(table);
  function sortRows(domain,dir){const before=capturePositions(tbody.children);const sorted=[...models].sort((a,b)=>(dir==='asc'?1:-1)*((a.domainRpr[domain]??-1)-(b.domainRpr[domain]??-1))||a.number-b.number);for(const m of sorted)tbody.append(state.heatRows.get(m.id).row);headRow.querySelectorAll('th[data-domain-id]').forEach(th=>th.setAttribute('aria-sort',th.dataset.domainId===domain?(dir==='asc'?'ascending':'descending'):'none'));flip(tbody.children,before);}
  function restoreSort(){const p=readState();if(domains.some(d=>d.id===p.get('sort')))sortRows(p.get('sort'),p.get('dir')==='asc'?'asc':'desc');}
  restoreSort();window.addEventListener('popstate',restoreSort);
  section.append(
    key,
    h('p', { class: 'ma-scroll-hint', text: 'On narrow screens, the table scrolls sideways inside its frame.' }),
    h('div', { class: 'ma-heatmap-scroll', role: 'region', tabindex: '0', 'aria-labelledby': captionId }, [table]),
  );
  return section;
}

/* ------------------------------------------------------------------ start */

async function start() {
  if (document.readyState === 'loading') {
    await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  const found = await waitForAnchor();
  if (!found) return;
  const root = placeRoot(found);
  if (root.getAttribute('data-ma-ready') === 'true') return;
  root.setAttribute('data-ma-ready', 'true');
  const levels = headingLevels(found.section, found.anchor);
  load(root, levels, false);
}

start();
