/*!
 * Task Atlas refinements
 * Existing compact card presentation, with every native filter match visible immediately.
 * Self-starting and dependency-free. Reads the existing catalogue DOM only: native filters,
 * the native count and the open-task flow stay untouched, and full card text stays in the DOM.
 */
(() => {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.TaskAtlasRefinements) return;

  const ROOT_ID = 'task-explorer-root';
  const STYLE_ID = 'task-atlas-refinements-style';
  const OWN_ATTR = 'data-atlas-refinement';
  const DEFER_ATTR = 'data-atlas-deferred';
  const FRESH_ATTR = 'data-atlas-fresh';
  const COMPACT_ATTR = 'data-atlas-compact';
  const ATLAS_READY = '.task-atlas[data-state="ready"]';
  const LIST_SELECTOR = 'ul.task-atlas__list';

  const R = `#${ROOT_ID}`;
  const S = `${R}[${COMPACT_ATTR}] .task-atlas__list`;
  const MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const SANS = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
  const SERIF = 'Fraunces, "Iowan Old Style", Georgia, serif';

  const STYLES = `
/* Task Atlas refinements: compact catalogue cards and progressive disclosure (scoped). */
${R} .task-atlas__list > [hidden],
${R} [${OWN_ATTR}][hidden],
${R} .task-atlas-window__button[hidden] { display: none !important; }

${S} {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20.5rem), 1fr));
  gap: clamp(0.875rem, 1.4vw, 1.375rem);
  align-items: stretch;
}
${S} > li {
  display: flex;
  min-inline-size: 0;
  min-block-size: 0;
  block-size: auto;
  scroll-margin-block: 5.5rem 2rem;
}
${S} .task-card {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
  block-size: auto;
}

${S} .task-card__frame {
  box-sizing: border-box;
  flex: 0 0 auto;
  block-size: clamp(8.25rem, 7rem + 2.5vw, 8.75rem);
  min-block-size: 0;
  max-block-size: 8.75rem;
  aspect-ratio: auto;
  overflow: hidden;
}
${S} .task-card__frame > svg:not([preserveAspectRatio="none"]),
${S} .task-card__frame > img,
${S} .task-card__frame > canvas {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  max-inline-size: 100%;
}
${S} .task-card__frame > img,
${S} .task-card__frame > canvas { object-fit: contain; }

${S} .task-card__body {
  box-sizing: border-box;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-inline-size: 0;
  padding: 0.9375rem 1.0625rem 1.0625rem;
}
${S} .task-card__body > * { margin-block: 0; }

${S} .task-card__header { display: grid; gap: 0.25rem; padding: 0; }
${S} .task-card__title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  margin: 0;
  font-family: ${SERIF};
  font-size: clamp(1.125rem, 1.05rem + 0.25vw, 1.25rem);
  line-height: 1.2;
  overflow-wrap: break-word;
  text-wrap: balance;
}
${S} .task-card__id {
  margin: 0;
  font-family: ${MONO};
  font-size: 0.75rem;
  line-height: 1.35;
  letter-spacing: 0.04em;
  color: var(--ta-ink-2);
  overflow-wrap: anywhere;
}

${S} .task-card__brief { display: grid; gap: 0.4375rem; padding: 0; }
${S} .task-card__occupation,
${S} .task-card__objective {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0;
  padding: 0;
  font-family: ${SANS};
  font-size: 1rem;
  overflow-wrap: break-word;
}
${S} .task-card__occupation {
  -webkit-line-clamp: 2;
  line-clamp: 2;
  line-height: 1.4;
  font-weight: 500;
  color: var(--ta-ink);
}
${S} .task-card__objective {
  -webkit-line-clamp: 3;
  line-clamp: 3;
  line-height: 1.5;
  color: var(--ta-ink-2);
}
${S} .task-card__occupation > *,
${S} .task-card__objective > * { display: inline; margin: 0; padding: 0; }
${S} .task-card__label {
  margin-inline-end: 0.5em;
  font-family: ${MONO};
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--ta-ink-2);
}

${S} .task-card__facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 6.25rem), 1fr));
  gap: 0.625rem 0.875rem;
  margin: 0;
  padding: 0.75rem 0 0;
  border: 0;
  border-block-start: 1px solid var(--ta-line);
}
${S} .task-card__fact {
  display: grid;
  align-content: start;
  gap: 0.125rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0 0 0 0.5rem;
  border: 0;
  border-inline-start: 1px solid rgba(238, 232, 220, 0.2);
  border-inline-start-color: color-mix(in srgb, var(--task-color, #b7b2a7) 60%, transparent);
  background: none;
}
${S} .task-card__term {
  margin: 0;
  font-family: ${MONO};
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ta-ink-2);
  overflow-wrap: break-word;
}
${S} .task-card__value {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  margin: 0;
  font-family: ${SANS};
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  color: var(--ta-ink);
  overflow-wrap: anywhere;
}

${S} .task-card__footer { margin-block-start: auto; }
${S} .task-card__open { min-block-size: 2.5rem; font-size: 0.9375rem; }
${S} .task-card__open:focus-visible { outline: 2px solid #ff5a36; outline-offset: 3px; }
${S} .task-card:has(:focus-visible) { outline: 1px solid rgba(255, 90, 54, 0.45); outline-offset: 0.25rem; }

@media (max-width: 30rem) {
  ${S} .task-card__body { gap: 0.6875rem; padding: 0.875rem 0.9375rem 0.9375rem; }
}
@media (max-width: 30rem), (pointer: coarse) {
  ${S} .task-card__open { min-block-size: 2.75rem; }
}

@keyframes task-atlas-refinement-reveal {
  from { opacity: 0; transform: translateY(0.375rem); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: no-preference) {
  ${S} > [${FRESH_ATTR}] { animation: task-atlas-refinement-reveal 280ms cubic-bezier(0.2, 0.7, 0.2, 1) both; }
}

${R} .task-atlas-window__summary {
  margin: 0.375rem 0 0.875rem;
  font-family: ${MONO};
  font-size: 0.8125rem;
  line-height: 1.45;
  letter-spacing: 0.02em;
  color: var(--ta-ink-2);
}
${R} .task-atlas-window__summary strong,
${R} .task-atlas-window__status strong { font-weight: 600; color: var(--ta-ink); }

${R} .task-atlas-window {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.875rem 1.5rem;
  margin-block-start: clamp(1.25rem, 2.5vw, 2rem);
  padding-block-start: 1rem;
  border-block-start: 1px solid var(--ta-line);
  scroll-margin-block: 5.5rem 2rem;
}
${R} .task-atlas-window__progress {
  flex: 1 1 13rem;
  display: grid;
  gap: 0.5rem;
  min-inline-size: 0;
}
${R} .task-atlas-window__status {
  margin: 0;
  font-family: ${MONO};
  font-size: 0.8125rem;
  line-height: 1.45;
  letter-spacing: 0.02em;
  color: var(--ta-ink-2);
}
${R} .task-atlas-window__meter {
  position: relative;
  display: block;
  inline-size: 100%;
  max-inline-size: 18rem;
  block-size: 2px;
  overflow: hidden;
  background: rgba(238, 232, 220, 0.14);
}
${R} .task-atlas-window__meter-fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  inline-size: 0;
  background: #ff5a36;
  transition: inline-size 320ms cubic-bezier(0.2, 0.7, 0.2, 1);
}
${R} .task-atlas-window__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  min-inline-size: 0;
}
${R} .task-atlas-window__button {
  -webkit-appearance: none;
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: 2.75rem;
  margin: 0;
  padding: 0.625rem 1.125rem;
  font-family: ${SANS};
  font-size: 0.9375rem;
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
  color: var(--ta-ink);
  background-color: #0e1115;
  border: 1px solid rgba(238, 232, 220, 0.24);
  border-radius: 3px;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}
${R} .task-atlas-window__button:hover { border-color: rgba(238, 232, 220, 0.55); background-color: #141820; }
${R} .task-atlas-window__button--primary { border-color: rgba(255, 90, 54, 0.75); }
${R} .task-atlas-window__button--primary:hover { border-color: #ff5a36; background-color: rgba(255, 90, 54, 0.1); }
${R} .task-atlas-window__button--quiet { color: var(--ta-ink-2); background-color: transparent; }
${R} .task-atlas-window__button--quiet:hover { color: var(--ta-ink); }
${R} .task-atlas-window__button:focus-visible { outline: 2px solid #ff5a36; outline-offset: 3px; }
${R} .task-atlas-window__live {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 30rem) {
  ${R} .task-atlas-window__actions { inline-size: 100%; }
  ${R} .task-atlas-window__button { flex: 1 1 auto; }
}
@media (prefers-reduced-motion: reduce) {
  ${R} .task-atlas-window__button,
  ${R} .task-atlas-window__meter-fill { transition: none; }
}
@media (forced-colors: active) {
  ${R} .task-atlas-window__meter-fill { background: Highlight; }
  ${R} .task-atlas-window__button { border-color: ButtonText; }
}
@media print {
  ${S} > [${DEFER_ATTR}][hidden] { display: flex !important; }
  ${R} .task-atlas-window { display: none !important; }
}
`;

  const state = { root: null, list: null, docObserver: null };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    const nonceSource = document.querySelector('style[nonce], script[nonce]');
    const nonce = nonceSource && (nonceSource.nonce || nonceSource.getAttribute('nonce'));
    if (nonce) style.nonce = nonce;
    style.textContent = STYLES;
    (document.head || document.documentElement).appendChild(style);
  }

  // Native filtering owns list membership. Never impose another display limit.
  // Clear only attributes owned by the former progressive-disclosure helper.
  function releaseDeferred(list) {
    if (!list) return;
    for (const item of list.children) {
      if (!item.hasAttribute(DEFER_ATTR)) continue;
      item.removeAttribute(DEFER_ATTR);
      item.hidden = false;
    }
  }

  function detach() {
    releaseDeferred(state.list);
    if (state.root) state.root.removeAttribute(COMPACT_ATTR);
    state.root = null;
    state.list = null;
  }

  function sync() {
    const root = document.getElementById(ROOT_ID);
    const atlas = root && (root.matches(ATLAS_READY) ? root : root.querySelector(ATLAS_READY));
    const list = atlas && atlas.querySelector(LIST_SELECTOR);
    if (!list) {
      if (state.list && !state.list.isConnected) detach();
      return;
    }
    if (list !== state.list) {
      detach();
      state.root = root;
      state.list = list;
      root.setAttribute(COMPACT_ATTR, '');
    }
    releaseDeferred(list);
    // This also handles an existing catalog refreshed in place during development.
    root.querySelectorAll(`[${OWN_ATTR}]`).forEach((node) => node.remove());
  }

  function destroy() {
    if (state.docObserver) state.docObserver.disconnect();
    document.removeEventListener('DOMContentLoaded', sync);
    detach();
    document.getElementById(STYLE_ID)?.remove();
    if (window.TaskAtlasRefinements === api) delete window.TaskAtlasRefinements;
  }

  const api = Object.freeze({ version: '2.0.0', refresh: sync, destroy });
  window.TaskAtlasRefinements = api;

  injectStyles();
  if (typeof MutationObserver === 'function') {
    state.docObserver = new MutationObserver(sync);
    state.docObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });
  }
  sync();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync, { once: true });
  }
})();
