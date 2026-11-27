/*!
 * See2Work leaderboard refinements (assets/scripts/leaderboard-refinements.js)
 *
 * Adds three things on top of the working leaderboard.js / leaderboard.css:
 *  1. Grid: a labelled 3×3 per-domain RPR matrix on every rendered model card,
 *     built only from real assets/data/leaderboard.json values.
 *  2. Mobile: at narrow widths, the native family and All-pass display fieldsets move into a
 *     native <details> panel, keeping their listeners. View and Rank-by controls stay visible.
 *     At wider widths the fieldsets return to their original positions.
 *  3. Less clutter: the Harness/Reasoning help entries, the repeated Reasoning stat in Grid, and
 *     the Reasoning table column are visually omitted.
 *
 * Self-starting and idempotent. Makes one same-origin data fetch. Does not mutate source data
 * or native state. All added styles are scoped under .lb.
 */
(function () {
  'use strict';

  const GLOBAL_KEY = '__see2workLeaderboardRefinements';
  if (window[GLOBAL_KEY]) return;
  window[GLOBAL_KEY] = { started: true };

  const SCRIPT = document.currentScript;
  const STYLE_ID = 'lbr-refinements-style';
  const NARROW_QUERY = '(max-width: 760px)';
  const POINTER_WINDOW_MS = 1500;
  const CLOSE_DELAY_MS = 120;
  const MOUNT_TIMEOUT_MS = 30000;
  const MARKER_PREFIX = 'lbr-anchor';
  const GRID_COLUMNS = 3;

  const FALLBACK_DOMAINS = [
    ['media', 'Media'], ['health', 'Health'], ['software', 'Software'],
    ['architecture', 'Architecture'], ['business', 'Business'], ['law', 'Law'],
    ['education', 'Education'], ['science', 'Science'], ['product', 'Product']
  ].map((pair) => ({ id: pair[0], label: pair[1], short: '' }));

  const state = {
    hasData: false,
    models: new Map(),
    families: new Map(),
    domains: FALLBACK_DOMAINS,
    loading: null,
    panels: new Set(),
    panelByControls: new WeakMap(),
    mq: null
  };

  /* ------------------------------------------------------------------ styles */

  const CSS = `
.lb .lbr-sr{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}

.lb .lb-help .lbr-help-omit{display:none}
.lb .lb-grid .lb-stat--reasoning{display:none}
.lb td.lb-table__cell--reasoning,.lb th.lb-table__head--reasoning{display:none}

.lb .lbr-domains{container:lbr-domains/inline-size;margin:.95rem 0 0;padding:.8rem 0 0;border-top:1px solid rgba(238,232,220,.1);color:#b7b2a7;font-family:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif}
.lb .lbr-domains__title{margin:0 0 .5rem;font:500 .68rem/1.2 "IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#b7b2a7}
.lb .lbr-domains__grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:0;padding:0;list-style:none}
.lb .lbr-domain{--lbr-gel:#b7b2a7;position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:.3rem;min-width:0;min-height:3.4rem;margin:0;padding:.45rem .5rem .6rem;overflow:hidden;border:1px solid rgba(238,232,220,.1);border-radius:3px;background-color:#0e1115;background-color:color-mix(in srgb,var(--lbr-gel) 7%,#0e1115);cursor:default}
.lb .lbr-domain[data-domain="media"]{--lbr-gel:#f59e3b}
.lb .lbr-domain[data-domain="health"]{--lbr-gel:#4fd1a1}
.lb .lbr-domain[data-domain="software"]{--lbr-gel:#6e9cff}
.lb .lbr-domain[data-domain="architecture"]{--lbr-gel:#cdb08a}
.lb .lbr-domain[data-domain="business"]{--lbr-gel:#ea7bc6}
.lb .lbr-domain[data-domain="law"]{--lbr-gel:#a48bfa}
.lb .lbr-domain[data-domain="education"]{--lbr-gel:#f2d057}
.lb .lbr-domain[data-domain="science"]{--lbr-gel:#3bc4d6}
.lb .lbr-domain[data-domain="product"]{--lbr-gel:#a6d45c}
.lb .lbr-domain:hover,.lb .lbr-domain.is-active{border-color:rgba(238,232,220,.32);border-color:color-mix(in srgb,var(--lbr-gel) 60%,transparent);background-color:#12161b;background-color:color-mix(in srgb,var(--lbr-gel) 15%,#0e1115)}
.lb .lbr-domains.has-active .lbr-domain:not(.is-active){opacity:.6}
.lb .lbr-domain:focus{outline:none}
.lb .lbr-domain:focus-visible{outline:2px solid #ff5a36;outline-offset:2px}
.lb .lbr-domain__name{display:block;min-width:0;font-size:.75rem;line-height:1.2;color:#b7b2a7;overflow-wrap:break-word;-webkit-hyphens:auto;hyphens:auto}
.lb .lbr-domain__short{display:none}
.lb .lbr-domain__value{display:block;font:500 1rem/1 "IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums;letter-spacing:-.01em;color:#eee8dc}
.lb .lbr-domain__bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(238,232,220,.07)}
.lb .lbr-domain__fill{display:block;height:100%;background:var(--lbr-gel);opacity:.9}
.lb .lbr-domain--missing{border-style:dashed;background:#0b0d10}
.lb .lbr-domain--missing .lbr-domain__value{font:400 .72rem/1.2 "IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:#8f8a80}
.lb .lbr-domains__detail{min-height:2.8em;margin:.55rem 0 0;font:400 .72rem/1.4 "IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;color:#b7b2a7}
.lb .lbr-domains__none{margin:0;font-size:.8rem;color:#8f8a80}
@container lbr-domains (max-width: 15rem){
  .lb .lbr-domain{padding:.4rem .4rem .55rem}
  .lb .lbr-domain__name.has-short .lbr-domain__long{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
  .lb .lbr-domain__name.has-short .lbr-domain__short{display:inline}
  .lb .lbr-domain__value{font-size:.86rem}
}

.lb .lbr-refine{box-sizing:border-box;flex:1 1 100%;grid-column:1/-1;width:100%;min-width:0;margin:0;border:1px solid rgba(238,232,220,.14);border-radius:4px;background:#0e1115;color:#eee8dc}
.lb .lbr-refine[hidden]{display:none}
.lb .lbr-refine__summary{display:flex;align-items:center;gap:.75rem;min-height:2.75rem;padding:.55rem .8rem;border-radius:3px;cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent}
.lb .lbr-refine__summary::-webkit-details-marker{display:none}
.lb .lbr-refine__summary:hover{background:rgba(238,232,220,.03)}
.lb .lbr-refine__summary:focus{outline:none}
.lb .lbr-refine__summary:focus-visible{outline:2px solid #ff5a36;outline-offset:2px}
.lb .lbr-refine[open]>.lbr-refine__summary{border-bottom:1px solid rgba(238,232,220,.1);border-radius:3px 3px 0 0}
.lb .lbr-refine__text{display:flex;flex:1 1 auto;flex-direction:column;gap:.2rem;min-width:0}
.lb .lbr-refine__label{font:400 1rem/1.2 Fraunces,"Iowan Old Style",Georgia,serif;color:#eee8dc}
.lb .lbr-refine__state{display:flex;flex-wrap:wrap;gap:.1rem .9rem;font:400 .74rem/1.35 "IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;color:#eee8dc}
.lb .lbr-refine__item{min-width:0}
.lb .lbr-refine__item[hidden]{display:none}
.lb .lbr-refine__key{margin-right:.45em;font-size:.64rem;letter-spacing:.1em;text-transform:uppercase;color:#b7b2a7}
.lb .lbr-refine__chev{flex:none;width:.5rem;height:.5rem;margin:0 .2rem .2rem 0;border-right:1.5px solid #b7b2a7;border-bottom:1.5px solid #b7b2a7;transform:rotate(45deg)}
.lb .lbr-refine[open] .lbr-refine__chev{margin:.25rem .2rem 0 0;transform:rotate(-135deg)}
.lb .lbr-refine__body{display:grid;gap:1rem;padding:.85rem .8rem .8rem}
.lb .lbr-refine__body>fieldset{min-width:0;margin:0}
.lb .lbr-refine__done{justify-self:end;min-height:2.75rem;padding:.5rem 1rem;border:1px solid rgba(238,232,220,.24);border-radius:3px;background:transparent;color:#eee8dc;font:500 .8rem/1 "IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;cursor:pointer}
.lb .lbr-refine__done:hover{border-color:#ff5a36}
.lb .lbr-refine__done:focus{outline:none}
.lb .lbr-refine__done:focus-visible{outline:2px solid #ff5a36;outline-offset:2px}

@media (prefers-reduced-motion: no-preference){
  .lb .lbr-domain{transition:background-color .16s ease,border-color .16s ease,opacity .16s ease}
  .lb .lbr-refine__chev{transition:transform .18s ease,margin .18s ease}
  .lb .lbr-refine__done,.lb .lbr-refine__summary{transition:border-color .16s ease,background-color .16s ease}
}
@media (forced-colors: active){
  .lb .lbr-domain,.lb .lbr-refine{border-color:CanvasText}
  .lb .lbr-domain__fill{forced-color-adjust:none;background:CanvasText}
  .lb .lbr-domain:focus-visible,.lb .lbr-refine__summary:focus-visible,.lb .lbr-refine__done:focus-visible{outline-color:Highlight}
}
`;

  function injectStyles() {
    if (window[GLOBAL_KEY].styled || document.getElementById(STYLE_ID)) return;
    window[GLOBAL_KEY].styled = true;
    try {
      if (typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype &&
          'adoptedStyleSheets' in Document.prototype) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets).concat(sheet);
        return;
      }
    } catch (_) { /* fall back to a <style> element */ }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  /* --------------------------------------------------------------- utilities */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function clean(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function toNum(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string' && value.trim() !== '') {
      const n = Number(value);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function now() {
    return window.performance && typeof performance.now === 'function' ? performance.now() : Date.now();
  }

  const formatCache = new Map();
  function numberFormat(decimals) {
    let nf = formatCache.get(decimals);
    if (!nf) {
      nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      formatCache.set(decimals, nf);
    }
    return nf;
  }

  function safely(fn) {
    try { fn(); } catch (err) {
      if (window.console && console.warn) console.warn('[leaderboard-refinements]', err);
    }
  }

  function focusNode(node, preventScroll) {
    if (!node || !node.isConnected) return;
    try { node.focus({ preventScroll: !!preventScroll }); } catch (_) { node.focus(); }
  }

  function docOrder(a, b) {
    if (a === b) return 0;
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  }

  function rootEl() {
    return document.getElementById('leaderboard-root');
  }

  function findLb(from) {
    if (from && from.nodeType === 1) {
      if (from.matches('.lb')) return from;
      const up = from.closest('.lb');
      if (up) return up;
      const down = from.querySelector('.lb');
      if (down) return down;
    }
    const root = rootEl();
    return (root && root.querySelector('.lb')) || document.querySelector('.lb[data-view]');
  }

  function isNarrow() {
    return !!(state.mq && state.mq.matches);
  }

  /* -------------------------------------------------------------------- data */

  function dataUrl() {
    const base = document.baseURI;
    const root = rootEl();
    let declared = '';
    if (root) {
      declared = ['data-src', 'data-data', 'data-json']
        .map((name) => root.getAttribute(name))
        .find((value) => value && /\.json(?:[?#]|$)/i.test(value)) || '';
    }
    let candidate;
    try {
      if (declared) {
        candidate = new URL(declared, base);
      } else {
        const script = SCRIPT || document.querySelector('script[src*="leaderboard-refinements"]');
        candidate = script && script.src
          ? new URL('../data/leaderboard.json', script.src)
          : new URL('assets/data/leaderboard.json', base);
      }
    } catch (_) {
      return null;
    }
    return candidate.origin === window.location.origin ? candidate.href : null;
  }

  function ingest(json) {
    if (!json || typeof json !== 'object' || !Array.isArray(json.models)) return;
    const models = new Map();
    json.models.forEach((m) => { if (m && m.id != null) models.set(String(m.id), m); });
    const families = new Map();
    (Array.isArray(json.families) ? json.families : []).forEach((f) => {
      if (f && f.id != null) families.set(String(f.id), f);
    });
    const order = Array.isArray(json.domainOrder)
      ? json.domainOrder.filter((d) => d && d.id != null).map((d) => {
          const id = String(d.id);
          const label = clean(d.label) || clean(d.tableLabel) || id;
          const short = clean(d.tableLabel);
          return { id, label, short: short && short !== label && short.length < label.length ? short : '' };
        })
      : [];
    state.models = models;
    state.families = families;
    if (order.length) state.domains = order;
    state.hasData = true;
  }

  function loadData() {
    if (state.loading) return state.loading;
    const url = dataUrl();
    if (!url || typeof fetch !== 'function') {
      state.loading = Promise.resolve(false);
      return state.loading;
    }
    state.loading = fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
        return res.json();
      })
      .then((json) => { ingest(json); return state.hasData; })
      .catch((err) => {
        if (window.console && console.warn) console.warn('[leaderboard-refinements] Domain data unavailable:', err);
        return false;
      });
    return state.loading;
  }

  /* ------------------------------------------------------- grid domain matrix */

  function decimalsFor(card) {
    const stat = card.querySelector('.lb-stat--rpr dd') || card.querySelector('.lb-stat--rpr');
    const match = stat && /(\d+)(?:[.,](\d+))?\s*%/.exec(stat.textContent || '');
    if (!match) return 1;
    return match[2] ? Math.min(match[2].length, 2) : 0;
  }

  function compareToOverall(value, overall, nf) {
    if (overall === null) return null;
    const diff = value - overall;
    const abs = nf.format(Math.abs(diff));
    if (abs === nf.format(0)) {
      return { spoken: 'level with overall RPR', visual: '±' + abs + ' pts' };
    }
    const above = diff > 0;
    return {
      spoken: abs + ' points ' + (above ? 'above' : 'below') + ' overall RPR',
      visual: (above ? '+' : '\u2212') + abs + ' pts'
    };
  }

  function buildMatrix(model, card, id) {
    const nf = numberFormat(decimalsFor(card));
    const pct = (n) => nf.format(n) + '%';
    const overall = toNum(model.rpr);
    const domainRpr = model.domainRpr && typeof model.domainRpr === 'object' ? model.domainRpr : {};
    const header = card.querySelector('.lb-card__header');
    const name = clean(model.name) || clean(header && header.textContent) || id;

    const wrap = el('div', 'lbr-domains');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', name + ': RPR by domain');
    wrap.dataset.lbrModelId = id;

    const title = el('p', 'lbr-domains__title', 'RPR by domain');
    title.setAttribute('aria-hidden', 'true');
    wrap.appendChild(title);

    const rows = state.domains.map((dom) => ({ dom, value: toNum(domainRpr[dom.id]) }));
    const reported = rows.filter((row) => row.value !== null);

    if (!reported.length) {
      wrap.appendChild(el('p', 'lbr-domains__none', 'Per-domain RPR: Not reported'));
      return wrap;
    }

    const list = el('ul', 'lbr-domains__grid');
    list.setAttribute('role', 'list');

    rows.forEach((row, index) => {
      const dom = row.dom;
      const value = row.value;
      const missing = value === null;
      const cell = el('li', 'lbr-domain' + (missing ? ' lbr-domain--missing' : ''));
      cell.dataset.domain = dom.id;
      cell.tabIndex = index === 0 ? 0 : -1;

      const nameEl = el('span', 'lbr-domain__name');
      nameEl.appendChild(el('span', 'lbr-domain__long', dom.label));
      nameEl.appendChild(el('span', 'lbr-sr', ': '));
      if (dom.short) {
        const short = el('span', 'lbr-domain__short', dom.short);
        short.setAttribute('aria-hidden', 'true');
        nameEl.appendChild(short);
        nameEl.classList.add('has-short');
      }
      cell.appendChild(nameEl);
      cell.appendChild(el('span', 'lbr-domain__value', missing ? 'Not reported' : pct(value)));

      if (missing) {
        cell.dataset.lbrDetail = dom.label + ': Not reported';
      } else {
        const cmp = compareToOverall(value, overall, nf);
        if (cmp) cell.appendChild(el('span', 'lbr-sr', ', ' + cmp.spoken));
        cell.dataset.lbrDetail = dom.label + ' ' + pct(value) +
          (cmp ? ' \u00b7 ' + cmp.visual + ' vs overall ' + pct(overall) : '');
        const bar = el('span', 'lbr-domain__bar');
        bar.setAttribute('aria-hidden', 'true');
        const fill = el('span', 'lbr-domain__fill');
        fill.style.width = clamp(value, 0, 100) + '%';
        bar.appendChild(fill);
        cell.appendChild(bar);
      }
      list.appendChild(cell);
    });

    let hi = reported[0];
    let lo = reported[0];
    reported.forEach((row) => {
      if (row.value > hi.value) hi = row;
      if (row.value < lo.value) lo = row;
    });
    let summary = reported.length > 1
      ? 'Highest ' + hi.dom.label + ' ' + pct(hi.value) + ' \u00b7 Lowest ' + lo.dom.label + ' ' + pct(lo.value)
      : hi.dom.label + ' ' + pct(hi.value);
    const missingCount = rows.length - reported.length;
    if (missingCount) summary += ' \u00b7 ' + missingCount + ' not reported';
    wrap.dataset.lbrDefault = summary;

    const detail = el('p', 'lbr-domains__detail', summary);
    detail.setAttribute('aria-hidden', 'true');
    wrap.appendChild(list);
    wrap.appendChild(detail);
    return wrap;
  }

  function enhanceGrid(lb) {
    if (!state.hasData) return;
    lb.querySelectorAll('.lb-grid > .lb-grid__item[data-model-id]').forEach((item) => {
      const card = item.querySelector(':scope > article.lb-card') || item.querySelector('.lb-card');
      if (!card) return;
      const id = String(item.dataset.modelId || '');
      const existing = Array.from(card.children).filter((n) => n.classList.contains('lbr-domains'));
      if (existing.length === 1 && existing[0].dataset.lbrModelId === id) return;
      existing.forEach((n) => n.remove());
      const model = state.models.get(id);
      if (!model) return;
      const matrix = buildMatrix(model, card, id);
      const stats = Array.from(card.children).find((n) => n.matches('dl.lb-card__stats'));
      if (stats) stats.after(matrix);
      else card.appendChild(matrix);
    });
  }

  /* Matrix hover and focus details, plus roving focus. Uses delegated, document-level listeners. */

  function domainCell(target) {
    return target && target.nodeType === 1 && target.closest ? target.closest('.lb .lbr-domain') : null;
  }

  function showDetail(cell) {
    const wrap = cell.closest('.lbr-domains');
    if (!wrap) return;
    wrap.querySelectorAll('.lbr-domain.is-active').forEach((c) => {
      if (c !== cell) c.classList.remove('is-active');
    });
    cell.classList.add('is-active');
    wrap.classList.add('has-active');
    setText(wrap.querySelector('.lbr-domains__detail'), cell.dataset.lbrDetail || '');
  }

  function resetDetail(wrap) {
    wrap.querySelectorAll('.lbr-domain.is-active').forEach((c) => c.classList.remove('is-active'));
    wrap.classList.remove('has-active');
    setText(wrap.querySelector('.lbr-domains__detail'), wrap.dataset.lbrDefault || '');
  }

  function onPointerOver(event) {
    const cell = domainCell(event.target);
    if (cell) showDetail(cell);
  }

  function onPointerOut(event) {
    const cell = domainCell(event.target);
    if (!cell) return;
    const wrap = cell.closest('.lbr-domains');
    if (!wrap) return;
    const to = event.relatedTarget;
    if (to && to.nodeType === 1 && wrap.contains(to) && domainCell(to)) return;
    const active = document.activeElement;
    const focused = active && wrap.contains(active) ? domainCell(active) : null;
    if (focused) showDetail(focused);
    else resetDetail(wrap);
  }

  function onFocusIn(event) {
    const cell = domainCell(event.target);
    if (!cell || !cell.parentElement) return;
    Array.from(cell.parentElement.children).forEach((c) => {
      if (c.classList.contains('lbr-domain')) c.tabIndex = c === cell ? 0 : -1;
    });
    showDetail(cell);
  }

  function onFocusOut(event) {
    const cell = domainCell(event.target);
    if (!cell) return;
    const wrap = cell.closest('.lbr-domains');
    if (!wrap) return;
    const to = event.relatedTarget;
    if (to && to.nodeType === 1 && wrap.contains(to)) return;
    resetDetail(wrap);
  }

  function onKeydown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const cell = domainCell(event.target);
    if (!cell || event.target !== cell || !cell.parentElement) return;
    const cells = Array.from(cell.parentElement.children).filter((c) => c.classList.contains('lbr-domain'));
    const i = cells.indexOf(cell);
    const last = cells.length - 1;
    let j = i;
    switch (event.key) {
      case 'ArrowRight': j = Math.min(i + 1, last); break;
      case 'ArrowLeft': j = Math.max(i - 1, 0); break;
      case 'ArrowDown': j = i + GRID_COLUMNS <= last ? i + GRID_COLUMNS : i; break;
      case 'ArrowUp': j = i - GRID_COLUMNS >= 0 ? i - GRID_COLUMNS : i; break;
      case 'Home': j = 0; break;
      case 'End': j = last; break;
      default: return;
    }
    event.preventDefault();
    if (j === i) return;
    cells.forEach((c, k) => { c.tabIndex = k === j ? 0 : -1; });
    cells[j].focus();
  }

  /* -------------------------------------------------------------- help notes */

  function helpEntries(help) {
    const list = help.matches('dl') ? help : help.querySelector('dl');
    if (list) {
      const groups = [];
      let current = null;
      Array.from(list.children).forEach((child) => {
        if (child.tagName === 'DT') {
          current = [child];
          groups.push(current);
        } else if (child.tagName === 'DD') {
          if (current) current.push(child);
        } else if (child.tagName === 'DIV') {
          current = null;
          groups.push([child]);
        }
      });
      return groups;
    }
    return Array.from(
      help.querySelectorAll(':scope > li, :scope > ul > li, :scope > ol > li, .lb-help__item'),
      (node) => [node]
    );
  }

  function reduceHelp(lb) {
    lb.querySelectorAll('.lb-help').forEach((help) => {
      const entries = helpEntries(help);
      if (entries.length < 3) return;
      entries.forEach((nodes, index) => {
        const term = clean(nodes[0].textContent).toLowerCase();
        if (/^(rpr|all[\s-]?pass)/.test(term)) return;
        const named = /^(harness|reasoning)\b/.test(term);
        const positional = entries.length === 4 && index >= 2;
        if (!named && !positional) return;
        nodes.forEach((node) => {
          if (!node.classList.contains('lbr-help-omit')) node.classList.add('lbr-help-omit');
        });
      });
    });
  }

  /* ----------------------------------------------------- mobile refine panel */

  function labelFor(input) {
    const label = (input.labels && input.labels[0]) || input.closest('label');
    if (label) return clean(label.textContent);
    return clean(input.getAttribute('aria-label'));
  }

  function optionLabel(fieldset, value) {
    if (!fieldset) return '';
    let input = null;
    if (value) {
      input = Array.from(fieldset.querySelectorAll('input[type="radio"], input[type="checkbox"]'))
        .find((i) => i.value === value) || null;
    }
    if (!input) input = fieldset.querySelector('input[type="radio"]:checked');
    if (input) return labelFor(input);
    const select = fieldset.querySelector('select');
    if (select) {
      const option = (value && Array.from(select.options).find((o) => o.value === value)) ||
        (select.selectedOptions && select.selectedOptions[0]);
      if (option) return clean(option.textContent);
    }
    const pressed = fieldset.querySelector('[aria-pressed="true"], [aria-checked="true"], [aria-current="true"]');
    return pressed ? clean(pressed.textContent) : '';
  }

  function familySummary(panel) {
    const detail = panel.detail || {};
    const raw = panel.lb.dataset.family != null ? panel.lb.dataset.family : detail.family;
    const famId = clean(raw);
    const fam = famId ? state.families.get(famId) : null;
    const isAll = !famId || famId.toLowerCase() === 'all';
    let name = fam ? clean(fam.name) : '';
    if (!name) name = optionLabel(panel.family, famId);
    if(!name&&famId.includes(','))name=famId.split(',').map(id=>state.families.get(id)?.name||id).join(' + ');
    if (!name) name = isAll ? 'All families' : famId==='none'?'No families':famId;
    let count = null;
    if (state.hasData) {
      if (fam && Array.isArray(fam.modelIds)) {
        count = fam.modelIds.filter((id) => state.models.has(String(id))).length;
      } else if (isAll) {
        count = state.models.size;
      }
    }
    if (count === null && Array.isArray(detail.visibleIds)) count = detail.visibleIds.length;
    return count === null ? name : name + ', ' + count + ' ' + (count === 1 ? 'model' : 'models');
  }

  function displaySummary(panel) {
    const detail = panel.detail || {};
    const raw = panel.lb.dataset.display != null ? panel.lb.dataset.display : detail.allPassDisplay;
    const value = clean(raw);
    const label = optionLabel(panel.display, value);
    if (label) return label;
    if (!value) return '';
    const known = { percent: 'Percent', percentage: 'Percent', count: 'Count', both: 'Percent and count' };
    return known[value.toLowerCase()] || value.charAt(0).toUpperCase() + value.slice(1);
  }

  function updateSummary(panel) {
    if (!panel.controls.isConnected) return;
    if (panel.familyItem) {
      const text = familySummary(panel);
      setText(panel.familyItem.value, text);
      if (panel.familyItem.root.hidden !== !text) panel.familyItem.root.hidden = !text;
    }
    if (panel.displayItem) {
      const text = displaySummary(panel);
      setText(panel.displayItem.value, text);
      if (panel.displayItem.root.hidden !== !text) panel.displayItem.root.hidden = !text;
    }
  }

  function scheduleSummary(panel) {
    window.setTimeout(() => updateSummary(panel), 0);
  }

  function summaryItem(key) {
    const root = el('span', 'lbr-refine__item');
    root.appendChild(el('span', 'lbr-refine__key', key));
    root.appendChild(el('span', 'lbr-sr', ': '));
    const value = el('span', 'lbr-refine__val');
    root.appendChild(value);
    return { root, value };
  }

  function closePanel(panel, moveFocus) {
    window.clearTimeout(panel.closeTimer);
    panel.pointerAt = -Infinity;
    panel.pointerTarget = null;
    if (!panel.details.open) return;
    panel.details.open = false;
    if (moveFocus) focusNode(panel.summary, false);
    scheduleSummary(panel);
  }

  function scheduleClose(panel) {
    window.clearTimeout(panel.closeTimer);
    panel.closeTimer = window.setTimeout(() => {
      if (!panel.details.open || panel.details.hidden || !isNarrow()) return;
      const active = document.activeElement;
      const focusWasInside = !active || active === document.body || panel.details.contains(active);
      closePanel(panel, focusWasInside);
    }, CLOSE_DELAY_MS);
  }

  function removeStrayPanels(controls) {
    controls.querySelectorAll('details.lbr-refine').forEach((stray) => {
      stray.querySelectorAll('fieldset').forEach((f) => stray.parentNode.insertBefore(f, stray));
      stray.remove();
    });
    const walker = document.createTreeWalker(controls, NodeFilter.SHOW_COMMENT);
    const stale = [];
    while (walker.nextNode()) {
      if (String(walker.currentNode.data).indexOf(MARKER_PREFIX) === 0) stale.push(walker.currentNode);
    }
    stale.forEach((c) => c.remove());
  }

  function applyLayout(panel) {
    if (!panel.controls.isConnected) return;
    const narrow = isNarrow();
    const active = document.activeElement;
    const focusInside = !!active && panel.fieldsets.some((f) => f.contains(active));

    if (narrow) {
      const settled = !panel.details.hidden && panel.fieldsets.every((f) => f.parentNode === panel.body);
      if (settled) return;
      panel.fieldsets.forEach((f) => panel.body.insertBefore(f, panel.done));
      panel.details.hidden = false;
      if (focusInside) panel.details.open = true;
    } else {
      const settled = panel.details.hidden &&
        panel.fieldsets.every((f, i) => f.nextSibling === panel.markers[i]);
      if (settled) return;
      panel.fieldsets.forEach((f, i) => {
        const marker = panel.markers[i];
        if (marker.parentNode) marker.parentNode.insertBefore(f, marker);
      });
      panel.details.hidden = true;
    }

    if (focusInside && document.activeElement !== active) focusNode(active, true);
  }

  function ensurePanel(lb) {
    const controls = lb.querySelector('.lb-controls');
    if (!controls) return null;
    const known = state.panelByControls.get(controls);
    if (known) return known;

    const family = controls.querySelector('fieldset.lb-control--family');
    const display = controls.querySelector('fieldset.lb-control--display');
    const fieldsets = [family, display].filter(Boolean);
    if (!fieldsets.length) return null;
    removeStrayPanels(controls);

    const details = el('details', 'lbr-refine');
    details.hidden = true;
    const summary = el('summary', 'lbr-refine__summary');
    const text = el('span', 'lbr-refine__text');
    text.appendChild(el('span', 'lbr-refine__label', 'Refine view'));
    const stateLine = el('span', 'lbr-refine__state');
    const familyItem = family ? summaryItem('Family') : null;
    const displayItem = display ? summaryItem('All-pass') : null;
    if (familyItem) stateLine.appendChild(familyItem.root);
    if (familyItem && displayItem) stateLine.appendChild(el('span', 'lbr-sr', '; '));
    if (displayItem) stateLine.appendChild(displayItem.root);
    text.appendChild(stateLine);
    const chevron = el('span', 'lbr-refine__chev');
    chevron.setAttribute('aria-hidden', 'true');
    summary.appendChild(text);
    summary.appendChild(chevron);

    const body = el('div', 'lbr-refine__body');
    const done = el('button', 'lbr-refine__done', 'Done');
    done.type = 'button';
    body.appendChild(done);
    details.appendChild(summary);
    details.appendChild(body);

    const first = fieldsets.slice().sort(docOrder)[0];
    first.parentNode.insertBefore(details, first);
    const markers = fieldsets.map((f) => {
      const marker = document.createComment(MARKER_PREFIX + ':' + (f === family ? 'family' : 'display'));
      f.parentNode.insertBefore(marker, f.nextSibling);
      return marker;
    });

    const panel = {
      lb,
      controls,
      details,
      summary,
      body,
      done,
      family,
      display,
      fieldsets,
      markers,
      familyItem,
      displayItem,
      detail: null,
      pointerAt: -Infinity,
      pointerTarget: null,
      closeTimer: 0
    };

    body.addEventListener('pointerdown', (event) => {
      panel.pointerAt = now();
      panel.pointerTarget = event.target;
    }, true);

    body.addEventListener('change', (event) => {
      scheduleSummary(panel);
      if (!isNarrow() || !details.open) return;
      const target = event.target;
      if (!target || target === done) return;
      if (target.tagName === 'INPUT' && target.type === 'radio') {
        if (now() - panel.pointerAt <= POINTER_WINDOW_MS) scheduleClose(panel);
      } else if (target.tagName === 'SELECT' && !target.multiple) {
        const t = panel.pointerTarget;
        if (t && t.nodeType === 1 && (t === target || target.contains(t))) scheduleClose(panel);
      }
    });

    body.addEventListener('click', (event) => {
      const button = event.target && event.target.closest ? event.target.closest('button') : null;
      if (!button || button === done || !body.contains(button)) return;
      scheduleSummary(panel);
      if (isNarrow() && details.open && event.detail > 0) scheduleClose(panel);
    });

    done.addEventListener('click', () => closePanel(panel, true));

    details.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !details.open || details.hidden) return;
      event.preventDefault();
      closePanel(panel, true);
    });

    details.addEventListener('toggle', () => {
      if (details.open) updateSummary(panel);
    });

    state.panelByControls.set(controls, panel);
    state.panels.forEach((p) => { if (!p.controls.isConnected) state.panels.delete(p); });
    state.panels.add(panel);

    updateSummary(panel);
    applyLayout(panel);
    return panel;
  }

  function setupMedia() {
    if (state.mq || typeof window.matchMedia !== 'function') return;
    state.mq = window.matchMedia(NARROW_QUERY);
    const onMediaChange = () => {
      state.panels.forEach((panel) => {
        if (!panel.controls.isConnected) {
          state.panels.delete(panel);
          return;
        }
        safely(() => applyLayout(panel));
      });
    };
    if (typeof state.mq.addEventListener === 'function') state.mq.addEventListener('change', onMediaChange);
    else if (typeof state.mq.addListener === 'function') state.mq.addListener(onMediaChange);
  }

  /* ------------------------------------------------------------ orchestration */

  function refresh(lb, detail) {
    if (!lb) return;
    safely(() => {
      const panel = ensurePanel(lb);
      if (panel) {
        if (detail) panel.detail = detail;
        updateSummary(panel);
      }
    });
    safely(() => enhanceGrid(lb));
    safely(() => reduceHelp(lb));
  }

  function onLeaderboardChange(event) {
    const lb = findLb(event.target);
    if (!lb) return;
    const detail = event.detail && typeof event.detail === 'object' ? event.detail : null;
    refresh(lb, detail);
    if (!state.loading) loadData().then(() => refresh(findLb(), null));
  }

  function watchInitialMount() {
    const ready = () => {
      const lb = findLb();
      if (!lb) return false;
      refresh(lb, null);
      const view = lb.querySelector('.lb-view');
      return !!(view && view.firstElementChild);
    };
    if (ready() || typeof MutationObserver !== 'function') return;

    const target = rootEl() || document.body;
    if (!target) return;
    let pending = false;
    let timer = 0;
    const observer = new MutationObserver(() => {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(() => {
        pending = false;
        if (ready()) {
          observer.disconnect();
          window.clearTimeout(timer);
        }
      });
    });
    observer.observe(target, { childList: true, subtree: true });
    timer = window.setTimeout(() => observer.disconnect(), MOUNT_TIMEOUT_MS);
  }

  function start() {
    injectStyles();
    setupMedia();
    loadData().then(() => refresh(findLb(), null));
    watchInitialMount();
  }

  injectStyles();
  setupMedia();
  document.addEventListener('leaderboard:change', onLeaderboardChange);
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  document.addEventListener('pointerover', onPointerOver);
  document.addEventListener('pointerout', onPointerOut);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
